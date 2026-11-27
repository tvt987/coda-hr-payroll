namespace CodaHr.Domain.GlobalEor;

public static class GlobalEorConstants
{
    public const long UsdToVndRate = 25_450L;
    public const long DefaultEorMonthlyFeeUsd = 599L;
    public const long DefaultUsHealthcareAnnualUsd = 12_000L;

    public static readonly long VnBhxhBhytAnnualCapUsd =
        (long)Math.Round(50_600_000m * 12m / UsdToVndRate, 0, MidpointRounding.AwayFromZero); // 23,859
    public static readonly long VnBhtnRegion1AnnualCapUsd =
        (long)Math.Round(106_200_000m * 12m / UsdToVndRate, 0, MidpointRounding.AwayFromZero); // 50,075

    public const long SgCpfOwAnnualCapUsd = 72_000L;
    public const long SgSdlAnnualCapUsd = 102L;
    public const long UsOasdiAnnualCapUsd = 176_100L;
    public const long UsFutaSutaWageBaseUsd = 7_000L;
    public const long DePensionUnempAnnualCapUsd = 104_000L;
    public const long DeHealthCareAnnualCapUsd = 71_600L;

    public static readonly JurisdictionCode[] JurisdictionOrder =
    [
        JurisdictionCode.VN,
        JurisdictionCode.SG,
        JurisdictionCode.DE,
        JurisdictionCode.US
    ];

    public static (string Country, string CityHub, long DefaultBaseUsd, long EntitySetupCostUsd) GetMeta(JurisdictionCode code) => code switch
    {
        JurisdictionCode.VN => ("Vietnam", "Ho Chi Minh City", 78_000L, 6_500L),
        JurisdictionCode.SG => ("Singapore", "Singapore CBD", 115_000L, 4_500L),
        JurisdictionCode.DE => ("Germany", "Berlin", 105_000L, 15_000L),
        JurisdictionCode.US => ("United States", "San Francisco, CA", 180_000L, 8_000L),
        _ => throw new ArgumentOutOfRangeException(nameof(code), code, "Unsupported jurisdiction code.")
    };
}

public interface IGlobalEorEngine
{
    GlobalEorCompareResponse Compare(GlobalEorCompareRequest request);
}

public sealed class GlobalEorEngine : IGlobalEorEngine
{
    public GlobalEorCompareResponse Compare(GlobalEorCompareRequest request)
    {
        var headcount = Math.Clamp(request.Headcount, 1, 1_000);
        var eorMonthlyFeeUsd = Math.Max(0L, request.EorMonthlyFeeUsd);
        var eorAnnualFeePerSeatUsd = eorMonthlyFeeUsd * 12L;
        var usHealthcareAnnualUsd = Math.Max(0L, request.UsHealthcareAnnualUsd);

        var rows = new List<JurisdictionCostComparison>(GlobalEorConstants.JurisdictionOrder.Length);

        foreach (var code in GlobalEorConstants.JurisdictionOrder)
        {
            var (country, cityHub, defaultBaseUsd, entitySetupCostUsd) = GlobalEorConstants.GetMeta(code);
            var annualBaseUsd = request.SalariesByJurisdiction is not null &&
                                request.SalariesByJurisdiction.TryGetValue(code, out var overrideSalary)
                ? Math.Max(0L, overrideSalary)
                : defaultBaseUsd;

            var items = CalculateStatutoryItems(code, annualBaseUsd, usHealthcareAnnualUsd);
            var mandatoryBurdenUsd = items.Sum(i => i.AmountUsd);
            var mandatoryBurdenPct = annualBaseUsd > 0
                ? Round2((decimal)mandatoryBurdenUsd / annualBaseUsd * 100m)
                : 0m;

            var localEntityAnnualUsd = annualBaseUsd + mandatoryBurdenUsd;
            var eorAnnualUsd = localEntityAnnualUsd + eorAnnualFeePerSeatUsd;
            var eorTotalBurdenPct = annualBaseUsd > 0
                ? Round2((decimal)(mandatoryBurdenUsd + eorAnnualFeePerSeatUsd) / annualBaseUsd * 100m)
                : 0m;
            var b2bAnnualUsd = annualBaseUsd;

            var entityBreakEvenHeadcount = eorAnnualFeePerSeatUsd > 0
                ? Math.Max(1, (int)Math.Ceiling((decimal)entitySetupCostUsd / eorAnnualFeePerSeatUsd))
                : 1;

            rows.Add(new JurisdictionCostComparison(
                Code: code,
                Country: country,
                CityHub: cityHub,
                AnnualBaseUsd: annualBaseUsd,
                AnnualBaseVnd: annualBaseUsd * GlobalEorConstants.UsdToVndRate,
                StatutoryItems: items,
                MandatoryEmployerBurdenUsd: mandatoryBurdenUsd,
                MandatoryEmployerBurdenPct: mandatoryBurdenPct,
                LocalEntityAnnualUsd: localEntityAnnualUsd,
                LocalEntityAnnualVnd: localEntityAnnualUsd * GlobalEorConstants.UsdToVndRate,
                EorFeeAnnualUsd: eorAnnualFeePerSeatUsd,
                EorAnnualUsd: eorAnnualUsd,
                EorAnnualVnd: eorAnnualUsd * GlobalEorConstants.UsdToVndRate,
                EorTotalBurdenPct: eorTotalBurdenPct,
                B2bContractorAnnualUsd: b2bAnnualUsd,
                B2bContractorAnnualVnd: b2bAnnualUsd * GlobalEorConstants.UsdToVndRate,
                EntitySetupCostUsd: entitySetupCostUsd,
                EntityBreakEvenHeadcount: entityBreakEvenHeadcount,
                TeamLocalEntityAnnualUsd: localEntityAnnualUsd * headcount,
                TeamEorAnnualUsd: eorAnnualUsd * headcount,
                TeamB2bAnnualUsd: b2bAnnualUsd * headcount));
        }

        var byCode = rows.ToDictionary(r => r.Code);
        var vn = byCode[JurisdictionCode.VN];
        var sg = byCode[JurisdictionCode.SG];
        var de = byCode[JurisdictionCode.DE];
        var us = byCode[JurisdictionCode.US];

        return new GlobalEorCompareResponse(
            Headcount: headcount,
            EorMonthlyFeeUsd: eorMonthlyFeeUsd,
            EorAnnualFeePerSeatUsd: eorAnnualFeePerSeatUsd,
            UsHealthcareAnnualUsd: usHealthcareAnnualUsd,
            UsdToVndRate: GlobalEorConstants.UsdToVndRate,
            Jurisdictions: rows,
            VietnamB2bVsUsLocal: BuildSavings(JurisdictionCode.US, "local_entity", us.LocalEntityAnnualUsd, vn.B2bContractorAnnualUsd, headcount),
            VietnamB2bVsUsEor: BuildSavings(JurisdictionCode.US, "eor", us.EorAnnualUsd, vn.B2bContractorAnnualUsd, headcount),
            VietnamB2bVsDeLocal: BuildSavings(JurisdictionCode.DE, "local_entity", de.LocalEntityAnnualUsd, vn.B2bContractorAnnualUsd, headcount),
            VietnamB2bVsDeEor: BuildSavings(JurisdictionCode.DE, "eor", de.EorAnnualUsd, vn.B2bContractorAnnualUsd, headcount),
            VietnamB2bVsSgLocal: BuildSavings(JurisdictionCode.SG, "local_entity", sg.LocalEntityAnnualUsd, vn.B2bContractorAnnualUsd, headcount),
            VietnamB2bVsVnEor: BuildSavings(JurisdictionCode.VN, "eor", vn.EorAnnualUsd, vn.B2bContractorAnnualUsd, headcount));
    }

    private static IReadOnlyList<StatutoryContributionItem> CalculateStatutoryItems(
        JurisdictionCode code,
        long annualBaseUsd,
        long usHealthcareAnnualUsd)
    {
        if (annualBaseUsd <= 0)
        {
            return [];
        }

        return code switch
        {
            JurisdictionCode.VN => BuildVietnamItems(annualBaseUsd),
            JurisdictionCode.SG => BuildSingaporeItems(annualBaseUsd),
            JurisdictionCode.DE => BuildGermanyItems(annualBaseUsd),
            JurisdictionCode.US => BuildUnitedStatesItems(annualBaseUsd, usHealthcareAnnualUsd),
            _ => throw new ArgumentOutOfRangeException(nameof(code), code, "Unsupported jurisdiction.")
        };
    }

    private static IReadOnlyList<StatutoryContributionItem> BuildVietnamItems(long annualBaseUsd)
    {
        var bhxhBase = Math.Min(annualBaseUsd, GlobalEorConstants.VnBhxhBhytAnnualCapUsd);
        var bhtnBase = Math.Min(annualBaseUsd, GlobalEorConstants.VnBhtnRegion1AnnualCapUsd);
        return
        [
            new StatutoryContributionItem("VN_BHXH", "Social Insurance (BHXH)", "17.5%", GlobalEorConstants.VnBhxhBhytAnnualCapUsd, Round0(bhxhBase * 0.175m)),
            new StatutoryContributionItem("VN_BHYT", "Health Insurance (BHYT)", "3.0%", GlobalEorConstants.VnBhxhBhytAnnualCapUsd, Round0(bhxhBase * 0.03m)),
            new StatutoryContributionItem("VN_BHTN", "Unemployment Ins. (BHTN)", "1.0%", GlobalEorConstants.VnBhtnRegion1AnnualCapUsd, Round0(bhtnBase * 0.01m))
        ];
    }

    private static IReadOnlyList<StatutoryContributionItem> BuildSingaporeItems(long annualBaseUsd)
    {
        var cpfBase = Math.Min(annualBaseUsd, GlobalEorConstants.SgCpfOwAnnualCapUsd);
        var sdlAmount = Math.Min(GlobalEorConstants.SgSdlAnnualCapUsd, Round0(annualBaseUsd * 0.0025m));
        return
        [
            new StatutoryContributionItem("SG_CPF", "Employer CPF Contribution", "17.0%", GlobalEorConstants.SgCpfOwAnnualCapUsd, Round0(cpfBase * 0.17m)),
            new StatutoryContributionItem("SG_SDL", "Skills Development Levy (SDL)", "0.25%", 40_800L, sdlAmount)
        ];
    }

    private static IReadOnlyList<StatutoryContributionItem> BuildGermanyItems(long annualBaseUsd)
    {
        var pensionBase = Math.Min(annualBaseUsd, GlobalEorConstants.DePensionUnempAnnualCapUsd);
        var healthBase = Math.Min(annualBaseUsd, GlobalEorConstants.DeHealthCareAnnualCapUsd);
        return
        [
            new StatutoryContributionItem("DE_PENSION", "Pension (Rentenversicherung)", "9.3%", GlobalEorConstants.DePensionUnempAnnualCapUsd, Round0(pensionBase * 0.093m)),
            new StatutoryContributionItem("DE_UNEMP", "Unemployment (Arbeitslosen)", "1.3%", GlobalEorConstants.DePensionUnempAnnualCapUsd, Round0(pensionBase * 0.013m)),
            new StatutoryContributionItem("DE_HEALTH", "Health (Krankenversicherung)", "8.1%", GlobalEorConstants.DeHealthCareAnnualCapUsd, Round0(healthBase * 0.081m)),
            new StatutoryContributionItem("DE_CARE", "Long-Term Care (Pflege)", "1.8%", GlobalEorConstants.DeHealthCareAnnualCapUsd, Round0(healthBase * 0.018m))
        ];
    }

    private static IReadOnlyList<StatutoryContributionItem> BuildUnitedStatesItems(long annualBaseUsd, long usHealthcareAnnualUsd)
    {
        var oasdiBase = Math.Min(annualBaseUsd, GlobalEorConstants.UsOasdiAnnualCapUsd);
        var futaBase = Math.Min(annualBaseUsd, GlobalEorConstants.UsFutaSutaWageBaseUsd);
        return
        [
            new StatutoryContributionItem("US_OASDI", "FICA Social Security (OASDI)", "6.2%", GlobalEorConstants.UsOasdiAnnualCapUsd, Round0(oasdiBase * 0.062m)),
            new StatutoryContributionItem("US_MEDICARE", "FICA Medicare", "1.45%", null, Round0(annualBaseUsd * 0.0145m)),
            new StatutoryContributionItem("US_FUTA_SUTA", "FUTA (0.6%) + CA SUTA (3.4%)", "4.0%", GlobalEorConstants.UsFutaSutaWageBaseUsd, Round0(futaBase * 0.04m)),
            new StatutoryContributionItem("US_HEALTHCARE", "Employer Group Healthcare", "Fixed/yr", null, usHealthcareAnnualUsd)
        ];
    }

    private static SavingsComparisonMetric BuildSavings(
        JurisdictionCode baselineCode,
        string baselineModel,
        long baselineAnnualUsd,
        long vietnamB2bAnnualUsd,
        int headcount)
    {
        var perEngUsd = baselineAnnualUsd - vietnamB2bAnnualUsd;
        var pct = baselineAnnualUsd > 0
            ? Round2((decimal)perEngUsd / baselineAnnualUsd * 100m)
            : 0m;
        var teamUsd = perEngUsd * headcount;
        return new SavingsComparisonMetric(
            BaselineCode: baselineCode,
            BaselineModel: baselineModel,
            BaselineAnnualUsd: baselineAnnualUsd,
            VietnamB2bAnnualUsd: vietnamB2bAnnualUsd,
            AnnualSavingsPerEngineerUsd: perEngUsd,
            AnnualSavingsPerEngineerVnd: perEngUsd * GlobalEorConstants.UsdToVndRate,
            TeamAnnualSavingsUsd: teamUsd,
            TeamAnnualSavingsVnd: teamUsd * GlobalEorConstants.UsdToVndRate,
            SavingsPercent: pct);
    }

    private static long Round0(decimal value) => (long)Math.Round(value, 0, MidpointRounding.AwayFromZero);

    private static decimal Round2(decimal value) => Math.Round(value, 2, MidpointRounding.AwayFromZero);
}
