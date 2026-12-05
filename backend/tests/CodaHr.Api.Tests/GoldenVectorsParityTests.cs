using System.Text.Json;
using CodaHr.Domain.Payroll;
using Xunit;

namespace CodaHr.Api.Tests;

public sealed class GoldenVectorsParityTests
{
    private readonly VietnamPayrollEngine _engine = new();

    private static JsonElement LoadGoldenVectorsRoot()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null)
        {
            var candidate = Path.Combine(dir.FullName, "tests", "golden_vectors.json");
            if (File.Exists(candidate))
            {
                using var doc = JsonDocument.Parse(File.ReadAllText(candidate));
                return doc.RootElement.Clone();
            }
            dir = dir.Parent;
        }
        throw new FileNotFoundException("Could not locate shared tests/golden_vectors.json from test base directory.");
    }

    [Fact]
    public void SharedGoldenVectors_StatutoryConstantsAndDualCeilings_MatchDotNetDomain()
    {
        var root = LoadGoldenVectorsRoot();
        var c = root.GetProperty("constants");

        Assert.Equal(VietnamPayrollConstants.SelfDeduction2026, c.GetProperty("personalDeduction2026").GetInt64());
        Assert.Equal(VietnamPayrollConstants.DependentDeduction2026, c.GetProperty("dependentDeduction2026").GetInt64());
        Assert.Equal(VietnamPayrollConstants.LegacySelfDeduction2025, c.GetProperty("legacyPersonalDeduction2025").GetInt64());
        Assert.Equal(VietnamPayrollConstants.LegacyDependentDeduction2025, c.GetProperty("legacyDependentDeduction2025").GetInt64());
        Assert.Equal(VietnamPayrollConstants.BhxhBhytCeiling2026, c.GetProperty("bhxhBhytCeiling2026").GetInt64());

        var emp = c.GetProperty("employeeRates");
        Assert.Equal(VietnamPayrollConstants.EmployeeBhxhRate, emp.GetProperty("bhxh").GetDecimal());
        Assert.Equal(VietnamPayrollConstants.EmployeeBhytRate, emp.GetProperty("bhyt").GetDecimal());
        Assert.Equal(VietnamPayrollConstants.EmployeeBhtnRate, emp.GetProperty("bhtn").GetDecimal());

        var er = c.GetProperty("employerRates");
        Assert.Equal(VietnamPayrollConstants.EmployerBhxhRate, er.GetProperty("bhxh").GetDecimal());
        Assert.Equal(VietnamPayrollConstants.EmployerBhytRate, er.GetProperty("bhyt").GetDecimal());
        Assert.Equal(VietnamPayrollConstants.EmployerBhtnRate, er.GetProperty("bhtn").GetDecimal());
        Assert.Equal(VietnamPayrollConstants.EmployerUnionFeeRate, er.GetProperty("unionFee").GetDecimal());
        Assert.Equal(
            VietnamPayrollConstants.EmployerBhxhRate +
            VietnamPayrollConstants.EmployerBhytRate +
            VietnamPayrollConstants.EmployerBhtnRate +
            VietnamPayrollConstants.EmployerUnionFeeRate,
            er.GetProperty("total").GetDecimal());

        var minWages = c.GetProperty("regionalMinWages2026");
        var bhtnCaps = c.GetProperty("bhtnCeilings2026");
        foreach (var region in Enum.GetValues<RegionCode>())
        {
            var key = region.ToString();
            Assert.Equal(minWages.GetProperty(key).GetInt64(), VietnamPayrollConstants.GetRegionalMinWage(region));
            Assert.Equal(bhtnCaps.GetProperty(key).GetInt64(), VietnamPayrollConstants.GetBhtnCeiling(region));
        }

        var brackets = c.GetProperty("pitBrackets2026");
        Assert.Equal(VietnamPayrollConstants.PitBrackets2026.Count, brackets.GetArrayLength());
        for (var i = 0; i < VietnamPayrollConstants.PitBrackets2026.Count; i++)
        {
            var expected = brackets[i];
            var actual = VietnamPayrollConstants.PitBrackets2026[i];
            Assert.Equal(expected.GetProperty("level").GetInt32(), actual.Level);
            Assert.Equal(expected.GetProperty("min").GetInt64(), actual.Min);
            var maxProp = expected.GetProperty("max");
            var expectedMax = maxProp.ValueKind == JsonValueKind.Null ? (long?)null : maxProp.GetInt64();
            Assert.Equal(expectedMax, actual.Max);
            Assert.Equal(expected.GetProperty("rate").GetDecimal(), actual.Rate);
        }
    }

    [Fact]
    public void SharedGoldenVectors_ProgressivePit5TierThresholds_MatchExactVnd()
    {
        var root = LoadGoldenVectorsRoot();
        foreach (var item in root.GetProperty("progressivePit2026Vectors").EnumerateArray())
        {
            var taxable = item.GetProperty("taxableIncome").GetInt64();
            var expectedTax = item.GetProperty("expectedTax").GetInt64();
            var (actualTax, _) = _engine.CalculateProgressivePit(taxable, VietnamPayrollConstants.PitBrackets2026);
            Assert.Equal(expectedTax, actualTax);
        }
    }

    [Fact]
    public void SharedGoldenVectors_GrossToNetAnd23_5EmployerLedger_BitIdenticalParity()
    {
        var root = LoadGoldenVectorsRoot();
        foreach (var vec in root.GetProperty("grossToNetVectors").EnumerateArray())
        {
            var id = vec.GetProperty("id").GetString() ?? "vector";
            var gross = vec.GetProperty("grossSalary").GetInt64();
            var deps = vec.GetProperty("dependents").GetInt32();
            var region = Enum.Parse<RegionCode>(vec.GetProperty("region").GetString()!, ignoreCase: true);
            var exp = vec.GetProperty("expected");

            var res = _engine.CalculateGrossToNet(new PayrollCalculationRequest(gross, deps, region));

            Assert.True(exp.GetProperty("bhxhBase").GetInt64() == res.EmployeeInsurance.BhxhBase, id);
            Assert.True(exp.GetProperty("bhtnBase").GetInt64() == res.EmployeeInsurance.BhtnBase, id);
            Assert.True(exp.GetProperty("empBhxh").GetInt64() == res.EmployeeInsurance.Bhxh, id);
            Assert.True(exp.GetProperty("empBhyt").GetInt64() == res.EmployeeInsurance.Bhyt, id);
            Assert.True(exp.GetProperty("empBhtn").GetInt64() == res.EmployeeInsurance.Bhtn, id);
            Assert.True(exp.GetProperty("empInsuranceTotal").GetInt64() == res.EmployeeInsurance.Total, id);
            Assert.True(exp.GetProperty("incomeBeforeTax").GetInt64() == res.IncomeBeforeTax, id);
            Assert.True(exp.GetProperty("taxableIncome2026").GetInt64() == res.TaxableIncome2026, id);
            Assert.True(exp.GetProperty("pit2026").GetInt64() == res.Pit2026, id);
            Assert.True(exp.GetProperty("net2026").GetInt64() == res.Net2026, id);
            Assert.True(exp.GetProperty("taxableIncome2025").GetInt64() == res.TaxableIncome2025, id);
            Assert.True(exp.GetProperty("pit2025").GetInt64() == res.Pit2025, id);
            Assert.True(exp.GetProperty("net2025").GetInt64() == res.Net2025, id);
            Assert.True(exp.GetProperty("monthlyTaxSaving").GetInt64() == res.MonthlyTaxSaving, id);
            Assert.True(exp.GetProperty("annualTaxSaving").GetInt64() == res.AnnualTaxSaving, id);
            Assert.True(exp.GetProperty("erBhxh").GetInt64() == res.Employer.Bhxh, id);
            Assert.True(exp.GetProperty("erBhyt").GetInt64() == res.Employer.Bhyt, id);
            Assert.True(exp.GetProperty("erBhtn").GetInt64() == res.Employer.Bhtn, id);
            Assert.True(exp.GetProperty("erUnionFee").GetInt64() == res.Employer.UnionFee, id);
            Assert.True(exp.GetProperty("erTotalContributions").GetInt64() == res.Employer.TotalContributions, id);
            Assert.True(exp.GetProperty("erTotalEmployerCost").GetInt64() == res.Employer.TotalEmployerCost, id);
        }
    }

    [Fact]
    public void SharedGoldenVectors_NetToGrossBinarySearch_ConvergesWithin32ItersAnd1Vnd()
    {
        var root = LoadGoldenVectorsRoot();
        foreach (var vec in root.GetProperty("netToGrossVectors").EnumerateArray())
        {
            var id = vec.GetProperty("id").GetString() ?? "net-vector";
            var targetNet = vec.GetProperty("targetNet").GetInt64();
            var deps = vec.GetProperty("dependents").GetInt32();
            var region = Enum.Parse<RegionCode>(vec.GetProperty("region").GetString()!, ignoreCase: true);
            var maxIter = vec.GetProperty("maxIterations").GetInt32();
            var maxRes = vec.GetProperty("maxResidualVnd").GetInt64();

            var (solved, iterations, residual) = _engine.SolveNetToGrossDetailed(
                new NetToGrossRequest(targetNet, deps, region));

            Assert.True(iterations > 0 && iterations <= maxIter, $"{id}: iterations={iterations}");
            Assert.True(residual <= maxRes, $"{id}: residual={residual}");
            Assert.True(Math.Abs(solved.Net2026 - targetNet) <= maxRes, $"{id}: net={solved.Net2026}");
        }
    }

    [Fact]
    public void SharedGoldenVectors_Pit2026DominanceCurve_HoldsAcrossAllRegionsAndDependents()
    {
        var root = LoadGoldenVectorsRoot();
        var curve = root.GetProperty("pitDominanceCurve");
        var minGross = curve.GetProperty("minGross").GetInt64();
        var maxGross = curve.GetProperty("maxGross").GetInt64();
        var stepGross = curve.GetProperty("stepGross").GetInt64();
        var depsList = curve.GetProperty("dependentsList").EnumerateArray().Select(x => x.GetInt32()).ToArray();
        var regions = curve.GetProperty("regions").EnumerateArray()
            .Select(x => Enum.Parse<RegionCode>(x.GetString()!, ignoreCase: true))
            .ToArray();

        for (var gross = minGross; gross <= maxGross; gross += stepGross)
        {
            foreach (var deps in depsList)
            {
                foreach (var region in regions)
                {
                    var res = _engine.CalculateGrossToNet(new PayrollCalculationRequest(gross, deps, region));
                    Assert.True(res.Pit2026 <= res.Pit2025);
                    Assert.True(res.Net2026 >= res.Net2025);
                }
            }
        }
    }
}
