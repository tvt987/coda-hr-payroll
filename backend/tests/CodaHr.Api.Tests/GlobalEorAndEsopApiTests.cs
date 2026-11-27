using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using CodaHr.Domain.Equity;
using CodaHr.Domain.GlobalEor;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Testing;
using Xunit;

namespace CodaHr.Api.Tests;

public sealed class GlobalEorAndEsopApiTests
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

    private static WebApplicationFactory<Program> CreateFactory() => new();

    [Fact]
    public async Task GlobalEorCompare_DefaultSeniorArchitect_Returns4CountriesAnd62PercentUsSavings()
    {
        using var factory = CreateFactory();
        var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync("/api/v1/global/eor-compare", new GlobalEorCompareRequest());
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var body = await response.Content.ReadFromJsonAsync<GlobalEorCompareResponse>(JsonOptions);
        Assert.NotNull(body);
        Assert.Equal(1, body.Headcount);
        Assert.Equal(599L, body.EorMonthlyFeeUsd);
        Assert.Equal(7_188L, body.EorAnnualFeePerSeatUsd);
        Assert.Equal(4, body.Jurisdictions.Count);

        var vn = body.Jurisdictions.Single(j => j.Code == JurisdictionCode.VN);
        var sg = body.Jurisdictions.Single(j => j.Code == JurisdictionCode.SG);
        var de = body.Jurisdictions.Single(j => j.Code == JurisdictionCode.DE);
        var us = body.Jurisdictions.Single(j => j.Code == JurisdictionCode.US);

        Assert.Equal(5_392L, vn.MandatoryEmployerBurdenUsd);
        Assert.Equal(83_392L, vn.LocalEntityAnnualUsd);
        Assert.Equal(90_580L, vn.EorAnnualUsd);
        Assert.Equal(78_000L, vn.B2bContractorAnnualUsd);

        Assert.Equal(12_342L, sg.MandatoryEmployerBurdenUsd);
        Assert.Equal(127_342L, sg.LocalEntityAnnualUsd);

        Assert.Equal(18_113L, de.MandatoryEmployerBurdenUsd);
        Assert.Equal(123_113L, de.LocalEntityAnnualUsd);

        Assert.Equal(25_808L, us.MandatoryEmployerBurdenUsd);
        Assert.Equal(205_808L, us.LocalEntityAnnualUsd);
        Assert.Equal(212_996L, us.EorAnnualUsd);

        Assert.Equal(127_808L, body.VietnamB2bVsUsLocal.AnnualSavingsPerEngineerUsd);
        Assert.Equal(62.10m, body.VietnamB2bVsUsLocal.SavingsPercent);
        Assert.Equal(45_113L, body.VietnamB2bVsDeLocal.AnnualSavingsPerEngineerUsd);
        Assert.Equal(36.64m, body.VietnamB2bVsDeLocal.SavingsPercent);
    }

    [Fact]
    public async Task GlobalEorCompare_VietnamBelowCap_AppliesExact21_5PercentEmployerRate()
    {
        using var factory = CreateFactory();
        var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync("/api/v1/global/eor-compare", new GlobalEorCompareRequest(
            SalariesByJurisdiction: new Dictionary<JurisdictionCode, long>
            {
                [JurisdictionCode.VN] = 20_000L
            }));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<GlobalEorCompareResponse>(JsonOptions);
        Assert.NotNull(body);
        var vn = body.Jurisdictions.Single(j => j.Code == JurisdictionCode.VN);
        Assert.Equal(4_300L, vn.MandatoryEmployerBurdenUsd);
        Assert.Equal(21.50m, vn.MandatoryEmployerBurdenPct);
    }

    [Fact]
    public async Task GlobalEorCompare_SingaporeCpf17Percent_CapsAtAnnualOrdinaryWageCeiling()
    {
        using var factory = CreateFactory();
        var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync("/api/v1/global/eor-compare", new GlobalEorCompareRequest(
            SalariesByJurisdiction: new Dictionary<JurisdictionCode, long>
            {
                [JurisdictionCode.SG] = 150_000L
            }));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<GlobalEorCompareResponse>(JsonOptions);
        Assert.NotNull(body);
        var sg = body.Jurisdictions.Single(j => j.Code == JurisdictionCode.SG);
        var cpfItem = sg.StatutoryItems.Single(i => i.Code == "SG_CPF");
        Assert.Equal(12_240L, cpfItem.AmountUsd); // 17% * 72,000 cap
    }

    [Fact]
    public async Task GlobalEorCompare_GermanyBelowCap_AppliesExact20_5PercentSocialSecurity()
    {
        using var factory = CreateFactory();
        var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync("/api/v1/global/eor-compare", new GlobalEorCompareRequest(
            SalariesByJurisdiction: new Dictionary<JurisdictionCode, long>
            {
                [JurisdictionCode.DE] = 60_000L
            }));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<GlobalEorCompareResponse>(JsonOptions);
        Assert.NotNull(body);
        var de = body.Jurisdictions.Single(j => j.Code == JurisdictionCode.DE);
        Assert.Equal(12_300L, de.MandatoryEmployerBurdenUsd);
        Assert.Equal(20.50m, de.MandatoryEmployerBurdenPct);
    }

    [Fact]
    public async Task GlobalEorCompare_ScalesTeamAnnualCostsAndVndSavingsByHeadcount()
    {
        using var factory = CreateFactory();
        var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync("/api/v1/global/eor-compare", new GlobalEorCompareRequest(
            EorMonthlyFeeUsd: 599L,
            UsHealthcareAnnualUsd: 12_000L,
            Headcount: 5));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<GlobalEorCompareResponse>(JsonOptions);
        Assert.NotNull(body);
        Assert.Equal(5, body.Headcount);
        Assert.Equal(127_808L * 5L, body.VietnamB2bVsUsLocal.TeamAnnualSavingsUsd);
        Assert.Equal(127_808L * 5L * 25_450L, body.VietnamB2bVsUsLocal.TeamAnnualSavingsVnd);

        var us = body.Jurisdictions.Single(j => j.Code == JurisdictionCode.US);
        Assert.Equal(us.LocalEntityAnnualUsd * 5L, us.TeamLocalEntityAnnualUsd);
        Assert.Equal(us.EorAnnualUsd * 5L, us.TeamEorAnnualUsd);
    }

    [Fact]
    public async Task GlobalEorCompare_CustomEorFeeAndUsHealthcare_RecomputesEmployerCosts()
    {
        using var factory = CreateFactory();
        var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync("/api/v1/global/eor-compare", new GlobalEorCompareRequest(
            EorMonthlyFeeUsd: 499L,
            UsHealthcareAnnualUsd: 18_000L,
            Headcount: 1));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<GlobalEorCompareResponse>(JsonOptions);
        Assert.NotNull(body);
        Assert.Equal(5_988L, body.EorAnnualFeePerSeatUsd);

        var us = body.Jurisdictions.Single(j => j.Code == JurisdictionCode.US);
        Assert.Equal(211_808L, us.LocalEntityAnnualUsd); // +6,000 more healthcare
        Assert.Equal(217_796L, us.EorAnnualUsd);
    }

    [Theory]
    [InlineData(0, 599L, 12_000L)]
    [InlineData(1_001, 599L, 12_000L)]
    [InlineData(1, -100L, 12_000L)]
    [InlineData(1, 599L, -500L)]
    public async Task GlobalEorCompare_InvalidParameters_Returns400ProblemDetails(
        int headcount,
        long eorFee,
        long healthcare)
    {
        using var factory = CreateFactory();
        var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync("/api/v1/global/eor-compare", new GlobalEorCompareRequest(
            EorMonthlyFeeUsd: eorFee,
            UsHealthcareAnnualUsd: healthcare,
            Headcount: headcount));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<ProblemDetails>();
        Assert.NotNull(problem);
        Assert.Equal(400, problem.Status);
    }

    [Fact]
    public async Task EsopSchedule_Standard4Year12MonthCliff_ComputesExactCliffAndMonthlyRamp()
    {
        using var factory = CreateFactory();
        var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync("/api/v1/equity/esop-schedule", new EsopScheduleRequest(
            OptionGrantShares: 60_000L,
            StrikePriceUsd: 1.00m,
            Current409AFmvUsd: 2.50m,
            ExitMultiple: 5.0m));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<EsopScheduleResponse>(JsonOptions);
        Assert.NotNull(body);
        Assert.Equal(49, body.Schedule.Count);
        Assert.Equal(4, body.Milestones.Count);
        Assert.Equal(12.50m, body.ProjectedExitSharePriceUsd);
        Assert.Equal(15_000L, body.CliffUnlockShares);
        Assert.Equal(1_250L, body.MonthlyPostCliffShares);

        // Months 0..11 must be strictly 0 vested shares
        for (var m = 0; m < 12; m++)
        {
            Assert.Equal(0L, body.Schedule[m].CumulativeVestedShares);
        }

        // Month 12 cliff unlocks exact 25%
        var cliff = body.Schedule[12];
        Assert.True(cliff.IsCliffMonth);
        Assert.Equal(15_000L, cliff.CumulativeVestedShares);
        Assert.Equal(25.00m, cliff.VestedPercent);
        Assert.Equal(172_312.50m, cliff.VnNetExitPayoutUsd);
        Assert.Equal(138_000.00m, cliff.UsNetExitPayoutUsd);

        // Month 48 reaches 100% with exact VN 0.1% vs US 20% tax parity
        Assert.Equal(60_000L, body.Schedule[48].CumulativeVestedShares);
        Assert.Equal(60_000.00m, body.TotalExerciseCostUsd);
        Assert.Equal(750_000.00m, body.TotalGrossExitProceedsUsd);
        Assert.Equal(690_000.00m, body.TotalGrossSpreadGainUsd);
        Assert.Equal(750.00m, body.TotalVnSecuritiesTaxUsd);
        Assert.Equal(689_250.00m, body.TotalVnNetExitPayoutUsd);
        Assert.Equal(138_000.00m, body.TotalUsCapitalGainsTaxUsd);
        Assert.Equal(552_000.00m, body.TotalUsNetExitPayoutUsd);
        Assert.Equal(137_250.00m, body.VnVsUsTaxSavingsUsd);
    }

    [Fact]
    public async Task EsopSchedule_UsCapitalGainsRegimeSelection_SetsSelectedPayoutToUsNet()
    {
        using var factory = CreateFactory();
        var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync("/api/v1/equity/esop-schedule", new EsopScheduleRequest(
            OptionGrantShares: 100_000L,
            StrikePriceUsd: 2.00m,
            Current409AFmvUsd: 4.00m,
            ExitMultiple: 3.0m,
            SelectedTaxRegime: EsopTaxRegime.UsLongTermCapitalGains));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<EsopScheduleResponse>(JsonOptions);
        Assert.NotNull(body);
        Assert.Equal(EsopTaxRegime.UsLongTermCapitalGains, body.SelectedTaxRegime);
        Assert.Equal(body.TotalUsNetExitPayoutUsd, body.SelectedNetExitPayoutUsd);
        Assert.True(body.TotalVnNetExitPayoutUsd > body.TotalUsNetExitPayoutUsd);
    }

    [Fact]
    public async Task EsopSchedule_UnderwaterOptions_ReturnsZeroGainZeroTaxAndUnderwaterFlag()
    {
        using var factory = CreateFactory();
        var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync("/api/v1/equity/esop-schedule", new EsopScheduleRequest(
            OptionGrantShares: 50_000L,
            StrikePriceUsd: 5.00m,
            Current409AFmvUsd: 2.00m,
            ExitMultiple: 2.0m));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<EsopScheduleResponse>(JsonOptions);
        Assert.NotNull(body);
        Assert.True(body.IsUnderwaterAtExit);
        Assert.Equal(0m, body.TotalGrossSpreadGainUsd);
        Assert.Equal(0m, body.TotalVnSecuritiesTaxUsd);
        Assert.Equal(0m, body.TotalUsCapitalGainsTaxUsd);
        Assert.Equal(0m, body.TotalVnNetExitPayoutUsd);
    }

    [Fact]
    public async Task EsopSchedule_ZeroCliffSchedule_VestsLinearlyFromMonthOne()
    {
        using var factory = CreateFactory();
        var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync("/api/v1/equity/esop-schedule", new EsopScheduleRequest(
            OptionGrantShares: 48_000L,
            StrikePriceUsd: 1.00m,
            Current409AFmvUsd: 2.00m,
            ExitMultiple: 5.0m,
            TotalMonths: 48,
            CliffMonths: 0));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<EsopScheduleResponse>(JsonOptions);
        Assert.NotNull(body);
        Assert.Equal(1_000L, body.Schedule[1].CumulativeVestedShares);
        Assert.Equal(6_000L, body.Schedule[6].CumulativeVestedShares);
        Assert.False(body.Schedule[12].IsCliffMonth);
        Assert.Equal(48_000L, body.Schedule[48].CumulativeVestedShares);
    }

    [Fact]
    public async Task EsopSchedule_NonDivisibleGrantReconcilesExactTotalAtMonth48()
    {
        using var factory = CreateFactory();
        var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync("/api/v1/equity/esop-schedule", new EsopScheduleRequest(
            OptionGrantShares: 10_000L,
            StrikePriceUsd: 0.75m,
            Current409AFmvUsd: 2.00m,
            ExitMultiple: 4.0m));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<EsopScheduleResponse>(JsonOptions);
        Assert.NotNull(body);
        Assert.Equal(2_500L, body.Schedule[12].CumulativeVestedShares);
        Assert.Equal(10_000L, body.Schedule[48].CumulativeVestedShares);
        Assert.Equal(10_000L, body.Schedule.Sum(p => p.NewlyVestedShares));
    }

    [Theory]
    [InlineData(0L, 1.0, 2.5, 5.0, 48, 12)]
    [InlineData(50_000L, -0.5, 2.5, 5.0, 48, 12)]
    [InlineData(50_000L, 1.0, 0.0, 5.0, 48, 12)]
    [InlineData(50_000L, 1.0, 2.5, 0.0, 48, 12)]
    [InlineData(50_000L, 1.0, 2.5, 5.0, 48, 60)]
    public async Task EsopSchedule_InvalidInputs_Returns400ProblemDetails(
        long shares,
        double strike,
        double fmv,
        double multiple,
        int totalMonths,
        int cliffMonths)
    {
        using var factory = CreateFactory();
        var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync("/api/v1/equity/esop-schedule", new EsopScheduleRequest(
            OptionGrantShares: shares,
            StrikePriceUsd: (decimal)strike,
            Current409AFmvUsd: (decimal)fmv,
            ExitMultiple: (decimal)multiple,
            TotalMonths: totalMonths,
            CliffMonths: cliffMonths));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<ProblemDetails>();
        Assert.NotNull(problem);
        Assert.Equal(400, problem.Status);
    }
}
