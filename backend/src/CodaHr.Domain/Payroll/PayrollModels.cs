namespace CodaHr.Domain.Payroll;

public sealed record PayrollCalculationRequest(
    long GrossSalary,
    int Dependents = 0,
    RegionCode Region = RegionCode.I,
    InsuranceMode InsuranceMode = InsuranceMode.Full,
    long? CustomInsuranceBase = null,
    long NonTaxableAllowance = 0);

public sealed record NetToGrossRequest(
    long TargetNet,
    int Dependents = 0,
    RegionCode Region = RegionCode.I,
    InsuranceMode InsuranceMode = InsuranceMode.Full,
    long? CustomInsuranceBase = null,
    long NonTaxableAllowance = 0);

public sealed record PitBracketSlice(
    int Level,
    long Min,
    long? Max,
    decimal Rate,
    long TaxableInBracket,
    long TaxAmount);

public sealed record InsuranceBreakdown(
    long BhxhBase,
    long BhytBase,
    long BhtnBase,
    long Bhxh,
    long Bhyt,
    long Bhtn,
    long Total);

public sealed record EmployerCostBreakdown(
    long Bhxh,
    long Bhyt,
    long Bhtn,
    long UnionFee,
    long TotalContributions,
    long TotalEmployerCost);

public sealed record PayrollCalculationResult(
    long GrossSalary,
    long NonTaxableAllowance,
    int Dependents,
    RegionCode Region,
    long RegionalMinWage,
    long BhtnCeiling,
    long BhxhBhytCeiling,
    InsuranceBreakdown EmployeeInsurance,
    long IncomeBeforeTax,
    long SelfDeduction2026,
    long DependentDeduction2026,
    long TotalDeduction2026,
    long TaxableIncome2026,
    long Pit2026,
    IReadOnlyList<PitBracketSlice> Pit2026Breakdown,
    long Net2026,
    decimal EffectiveTaxRate2026,
    long SelfDeduction2025,
    long DependentDeduction2025,
    long TotalDeduction2025,
    long TaxableIncome2025,
    long Pit2025,
    IReadOnlyList<PitBracketSlice> Pit2025Breakdown,
    long Net2025,
    decimal EffectiveTaxRate2025,
    long MonthlyTaxSaving,
    long AnnualTaxSaving,
    decimal SavingPercentVs2025,
    EmployerCostBreakdown Employer);

public sealed record BatchEmployeeInput(
    string EmployeeCode,
    string FullName,
    string Department,
    long GrossSalary,
    int Dependents = 0,
    RegionCode Region = RegionCode.I,
    InsuranceMode InsuranceMode = InsuranceMode.Full,
    long? CustomInsuranceBase = null,
    long NonTaxableAllowance = 0);

public sealed record BatchPayrollRequest(
    string PayPeriod,
    IReadOnlyList<BatchEmployeeInput> Employees);

public sealed record BatchEmployeeResult(
    string EmployeeCode,
    string FullName,
    string Department,
    PayrollCalculationResult Payroll);

public sealed record DepartmentLiabilitySummary(
    string Department,
    int Headcount,
    long TotalGross,
    long TotalNet2026,
    long TotalPit2026,
    long TotalEmployerContributions,
    long TotalEmployerCost);

public sealed record BatchPayrollSummary(
    string PayPeriod,
    int Headcount,
    long TotalGross,
    long TotalEmployeeInsurance,
    long TotalPit2026,
    long TotalPit2025,
    long TotalMonthlyTaxSaving,
    long TotalAnnualTaxSaving,
    long TotalNet2026,
    long TotalEmployerBhxh,
    long TotalEmployerBhyt,
    long TotalEmployerBhtn,
    long TotalEmployerUnionFee,
    long TotalEmployerContributions,
    long TotalEmployerCost,
    IReadOnlyList<DepartmentLiabilitySummary> Departments,
    IReadOnlyList<BatchEmployeeResult> Rows);
