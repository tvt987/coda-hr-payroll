namespace CodaHr.Domain.Payroll;

public interface IVietnamPayrollEngine
{
    (long TotalTax, IReadOnlyList<PitBracketSlice> Breakdown) CalculateProgressivePit(
        long taxableIncome,
        IReadOnlyList<PitBracket> brackets);

    PayrollCalculationResult CalculateGrossToNet(PayrollCalculationRequest request);

    PayrollCalculationResult SolveNetToGross(NetToGrossRequest request);

    (PayrollCalculationResult Result, int Iterations, long ResidualVnd) SolveNetToGrossDetailed(NetToGrossRequest request);

    BatchPayrollSummary RunBatchPayroll(BatchPayrollRequest request);
}

public sealed class VietnamPayrollEngine : IVietnamPayrollEngine
{
    private static long RoundVnd(decimal amount) =>
        (long)Math.Round(amount, 0, MidpointRounding.AwayFromZero);

    public (long TotalTax, IReadOnlyList<PitBracketSlice> Breakdown) CalculateProgressivePit(
        long taxableIncome,
        IReadOnlyList<PitBracket> brackets)
    {
        var safeTaxable = Math.Max(0L, taxableIncome);
        long totalTax = 0;
        var slices = new List<PitBracketSlice>(brackets.Count);

        foreach (var bracket in brackets)
        {
            if (safeTaxable <= bracket.Min)
            {
                slices.Add(new PitBracketSlice(bracket.Level, bracket.Min, bracket.Max, bracket.Rate, 0L, 0L));
                continue;
            }

            var upper = bracket.Max.HasValue ? Math.Min(safeTaxable, bracket.Max.Value) : safeTaxable;
            var taxableInBracket = Math.Max(0L, upper - bracket.Min);
            var taxAmount = RoundVnd(taxableInBracket * bracket.Rate);
            totalTax += taxAmount;

            slices.Add(new PitBracketSlice(
                bracket.Level,
                bracket.Min,
                bracket.Max,
                bracket.Rate,
                taxableInBracket,
                taxAmount));
        }

        return (totalTax, slices);
    }

    public PayrollCalculationResult CalculateGrossToNet(PayrollCalculationRequest request)
    {
        if (request.GrossSalary < 0)
            throw new ArgumentOutOfRangeException(nameof(request.GrossSalary), "Gross salary cannot be negative.");
        if (request.Dependents < 0 || request.Dependents > 20)
            throw new ArgumentOutOfRangeException(nameof(request.Dependents), "Dependents must be between 0 and 20.");
        if (request.NonTaxableAllowance < 0)
            throw new ArgumentOutOfRangeException(nameof(request.NonTaxableAllowance), "Non-taxable allowance cannot be negative.");
        if (request.InsuranceMode == InsuranceMode.Custom && request.CustomInsuranceBase is < 0)
            throw new ArgumentOutOfRangeException(nameof(request.CustomInsuranceBase), "Custom insurance base cannot be negative.");

        var gross = request.GrossSalary;
        var dependents = request.Dependents;
        var region = request.Region;
        var nonTaxableAllowance = request.NonTaxableAllowance;

        var regionalMinWage = VietnamPayrollConstants.GetRegionalMinWage(region);
        var bhtnCeiling = VietnamPayrollConstants.GetBhtnCeiling(region);

        var declaredBase = request.InsuranceMode == InsuranceMode.Custom && request.CustomInsuranceBase.HasValue
            ? request.CustomInsuranceBase.Value
            : gross;

        var bhxhBase = Math.Min(declaredBase, VietnamPayrollConstants.BhxhBhytCeiling2026);
        var bhytBase = Math.Min(declaredBase, VietnamPayrollConstants.BhxhBhytCeiling2026);
        var bhtnBase = Math.Min(declaredBase, bhtnCeiling);

        var empBhxh = RoundVnd(bhxhBase * VietnamPayrollConstants.EmployeeBhxhRate);
        var empBhyt = RoundVnd(bhytBase * VietnamPayrollConstants.EmployeeBhytRate);
        var empBhtn = RoundVnd(bhtnBase * VietnamPayrollConstants.EmployeeBhtnRate);
        var empTotalIns = empBhxh + empBhyt + empBhtn;

        var employeeInsurance = new InsuranceBreakdown(
            bhxhBase,
            bhytBase,
            bhtnBase,
            empBhxh,
            empBhyt,
            empBhtn,
            empTotalIns);

        var incomeBeforeTax = Math.Max(0L, gross - empTotalIns);
        var assessableIncome = Math.Max(0L, incomeBeforeTax - nonTaxableAllowance);

        // 2026 Law No. 109/2025/QH15 (5 brackets, 15.5M / 6.2M)
        var selfDed2026 = VietnamPayrollConstants.SelfDeduction2026;
        var depDed2026 = dependents * VietnamPayrollConstants.DependentDeduction2026;
        var totalDed2026 = selfDed2026 + depDed2026;
        var taxable2026 = Math.Max(0L, assessableIncome - totalDed2026);
        var (pit2026, pit2026Breakdown) = CalculateProgressivePit(taxable2026, VietnamPayrollConstants.PitBrackets2026);
        var net2026 = gross - empTotalIns - pit2026;

        // Legacy 2025 Law comparison (7 brackets, 11M / 4.4M)
        var selfDed2025 = VietnamPayrollConstants.LegacySelfDeduction2025;
        var depDed2025 = dependents * VietnamPayrollConstants.LegacyDependentDeduction2025;
        var totalDed2025 = selfDed2025 + depDed2025;
        var taxable2025 = Math.Max(0L, assessableIncome - totalDed2025);
        var (pit2025, pit2025Breakdown) = CalculateProgressivePit(taxable2025, VietnamPayrollConstants.PitBrackets2025);
        var net2025 = gross - empTotalIns - pit2025;

        var monthlyTaxSaving = Math.Max(0L, pit2025 - pit2026);
        var annualTaxSaving = monthlyTaxSaving * 12L;
        var savingPctVs2025 = pit2025 > 0
            ? Math.Round((decimal)monthlyTaxSaving / pit2025 * 100m, 2, MidpointRounding.AwayFromZero)
            : 0m;

        // Employer Mandatory Contributions (17.5% BHXH + 3% BHYT + 1% BHTN + 2% Trade Union = 23.5%)
        var erBhxh = RoundVnd(bhxhBase * VietnamPayrollConstants.EmployerBhxhRate);
        var erBhyt = RoundVnd(bhytBase * VietnamPayrollConstants.EmployerBhytRate);
        var erBhtn = RoundVnd(bhtnBase * VietnamPayrollConstants.EmployerBhtnRate);
        var erUnion = RoundVnd(bhxhBase * VietnamPayrollConstants.EmployerUnionFeeRate);
        var totalErContrib = erBhxh + erBhyt + erBhtn + erUnion;

        var employer = new EmployerCostBreakdown(
            erBhxh,
            erBhyt,
            erBhtn,
            erUnion,
            totalErContrib,
            gross + totalErContrib);

        var effRate2026 = gross > 0
            ? Math.Round((decimal)pit2026 / gross * 100m, 4, MidpointRounding.AwayFromZero)
            : 0m;
        var effRate2025 = gross > 0
            ? Math.Round((decimal)pit2025 / gross * 100m, 4, MidpointRounding.AwayFromZero)
            : 0m;

        return new PayrollCalculationResult(
            GrossSalary: gross,
            NonTaxableAllowance: nonTaxableAllowance,
            Dependents: dependents,
            Region: region,
            RegionalMinWage: regionalMinWage,
            BhtnCeiling: bhtnCeiling,
            BhxhBhytCeiling: VietnamPayrollConstants.BhxhBhytCeiling2026,
            EmployeeInsurance: employeeInsurance,
            IncomeBeforeTax: incomeBeforeTax,
            SelfDeduction2026: selfDed2026,
            DependentDeduction2026: depDed2026,
            TotalDeduction2026: totalDed2026,
            TaxableIncome2026: taxable2026,
            Pit2026: pit2026,
            Pit2026Breakdown: pit2026Breakdown,
            Net2026: net2026,
            EffectiveTaxRate2026: effRate2026,
            SelfDeduction2025: selfDed2025,
            DependentDeduction2025: depDed2025,
            TotalDeduction2025: totalDed2025,
            TaxableIncome2025: taxable2025,
            Pit2025: pit2025,
            Pit2025Breakdown: pit2025Breakdown,
            Net2025: net2025,
            EffectiveTaxRate2025: effRate2025,
            MonthlyTaxSaving: monthlyTaxSaving,
            AnnualTaxSaving: annualTaxSaving,
            SavingPercentVs2025: savingPctVs2025,
            Employer: employer);
    }

    /// <summary>
    /// Binary-search inverse Net -> Gross solver converging in <= 32 iterations to <= 1 VND residual across any bracket.
    /// </summary>
    public (PayrollCalculationResult Result, int Iterations, long ResidualVnd) SolveNetToGrossDetailed(NetToGrossRequest request)
    {
        if (request.TargetNet < 0)
            throw new ArgumentOutOfRangeException(nameof(request.TargetNet), "Target net salary cannot be negative.");
        if (request.Dependents < 0 || request.Dependents > 20)
            throw new ArgumentOutOfRangeException(nameof(request.Dependents), "Dependents must be between 0 and 20.");
        if (request.NonTaxableAllowance < 0)
            throw new ArgumentOutOfRangeException(nameof(request.NonTaxableAllowance), "Non-taxable allowance cannot be negative.");

        if (request.TargetNet == 0)
        {
            var zeroRes = CalculateGrossToNet(new PayrollCalculationRequest(
                0L,
                request.Dependents,
                request.Region,
                request.InsuranceMode,
                request.CustomInsuranceBase,
                request.NonTaxableAllowance));
            return (zeroRes, 0, 0L);
        }

        PayrollCalculationResult Eval(long gross) => CalculateGrossToNet(new PayrollCalculationRequest(
            gross,
            request.Dependents,
            request.Region,
            request.InsuranceMode,
            request.CustomInsuranceBase,
            request.NonTaxableAllowance));

        var iterations = 0;
        var low = request.TargetNet;
        var high = Math.Max((long)Math.Ceiling(request.TargetNet * 1.65m) + 10_000_000L, request.TargetNet + 32_000_000L);

        while (Eval(high).Net2026 < request.TargetNet)
        {
            iterations++;
            low = high;
            high = (long)Math.Ceiling(high * 1.6m);
        }

        while (high - low > 1)
        {
            iterations++;
            var mid = low + ((high - low) / 2);
            if (Eval(mid).Net2026 < request.TargetNet)
            {
                low = mid;
            }
            else
            {
                high = mid;
            }
        }

        var lowRes = Eval(low);
        var highRes = Eval(high);
        var lowErr = Math.Abs(lowRes.Net2026 - request.TargetNet);
        var highErr = Math.Abs(highRes.Net2026 - request.TargetNet);
        var chosen = lowErr <= highErr ? lowRes : highRes;
        var residual = Math.Min(lowErr, highErr);

        return (chosen, iterations, residual);
    }

    public PayrollCalculationResult SolveNetToGross(NetToGrossRequest request) =>
        SolveNetToGrossDetailed(request).Result;

    public BatchPayrollSummary RunBatchPayroll(BatchPayrollRequest request)
    {
        if (request.Employees is null || request.Employees.Count == 0)
            throw new ArgumentException("Batch payroll request must contain at least one employee.", nameof(request));

        var payPeriod = string.IsNullOrWhiteSpace(request.PayPeriod) ? "2026-11" : request.PayPeriod.Trim();
        var rows = new List<BatchEmployeeResult>(request.Employees.Count);

        long totalGross = 0;
        long totalEmpIns = 0;
        long totalPit2026 = 0;
        long totalPit2025 = 0;
        long totalMonthlyTaxSaving = 0;
        long totalNet2026 = 0;
        long totalErBhxh = 0;
        long totalErBhyt = 0;
        long totalErBhtn = 0;
        long totalErUnion = 0;
        long totalErContrib = 0;
        long totalErCost = 0;

        foreach (var emp in request.Employees)
        {
            var payroll = CalculateGrossToNet(new PayrollCalculationRequest(
                emp.GrossSalary,
                emp.Dependents,
                emp.Region,
                emp.InsuranceMode,
                emp.CustomInsuranceBase,
                emp.NonTaxableAllowance));

            rows.Add(new BatchEmployeeResult(
                emp.EmployeeCode.Trim(),
                emp.FullName.Trim(),
                string.IsNullOrWhiteSpace(emp.Department) ? "General" : emp.Department.Trim(),
                payroll));

            totalGross += payroll.GrossSalary;
            totalEmpIns += payroll.EmployeeInsurance.Total;
            totalPit2026 += payroll.Pit2026;
            totalPit2025 += payroll.Pit2025;
            totalMonthlyTaxSaving += payroll.MonthlyTaxSaving;
            totalNet2026 += payroll.Net2026;
            totalErBhxh += payroll.Employer.Bhxh;
            totalErBhyt += payroll.Employer.Bhyt;
            totalErBhtn += payroll.Employer.Bhtn;
            totalErUnion += payroll.Employer.UnionFee;
            totalErContrib += payroll.Employer.TotalContributions;
            totalErCost += payroll.Employer.TotalEmployerCost;
        }

        var deptSummaries = rows
            .GroupBy(r => r.Department, StringComparer.OrdinalIgnoreCase)
            .OrderBy(g => g.Key, StringComparer.OrdinalIgnoreCase)
            .Select(g => new DepartmentLiabilitySummary(
                Department: g.First().Department,
                Headcount: g.Count(),
                TotalGross: g.Sum(x => x.Payroll.GrossSalary),
                TotalNet2026: g.Sum(x => x.Payroll.Net2026),
                TotalPit2026: g.Sum(x => x.Payroll.Pit2026),
                TotalEmployerContributions: g.Sum(x => x.Payroll.Employer.TotalContributions),
                TotalEmployerCost: g.Sum(x => x.Payroll.Employer.TotalEmployerCost)))
            .ToList();

        return new BatchPayrollSummary(
            PayPeriod: payPeriod,
            Headcount: rows.Count,
            TotalGross: totalGross,
            TotalEmployeeInsurance: totalEmpIns,
            TotalPit2026: totalPit2026,
            TotalPit2025: totalPit2025,
            TotalMonthlyTaxSaving: totalMonthlyTaxSaving,
            TotalAnnualTaxSaving: totalMonthlyTaxSaving * 12L,
            TotalNet2026: totalNet2026,
            TotalEmployerBhxh: totalErBhxh,
            TotalEmployerBhyt: totalErBhyt,
            TotalEmployerBhtn: totalErBhtn,
            TotalEmployerUnionFee: totalErUnion,
            TotalEmployerContributions: totalErContrib,
            TotalEmployerCost: totalErCost,
            Departments: deptSummaries,
            Rows: rows);
    }
}
