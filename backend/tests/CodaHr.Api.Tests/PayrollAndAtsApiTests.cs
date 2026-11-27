using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using CodaHr.Domain.Ats;
using CodaHr.Domain.Payroll;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Testing;
using Xunit;

namespace CodaHr.Api.Tests;

public sealed class PayrollAndAtsApiTests
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

    private readonly VietnamPayrollEngine _engine = new();

    private static WebApplicationFactory<Program> CreateFactory() => new();

    [Fact]
    public async Task HealthEndpoint_ReturnsHealthyServiceMetadata()
    {
        using var factory = CreateFactory();
        var client = factory.CreateClient();

        var response = await client.GetAsync("/health");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("healthy", body.GetProperty("status").GetString());
        Assert.Equal("CodaHr.Api", body.GetProperty("service").GetString());
        Assert.Equal("4.0.0", body.GetProperty("version").GetString());
        Assert.Contains("109/2025", body.GetProperty("lawVersion").GetString());
        Assert.Equal("nosniff", response.Headers.GetValues("X-Content-Type-Options").Single());
    }

    [Fact]
    public async Task ConstantsEndpoint_ExposesExactLaw109AndDecree293StatutoryValues()
    {
        using var factory = CreateFactory();
        var client = factory.CreateClient();

        var response = await client.GetAsync("/api/v1/payroll/constants");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(15_500_000L, body.GetProperty("selfDeduction2026").GetInt64());
        Assert.Equal(6_200_000L, body.GetProperty("dependentDeduction2026").GetInt64());
        Assert.Equal(50_600_000L, body.GetProperty("bhxhBhytCeiling2026").GetInt64());
        Assert.Equal(5, body.GetProperty("pitBrackets2026").GetArrayLength());
    }

    [Theory]
    [InlineData(0L, 0L)]
    [InlineData(10_000_000L, 500_000L)]     // Tier 1 max: 10M * 5%
    [InlineData(30_000_000L, 2_500_000L)]   // Tier 2 max: 500k + 20M * 10%
    [InlineData(60_000_000L, 8_500_000L)]   // Tier 3 max: 2.5M + 30M * 20%
    [InlineData(100_000_000L, 20_500_000L)] // Tier 4 max: 8.5M + 40M * 30%
    [InlineData(120_000_000L, 27_500_000L)] // Tier 5: 20.5M + 20M * 35%
    public void Law109_2026_AllFiveBrackets_ComputeExactProgressivePit(long taxableIncome, long expectedTax)
    {
        var (totalTax, breakdown) = _engine.CalculateProgressivePit(taxableIncome, VietnamPayrollConstants.PitBrackets2026);
        Assert.Equal(5, breakdown.Count);
        Assert.Equal(expectedTax, totalTax);
    }

    [Fact]
    public async Task GrossToNet_17M_ZeroDependents_ZeroPit2026_WithPositiveSavingsVs2025()
    {
        using var factory = CreateFactory();
        var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync("/api/v1/payroll/gross-to-net", new PayrollCalculationRequest(
            GrossSalary: 17_000_000L,
            Dependents: 0,
            Region: RegionCode.I));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var res = await response.Content.ReadFromJsonAsync<PayrollCalculationResult>(JsonOptions);
        Assert.NotNull(res);
        Assert.Equal(1_785_000L, res.EmployeeInsurance.Total);
        Assert.Equal(0L, res.TaxableIncome2026);
        Assert.Equal(0L, res.Pit2026);
        Assert.Equal(15_215_000L, res.Net2026);
        Assert.Equal(210_750L, res.Pit2025);
        Assert.Equal(210_750L, res.MonthlyTaxSaving);
        Assert.Equal(2_529_000L, res.AnnualTaxSaving);
    }

    [Fact]
    public async Task GrossToNet_45M_OneDependent_RegionI_ExactLaw109ParityWithFrontend()
    {
        using var factory = CreateFactory();
        var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync("/api/v1/payroll/gross-to-net", new PayrollCalculationRequest(
            GrossSalary: 45_000_000L,
            Dependents: 1,
            Region: RegionCode.I));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var res = await response.Content.ReadFromJsonAsync<PayrollCalculationResult>(JsonOptions);
        Assert.NotNull(res);
        Assert.Equal(4_725_000L, res.EmployeeInsurance.Total);
        Assert.Equal(40_275_000L, res.IncomeBeforeTax);
        Assert.Equal(18_575_000L, res.TaxableIncome2026);
        Assert.Equal(1_357_500L, res.Pit2026);
        Assert.Equal(38_917_500L, res.Net2026);
        Assert.Equal(3_325_000L, res.Pit2025);
        Assert.Equal(1_967_500L, res.MonthlyTaxSaving);
        Assert.Equal(23_610_000L, res.AnnualTaxSaving);
    }

    [Theory]
    [InlineData(RegionCode.I, 5_310_000L, 106_200_000L, 1_062_000L)]
    [InlineData(RegionCode.II, 4_730_000L, 94_600_000L, 946_000L)]
    [InlineData(RegionCode.III, 4_140_000L, 82_800_000L, 828_000L)]
    [InlineData(RegionCode.IV, 3_700_000L, 74_000_000L, 740_000L)]
    public async Task GrossToNet_Enforces50_6M_BhxhBhytCap_AndAll4Decree293BhtnCaps(
        RegionCode region,
        long expectedMinWage,
        long expectedBhtnCap,
        long expectedBhtnDeduction)
    {
        using var factory = CreateFactory();
        var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync("/api/v1/payroll/gross-to-net", new PayrollCalculationRequest(
            GrossSalary: 120_000_000L,
            Dependents: 0,
            Region: region));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var res = await response.Content.ReadFromJsonAsync<PayrollCalculationResult>(JsonOptions);
        Assert.NotNull(res);
        Assert.Equal(expectedMinWage, res.RegionalMinWage);
        Assert.Equal(expectedBhtnCap, res.BhtnCeiling);
        Assert.Equal(50_600_000L, res.EmployeeInsurance.BhxhBase);
        Assert.Equal(50_600_000L, res.EmployeeInsurance.BhytBase);
        Assert.Equal(4_048_000L, res.EmployeeInsurance.Bhxh);
        Assert.Equal(759_000L, res.EmployeeInsurance.Bhyt);
        Assert.Equal(expectedBhtnCap, res.EmployeeInsurance.BhtnBase);
        Assert.Equal(expectedBhtnDeduction, res.EmployeeInsurance.Bhtn);
    }

    [Fact]
    public async Task GrossToNet_ComputesExactEmployer23_5PercentCostBreakdown()
    {
        using var factory = CreateFactory();
        var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync("/api/v1/payroll/gross-to-net", new PayrollCalculationRequest(
            GrossSalary: 30_000_000L,
            Dependents: 0,
            Region: RegionCode.I));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var res = await response.Content.ReadFromJsonAsync<PayrollCalculationResult>(JsonOptions);
        Assert.NotNull(res);
        Assert.Equal(5_250_000L, res.Employer.Bhxh);
        Assert.Equal(900_000L, res.Employer.Bhyt);
        Assert.Equal(300_000L, res.Employer.Bhtn);
        Assert.Equal(600_000L, res.Employer.UnionFee);
        Assert.Equal(7_050_000L, res.Employer.TotalContributions);
        Assert.Equal(37_050_000L, res.Employer.TotalEmployerCost);
    }

    [Fact]
    public async Task GrossToNet_AppliesCustomInsuranceBaseAndNonTaxableAllowance()
    {
        using var factory = CreateFactory();
        var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync("/api/v1/payroll/gross-to-net", new PayrollCalculationRequest(
            GrossSalary: 40_000_000L,
            Dependents: 0,
            Region: RegionCode.I,
            InsuranceMode: InsuranceMode.Custom,
            CustomInsuranceBase: 10_000_000L,
            NonTaxableAllowance: 2_000_000L));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var res = await response.Content.ReadFromJsonAsync<PayrollCalculationResult>(JsonOptions);
        Assert.NotNull(res);
        Assert.Equal(1_050_000L, res.EmployeeInsurance.Total);
        Assert.Equal(38_950_000L, res.IncomeBeforeTax);
        Assert.Equal(21_450_000L, res.TaxableIncome2026); // 38.95M - 2M allowance - 15.5M self
    }

    [Theory]
    [InlineData(12_000_000L, 0, RegionCode.IV)]
    [InlineData(25_000_000L, 1, RegionCode.II)]
    [InlineData(48_500_000L, 2, RegionCode.I)]
    [InlineData(85_000_000L, 0, RegionCode.I)]
    [InlineData(160_000_000L, 3, RegionCode.III)]
    public async Task NetToGross_BinarySearchRoundtrip_ConvergesWithin1VndAcrossAllTiers(
        long targetNet,
        int dependents,
        RegionCode region)
    {
        using var factory = CreateFactory();
        var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync("/api/v1/payroll/net-to-gross", new NetToGrossRequest(
            TargetNet: targetNet,
            Dependents: dependents,
            Region: region));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var solved = await response.Content.ReadFromJsonAsync<PayrollCalculationResult>(JsonOptions);
        Assert.NotNull(solved);
        Assert.True(Math.Abs(solved.Net2026 - targetNet) <= 1L, $"Expected Net within 1 VND of {targetNet}, got {solved.Net2026}");
        Assert.True(solved.GrossSalary >= targetNet);

        // Forward verification Gross -> Net roundtrip
        var forward = _engine.CalculateGrossToNet(new PayrollCalculationRequest(solved.GrossSalary, dependents, region));
        Assert.Equal(solved.Net2026, forward.Net2026);
        Assert.True(Math.Abs(forward.Net2026 - targetNet) <= 1L);
    }

    [Fact]
    public async Task GrossToNet_And_NetToGross_RejectNegativeInputsWith400ProblemDetails()
    {
        using var factory = CreateFactory();
        var client = factory.CreateClient();

        var badGross = await client.PostAsJsonAsync("/api/v1/payroll/gross-to-net", new PayrollCalculationRequest(-1_000_000L));
        Assert.Equal(HttpStatusCode.BadRequest, badGross.StatusCode);
        var problem = await badGross.Content.ReadFromJsonAsync<ProblemDetails>();
        Assert.NotNull(problem);
        Assert.Equal(400, problem.Status);

        var badNet = await client.PostAsJsonAsync("/api/v1/payroll/net-to-gross", new NetToGrossRequest(-500_000L));
        Assert.Equal(HttpStatusCode.BadRequest, badNet.StatusCode);
    }

    [Fact]
    public void Law2026Pit_IsStrictlyLessOrEqualToLegacy2025Pit_AcrossEntireIncomeCurve()
    {
        for (long gross = 10_000_000L; gross <= 200_000_000L; gross += 10_000_000L)
        {
            foreach (var deps in new[] { 0, 1, 2 })
            {
                var res = _engine.CalculateGrossToNet(new PayrollCalculationRequest(gross, deps, RegionCode.I));
                Assert.True(res.Pit2026 <= res.Pit2025);
                Assert.True(res.MonthlyTaxSaving >= 0L);
                Assert.True(res.Net2026 >= res.Net2025);
            }
        }
    }

    [Fact]
    public async Task BatchRunEndpoint_ComputesMultiEmployeeTotalsEmployer23_5LiabilityAndDeptRollups()
    {
        using var factory = CreateFactory();
        var client = factory.CreateClient();

        var request = new BatchPayrollRequest(
            PayPeriod: "2026-11",
            Employees:
            [
                new BatchEmployeeInput("CHR-0101", "Nguyen Minh Quan", "Engineering", 88_000_000L, 2, RegionCode.I),
                new BatchEmployeeInput("CHR-0104", "Tran Ngoc Khanh Linh", "Engineering", 62_000_000L, 1, RegionCode.I),
                new BatchEmployeeInput("CHR-0115", "Pham Thao Vy", "Product", 42_000_000L, 0, RegionCode.I),
                new BatchEmployeeInput("CHR-0141", "Huynh Gia Han", "Sales", 28_000_000L, 0, RegionCode.III)
            ]);

        var response = await client.PostAsJsonAsync("/api/v1/payroll/batch-run", request);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var summary = await response.Content.ReadFromJsonAsync<BatchPayrollSummary>(JsonOptions);
        Assert.NotNull(summary);
        Assert.Equal("2026-11", summary.PayPeriod);
        Assert.Equal(4, summary.Headcount);
        Assert.Equal(220_000_000L, summary.TotalGross);
        Assert.Equal(summary.TotalGross - summary.TotalEmployeeInsurance - summary.TotalPit2026, summary.TotalNet2026);
        Assert.Equal(summary.TotalPit2025 - summary.TotalPit2026, summary.TotalMonthlyTaxSaving);
        Assert.Equal(summary.TotalMonthlyTaxSaving * 12L, summary.TotalAnnualTaxSaving);
        Assert.Equal(
            summary.TotalEmployerBhxh + summary.TotalEmployerBhyt + summary.TotalEmployerBhtn + summary.TotalEmployerUnionFee,
            summary.TotalEmployerContributions);
        Assert.Equal(summary.TotalGross + summary.TotalEmployerContributions, summary.TotalEmployerCost);
        Assert.Equal(3, summary.Departments.Count);
        Assert.Equal(summary.TotalEmployerCost, summary.Departments.Sum(d => d.TotalEmployerCost));
    }

    [Fact]
    public async Task BatchRunEndpoint_EmptyEmployeesList_Returns400BadRequest()
    {
        using var factory = CreateFactory();
        var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync("/api/v1/payroll/batch-run", new BatchPayrollRequest("2026-11", []));
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task AtsTransition_ValidTechnicalToOffer_ComputesGrossToNetOfferAndEmployerCost()
    {
        using var factory = CreateFactory();
        var client = factory.CreateClient();

        // cand-01 starts in Technical (64M gross, band 55M-70M)
        var response = await client.PostAsJsonAsync("/api/v1/ats/candidates/cand-01/transition", new CandidateTransitionRequest(
            TargetStage: AtsStage.Offer,
            OfferMode: OfferCalculationMode.GrossToNet,
            OfferGross: 66_000_000L,
            Dependents: 1,
            Region: RegionCode.I));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var result = await response.Content.ReadFromJsonAsync<CandidateTransitionResponse>(JsonOptions);
        Assert.NotNull(result);
        Assert.Equal("cand-01", result.CandidateId);
        Assert.Equal(AtsStage.Technical, result.PreviousStage);
        Assert.Equal(AtsStage.Offer, result.CurrentStage);
        Assert.Equal("within_band", result.BandComplianceStatus);
        Assert.Equal(66_000_000L, result.OfferCompensation.GrossSalary);
        Assert.True(result.OfferCompensation.Employer.TotalEmployerCost > 66_000_000L);
        Assert.Contains(AtsStage.Hired, result.AllowedNextStages);
    }

    [Fact]
    public async Task AtsTransition_NetToGrossOfferMode_SolvesRequiredGrossWithin1Vnd()
    {
        using var factory = CreateFactory();
        var client = factory.CreateClient();

        // cand-02 starts in Offer -> Hired with Net -> Gross offer modeling
        var response = await client.PostAsJsonAsync("/api/v1/ats/candidates/cand-02/transition", new CandidateTransitionRequest(
            TargetStage: AtsStage.Hired,
            OfferMode: OfferCalculationMode.NetToGross,
            TargetNet: 48_000_000L,
            Dependents: 1,
            Region: RegionCode.I));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var result = await response.Content.ReadFromJsonAsync<CandidateTransitionResponse>(JsonOptions);
        Assert.NotNull(result);
        Assert.Equal(AtsStage.Hired, result.CurrentStage);
        Assert.Empty(result.AllowedNextStages);
        Assert.True(Math.Abs(result.OfferCompensation.Net2026 - 48_000_000L) <= 1L);
        Assert.True(result.OfferCompensation.GrossSalary > 48_000_000L);
    }

    [Theory]
    [InlineData("cand-05", AtsStage.Hired)]      // Applied -> Hired (skip forbidden)
    [InlineData("cand-05", AtsStage.Offer)]      // Applied -> Offer (skip forbidden)
    [InlineData("cand-05", AtsStage.Applied)]    // Applied -> Applied (self-transition forbidden)
    [InlineData("cand-03", AtsStage.Offer)]      // Hired -> Offer (terminal stage regression forbidden)
    [InlineData("cand-03", AtsStage.Applied)]    // Hired -> Applied (terminal stage regression forbidden)
    public async Task AtsTransition_InvalidStageJumpOrTerminalRegression_Returns400ProblemDetails(
        string candidateId,
        AtsStage invalidTarget)
    {
        using var factory = CreateFactory();
        var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync(
            $"/api/v1/ats/candidates/{candidateId}/transition",
            new CandidateTransitionRequest(TargetStage: invalidTarget));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<ProblemDetails>();
        Assert.NotNull(problem);
        Assert.Equal(400, problem.Status);
        Assert.Equal("Invalid ATS stage transition", problem.Title);
    }

    [Fact]
    public async Task AtsTransition_UnknownCandidateId_Returns404NotFound()
    {
        using var factory = CreateFactory();
        var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync(
            "/api/v1/ats/candidates/cand-unknown-999/transition",
            new CandidateTransitionRequest(TargetStage: AtsStage.Screen));

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }
}
