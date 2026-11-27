using System.Text.Json.Serialization;

namespace CodaHr.Domain.Equity;

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum EsopTaxRegime
{
    VnSecuritiesTransfer = 0,
    UsLongTermCapitalGains = 1
}

public sealed record EsopScheduleRequest(
    long OptionGrantShares,
    decimal StrikePriceUsd,
    decimal Current409AFmvUsd,
    decimal ExitMultiple,
    int TotalMonths = 48,
    int CliffMonths = 12,
    EsopTaxRegime SelectedTaxRegime = EsopTaxRegime.VnSecuritiesTransfer);

public sealed record EsopMonthlyPoint(
    int Month,
    bool IsCliffMonth,
    long NewlyVestedShares,
    long CumulativeVestedShares,
    decimal VestedPercent,
    decimal ExerciseCostUsd,
    decimal GrossExitProceedsUsd,
    decimal GrossSpreadGainUsd,
    decimal VnSecuritiesTaxUsd,
    decimal VnNetExitPayoutUsd,
    decimal UsCapitalGainsTaxUsd,
    decimal UsNetExitPayoutUsd,
    decimal SelectedTaxUsd,
    decimal SelectedNetExitPayoutUsd,
    decimal VnTaxAdvantageUsd);

public sealed record EsopMilestoneSummary(
    int Year,
    int Month,
    string Label,
    long CumulativeVestedShares,
    decimal VestedPercent,
    decimal ExerciseCostUsd,
    decimal GrossExitProceedsUsd,
    decimal GrossSpreadGainUsd,
    decimal VnSecuritiesTaxUsd,
    decimal VnNetExitPayoutUsd,
    decimal UsCapitalGainsTaxUsd,
    decimal UsNetExitPayoutUsd,
    decimal VnTaxAdvantageUsd);

public sealed record EsopScheduleResponse(
    long OptionGrantShares,
    decimal StrikePriceUsd,
    decimal Current409AFmvUsd,
    decimal ExitMultiple,
    decimal ProjectedExitSharePriceUsd,
    decimal CurrentPaperSpreadPerShareUsd,
    decimal ExitSpreadPerShareUsd,
    bool IsUnderwaterAtExit,
    int TotalMonths,
    int CliffMonths,
    long CliffUnlockShares,
    long MonthlyPostCliffShares,
    EsopTaxRegime SelectedTaxRegime,
    decimal TotalExerciseCostUsd,
    decimal TotalGrossExitProceedsUsd,
    decimal TotalGrossSpreadGainUsd,
    decimal VnSecuritiesTaxRate,
    decimal UsCapitalGainsTaxRate,
    decimal TotalVnSecuritiesTaxUsd,
    decimal TotalVnNetExitPayoutUsd,
    long TotalVnNetExitPayoutVnd,
    decimal TotalUsCapitalGainsTaxUsd,
    decimal TotalUsNetExitPayoutUsd,
    long TotalUsNetExitPayoutVnd,
    decimal SelectedNetExitPayoutUsd,
    long SelectedNetExitPayoutVnd,
    decimal VnVsUsTaxSavingsUsd,
    long VnVsUsTaxSavingsVnd,
    decimal AnnualizedNetEquityCompUsd,
    IReadOnlyList<EsopMonthlyPoint> Schedule,
    IReadOnlyList<EsopMilestoneSummary> Milestones);
