using CodaHr.Domain.GlobalEor;

namespace CodaHr.Domain.Equity;

public interface IEsopVestingEngine
{
    EsopScheduleResponse GenerateSchedule(EsopScheduleRequest request);
}

public sealed class EsopVestingEngine : IEsopVestingEngine
{
    public const decimal VnSecuritiesTransferTaxRate = 0.001m; // 0.1% on gross sale proceeds
    public const decimal UsLongTermCapitalGainsRate = 0.20m;   // 20% Federal LTCG on net gain

    public EsopScheduleResponse GenerateSchedule(EsopScheduleRequest request)
    {
        var grantShares = Math.Max(0L, request.OptionGrantShares);
        var strikePrice = Math.Max(0m, Round2(request.StrikePriceUsd));
        var current409AFmv = Math.Max(0m, Round2(request.Current409AFmvUsd));
        var exitMultiple = Math.Max(0m, Round2(request.ExitMultiple));
        var totalMonths = Math.Clamp(request.TotalMonths, 12, 120);
        var cliffMonths = Math.Clamp(request.CliffMonths, 0, totalMonths);
        var selectedTaxRegime = request.SelectedTaxRegime;

        var projectedExitPrice = Round2(current409AFmv * exitMultiple);
        var currentPaperSpread = Math.Max(0m, Round2(current409AFmv - strikePrice));
        var exitSpread = Math.Max(0m, Round2(projectedExitPrice - strikePrice));
        var isUnderwater = projectedExitPrice <= strikePrice;

        var schedule = new List<EsopMonthlyPoint>(totalMonths + 1);
        long prevVested = 0L;

        for (var month = 0; month <= totalMonths; month++)
        {
            long cumulativeVested;
            if (month == 0 || (cliffMonths > 0 && month < cliffMonths))
            {
                cumulativeVested = 0L;
            }
            else if (month == totalMonths)
            {
                cumulativeVested = grantShares;
            }
            else
            {
                cumulativeVested = (grantShares * month) / totalMonths;
            }

            var newlyVested = Math.Max(0L, cumulativeVested - prevVested);
            prevVested = cumulativeVested;

            var vestedPercent = grantShares > 0
                ? Round2((decimal)cumulativeVested / grantShares * 100m)
                : 0m;

            var exerciseCost = Round2(cumulativeVested * strikePrice);
            var grossProceeds = Round2(cumulativeVested * projectedExitPrice);
            var grossSpreadGain = isUnderwater
                ? 0m
                : Math.Max(0m, Round2(grossProceeds - exerciseCost));

            var vnTax = grossSpreadGain > 0m
                ? Round2(grossProceeds * VnSecuritiesTransferTaxRate)
                : 0m;
            var vnNet = grossSpreadGain > 0m
                ? Math.Max(0m, Round2(grossSpreadGain - vnTax))
                : 0m;

            var usTax = grossSpreadGain > 0m
                ? Round2(grossSpreadGain * UsLongTermCapitalGainsRate)
                : 0m;
            var usNet = grossSpreadGain > 0m
                ? Math.Max(0m, Round2(grossSpreadGain - usTax))
                : 0m;

            var selectedTax = selectedTaxRegime == EsopTaxRegime.VnSecuritiesTransfer ? vnTax : usTax;
            var selectedNet = selectedTaxRegime == EsopTaxRegime.VnSecuritiesTransfer ? vnNet : usNet;
            var vnTaxAdvantage = Round2(usTax - vnTax);

            schedule.Add(new EsopMonthlyPoint(
                Month: month,
                IsCliffMonth: cliffMonths > 0 && month == cliffMonths,
                NewlyVestedShares: newlyVested,
                CumulativeVestedShares: cumulativeVested,
                VestedPercent: vestedPercent,
                ExerciseCostUsd: exerciseCost,
                GrossExitProceedsUsd: grossProceeds,
                GrossSpreadGainUsd: grossSpreadGain,
                VnSecuritiesTaxUsd: vnTax,
                VnNetExitPayoutUsd: vnNet,
                UsCapitalGainsTaxUsd: usTax,
                UsNetExitPayoutUsd: usNet,
                SelectedTaxUsd: selectedTax,
                SelectedNetExitPayoutUsd: selectedNet,
                VnTaxAdvantageUsd: vnTaxAdvantage));
        }

        var finalPoint = schedule[^1];
        var cliffUnlockShares = cliffMonths > 0 ? schedule[cliffMonths].CumulativeVestedShares : 0L;
        var monthlyPostCliffShares = totalMonths > 0 ? grantShares / totalMonths : 0L;

        var totalYears = Math.Max(1, (int)Math.Round((decimal)totalMonths / 12m, MidpointRounding.AwayFromZero));
        var milestones = new List<EsopMilestoneSummary>(totalYears);
        for (var year = 1; year <= totalYears; year++)
        {
            var m = Math.Min(totalMonths, year * 12);
            var pt = schedule[m];
            var isCliff = cliffMonths > 0 && m == cliffMonths;
            var label = isCliff
                ? $"Year {year} (12M Cliff)"
                : year == totalYears
                    ? $"Year {year} (Full Vest)"
                    : $"Year {year} (M{m})";

            milestones.Add(new EsopMilestoneSummary(
                Year: year,
                Month: m,
                Label: label,
                CumulativeVestedShares: pt.CumulativeVestedShares,
                VestedPercent: pt.VestedPercent,
                ExerciseCostUsd: pt.ExerciseCostUsd,
                GrossExitProceedsUsd: pt.GrossExitProceedsUsd,
                GrossSpreadGainUsd: pt.GrossSpreadGainUsd,
                VnSecuritiesTaxUsd: pt.VnSecuritiesTaxUsd,
                VnNetExitPayoutUsd: pt.VnNetExitPayoutUsd,
                UsCapitalGainsTaxUsd: pt.UsCapitalGainsTaxUsd,
                UsNetExitPayoutUsd: pt.UsNetExitPayoutUsd,
                VnTaxAdvantageUsd: pt.VnTaxAdvantageUsd));
        }

        var vnVsUsTaxSavings = Round2(finalPoint.UsCapitalGainsTaxUsd - finalPoint.VnSecuritiesTaxUsd);

        return new EsopScheduleResponse(
            OptionGrantShares: grantShares,
            StrikePriceUsd: strikePrice,
            Current409AFmvUsd: current409AFmv,
            ExitMultiple: exitMultiple,
            ProjectedExitSharePriceUsd: projectedExitPrice,
            CurrentPaperSpreadPerShareUsd: currentPaperSpread,
            ExitSpreadPerShareUsd: exitSpread,
            IsUnderwaterAtExit: isUnderwater,
            TotalMonths: totalMonths,
            CliffMonths: cliffMonths,
            CliffUnlockShares: cliffUnlockShares,
            MonthlyPostCliffShares: monthlyPostCliffShares,
            SelectedTaxRegime: selectedTaxRegime,
            TotalExerciseCostUsd: finalPoint.ExerciseCostUsd,
            TotalGrossExitProceedsUsd: finalPoint.GrossExitProceedsUsd,
            TotalGrossSpreadGainUsd: finalPoint.GrossSpreadGainUsd,
            VnSecuritiesTaxRate: VnSecuritiesTransferTaxRate,
            UsCapitalGainsTaxRate: UsLongTermCapitalGainsRate,
            TotalVnSecuritiesTaxUsd: finalPoint.VnSecuritiesTaxUsd,
            TotalVnNetExitPayoutUsd: finalPoint.VnNetExitPayoutUsd,
            TotalVnNetExitPayoutVnd: Round0(finalPoint.VnNetExitPayoutUsd * GlobalEorConstants.UsdToVndRate),
            TotalUsCapitalGainsTaxUsd: finalPoint.UsCapitalGainsTaxUsd,
            TotalUsNetExitPayoutUsd: finalPoint.UsNetExitPayoutUsd,
            TotalUsNetExitPayoutVnd: Round0(finalPoint.UsNetExitPayoutUsd * GlobalEorConstants.UsdToVndRate),
            SelectedNetExitPayoutUsd: finalPoint.SelectedNetExitPayoutUsd,
            SelectedNetExitPayoutVnd: Round0(finalPoint.SelectedNetExitPayoutUsd * GlobalEorConstants.UsdToVndRate),
            VnVsUsTaxSavingsUsd: vnVsUsTaxSavings,
            VnVsUsTaxSavingsVnd: Round0(vnVsUsTaxSavings * GlobalEorConstants.UsdToVndRate),
            AnnualizedNetEquityCompUsd: Round2(finalPoint.SelectedNetExitPayoutUsd / totalYears),
            Schedule: schedule,
            Milestones: milestones);
    }

    private static long Round0(decimal value) => (long)Math.Round(value, 0, MidpointRounding.AwayFromZero);

    private static decimal Round2(decimal value) => Math.Round(value, 2, MidpointRounding.AwayFromZero);
}
