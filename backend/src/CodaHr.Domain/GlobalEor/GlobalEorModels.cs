using System.Text.Json.Serialization;

namespace CodaHr.Domain.GlobalEor;

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum JurisdictionCode
{
    VN = 0,
    SG = 1,
    DE = 2,
    US = 3
}

public sealed record GlobalEorCompareRequest(
    Dictionary<JurisdictionCode, long>? SalariesByJurisdiction = null,
    long EorMonthlyFeeUsd = GlobalEorConstants.DefaultEorMonthlyFeeUsd,
    long UsHealthcareAnnualUsd = GlobalEorConstants.DefaultUsHealthcareAnnualUsd,
    int Headcount = 1);

public sealed record StatutoryContributionItem(
    string Code,
    string Label,
    string RateLabel,
    long? CappedAtUsd,
    long AmountUsd);

public sealed record JurisdictionCostComparison(
    JurisdictionCode Code,
    string Country,
    string CityHub,
    long AnnualBaseUsd,
    long AnnualBaseVnd,
    IReadOnlyList<StatutoryContributionItem> StatutoryItems,
    long MandatoryEmployerBurdenUsd,
    decimal MandatoryEmployerBurdenPct,
    long LocalEntityAnnualUsd,
    long LocalEntityAnnualVnd,
    long EorFeeAnnualUsd,
    long EorAnnualUsd,
    long EorAnnualVnd,
    decimal EorTotalBurdenPct,
    long B2bContractorAnnualUsd,
    long B2bContractorAnnualVnd,
    long EntitySetupCostUsd,
    int EntityBreakEvenHeadcount,
    long TeamLocalEntityAnnualUsd,
    long TeamEorAnnualUsd,
    long TeamB2bAnnualUsd);

public sealed record SavingsComparisonMetric(
    JurisdictionCode BaselineCode,
    string BaselineModel,
    long BaselineAnnualUsd,
    long VietnamB2bAnnualUsd,
    long AnnualSavingsPerEngineerUsd,
    long AnnualSavingsPerEngineerVnd,
    long TeamAnnualSavingsUsd,
    long TeamAnnualSavingsVnd,
    decimal SavingsPercent);

public sealed record GlobalEorCompareResponse(
    int Headcount,
    long EorMonthlyFeeUsd,
    long EorAnnualFeePerSeatUsd,
    long UsHealthcareAnnualUsd,
    long UsdToVndRate,
    IReadOnlyList<JurisdictionCostComparison> Jurisdictions,
    SavingsComparisonMetric VietnamB2bVsUsLocal,
    SavingsComparisonMetric VietnamB2bVsUsEor,
    SavingsComparisonMetric VietnamB2bVsDeLocal,
    SavingsComparisonMetric VietnamB2bVsDeEor,
    SavingsComparisonMetric VietnamB2bVsSgLocal,
    SavingsComparisonMetric VietnamB2bVsVnEor);
