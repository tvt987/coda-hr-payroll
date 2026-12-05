export type RegionCode = 'I' | 'II' | 'III' | 'IV';

export interface PitBracket {
  level: number;
  min: number;
  max: number | null;
  rate: number;
}

export interface PitBracketSlice {
  level: number;
  min: number;
  max: number | null;
  rate: number;
  taxableInBracket: number;
  taxAmount: number;
}

export interface InsuranceBreakdown {
  bhxhBase: number;
  bhytBase: number;
  bhtnBase: number;
  bhxh: number;
  bhyt: number;
  bhtn: number;
  total: number;
}

export interface EmployerCostBreakdown {
  bhxh: number;
  bhyt: number;
  bhtn: number;
  unionFee: number;
  totalContributions: number;
  totalEmployerCost: number;
}

export interface PayrollInput {
  grossSalary: number;
  dependents: number;
  region: RegionCode;
  insuranceMode?: 'full' | 'custom';
  customInsuranceBase?: number;
  nonTaxableAllowance?: number;
}

export interface PayrollResult {
  grossSalary: number;
  nonTaxableAllowance: number;
  dependents: number;
  region: RegionCode;
  regionalMinWage: number;
  bhtnCeiling: number;
  bhxhBhytCeiling: number;
  employeeInsurance: InsuranceBreakdown;
  incomeBeforeTax: number;

  // 2026 Law No. 109/2025/QH15
  selfDeduction2026: number;
  dependentDeduction2026: number;
  totalDeduction2026: number;
  taxableIncome2026: number;
  pit2026: number;
  pit2026Breakdown: PitBracketSlice[];
  net2026: number;
  effectiveTaxRate2026: number;

  // Legacy 2025 Law Comparison (7 brackets, 11M / 4.4M)
  selfDeduction2025: number;
  dependentDeduction2025: number;
  totalDeduction2025: number;
  taxableIncome2025: number;
  pit2025: number;
  pit2025Breakdown: PitBracketSlice[];
  net2025: number;
  effectiveTaxRate2025: number;

  // Delta (Savings under 2026 Law)
  monthlyTaxSaving: number;
  annualTaxSaving: number;
  savingPercentVs2025: number;

  // Employer total cost
  employer: EmployerCostBreakdown;
}

export type DepartmentName = 'Engineering' | 'Sales' | 'Operations' | 'Product';
export type BankCode = 'MB' | 'VCB' | 'TCB' | 'ACB';
export type BankBatchFormat = 'mbbank' | 'vcb';

export interface EmployeePayrollRecord {
  id: string;
  code: string;
  fullName: string;
  title: string;
  department: DepartmentName;
  region: RegionCode;
  grossSalary: number;
  dependents: number;
  insuranceMode: 'full' | 'custom';
  customInsuranceBase?: number;
  bankLast4: string;
  bankCode?: BankCode;
  bankAccount?: string;
}

export interface DepartmentAnalyticsItem {
  department: DepartmentName;
  headcount: number;
  headcountSharePct: number;
  totalGross: number;
  totalNet: number;
  totalEmployeeInsurance: number;
  totalPit2026: number;
  totalMonthlyTaxSaving: number;
  totalEmployerContributions: number;
  totalEmployerCost: number;
  avgGross: number;
  costSharePct: number;
}

export interface BatchPayrollRow {
  employee: EmployeePayrollRecord;
  payroll: PayrollResult;
}

export interface BatchPayrollSummary {
  rows: BatchPayrollRow[];
  headcount: number;
  totalGross: number;
  totalEmployeeInsurance: number;
  totalPit2026: number;
  totalPit2025: number;
  totalMonthlyTaxSaving: number;
  totalAnnualTaxSaving: number;
  totalNet: number;
  totalEmployerCost: number;
}

// ============================================================================
// STATUTORY CONSTANTS — VIETNAM 2026 (Law No. 109/2025/QH15 & Decree 293/2025)
// ============================================================================

export const LAW_2026_SELF_DEDUCTION = 15_500_000;
export const LAW_2026_DEPENDENT_DEDUCTION = 6_200_000;

export const LEGACY_2025_SELF_DEDUCTION = 11_000_000;
export const LEGACY_2025_DEPENDENT_DEDUCTION = 4_400_000;

export const BHXH_BHYT_CEILING_2026 = 50_600_000;

export const REGIONAL_MIN_WAGE_2026: Record<RegionCode, number> = {
  I: 5_310_000,
  II: 4_730_000,
  III: 4_140_000,
  IV: 3_700_000,
};

export const EMPLOYEE_INSURANCE_RATES = {
  bhxh: 0.08,
  bhyt: 0.015,
  bhtn: 0.01,
} as const;

export const EMPLOYER_INSURANCE_RATES = {
  bhxh: 0.175,
  bhyt: 0.03,
  bhtn: 0.01,
  unionFee: 0.02,
} as const;

export const PIT_BRACKETS_2026: readonly PitBracket[] = [
  { level: 1, min: 0, max: 10_000_000, rate: 0.05 },
  { level: 2, min: 10_000_000, max: 30_000_000, rate: 0.10 },
  { level: 3, min: 30_000_000, max: 60_000_000, rate: 0.20 },
  { level: 4, min: 60_000_000, max: 100_000_000, rate: 0.30 },
  { level: 5, min: 100_000_000, max: null, rate: 0.35 },
] as const;

export const PIT_BRACKETS_2025: readonly PitBracket[] = [
  { level: 1, min: 0, max: 5_000_000, rate: 0.05 },
  { level: 2, min: 5_000_000, max: 10_000_000, rate: 0.10 },
  { level: 3, min: 10_000_000, max: 18_000_000, rate: 0.15 },
  { level: 4, min: 18_000_000, max: 32_000_000, rate: 0.20 },
  { level: 5, min: 32_000_000, max: 52_000_000, rate: 0.25 },
  { level: 6, min: 52_000_000, max: 80_000_000, rate: 0.30 },
  { level: 7, min: 80_000_000, max: null, rate: 0.35 },
] as const;

export function getBhtnCeiling(region: RegionCode): number {
  return REGIONAL_MIN_WAGE_2026[region] * 20;
}

export function calculateProgressivePit(
  taxableIncome: number,
  brackets: readonly PitBracket[]
): { totalTax: number; breakdown: PitBracketSlice[] } {
  const safeTaxable = Math.max(0, taxableIncome);
  let totalTax = 0;

  const breakdown: PitBracketSlice[] = brackets.map((bracket) => {
    if (safeTaxable <= bracket.min) {
      return {
        ...bracket,
        taxableInBracket: 0,
        taxAmount: 0,
      };
    }
    const upper = bracket.max === null ? safeTaxable : Math.min(safeTaxable, bracket.max);
    const taxableInBracket = Math.max(0, upper - bracket.min);
    const taxAmount = Math.round(taxableInBracket * bracket.rate);
    totalTax += taxAmount;
    return {
      ...bracket,
      taxableInBracket,
      taxAmount,
    };
  });

  return { totalTax, breakdown };
}

export function calculateGrossToNet(input: PayrollInput): PayrollResult {
  const grossSalary = Math.max(0, Math.round(input.grossSalary));
  const dependents = Math.max(0, Math.floor(input.dependents));
  const region = input.region;
  const nonTaxableAllowance = Math.max(0, Math.round(input.nonTaxableAllowance ?? 0));

  const regionalMinWage = REGIONAL_MIN_WAGE_2026[region];
  const bhtnCeiling = getBhtnCeiling(region);

  const declaredBase =
    input.insuranceMode === 'custom' && input.customInsuranceBase !== undefined
      ? Math.max(0, Math.round(input.customInsuranceBase))
      : grossSalary;

  const bhxhBase = Math.min(declaredBase, BHXH_BHYT_CEILING_2026);
  const bhytBase = Math.min(declaredBase, BHXH_BHYT_CEILING_2026);
  const bhtnBase = Math.min(declaredBase, bhtnCeiling);

  const empBhxh = Math.round(bhxhBase * EMPLOYEE_INSURANCE_RATES.bhxh);
  const empBhyt = Math.round(bhytBase * EMPLOYEE_INSURANCE_RATES.bhyt);
  const empBhtn = Math.round(bhtnBase * EMPLOYEE_INSURANCE_RATES.bhtn);
  const empTotalIns = empBhxh + empBhyt + empBhtn;

  const employeeInsurance: InsuranceBreakdown = {
    bhxhBase,
    bhytBase,
    bhtnBase,
    bhxh: empBhxh,
    bhyt: empBhyt,
    bhtn: empBhtn,
    total: empTotalIns,
  };

  const incomeBeforeTax = Math.max(0, grossSalary - empTotalIns);
  const assessableIncome = Math.max(0, incomeBeforeTax - nonTaxableAllowance);

  // 2026 Law No. 109/2025/QH15
  const selfDeduction2026 = LAW_2026_SELF_DEDUCTION;
  const dependentDeduction2026 = dependents * LAW_2026_DEPENDENT_DEDUCTION;
  const totalDeduction2026 = selfDeduction2026 + dependentDeduction2026;
  const taxableIncome2026 = Math.max(0, assessableIncome - totalDeduction2026);
  const pit2026Calc = calculateProgressivePit(taxableIncome2026, PIT_BRACKETS_2026);
  const pit2026 = pit2026Calc.totalTax;
  const net2026 = grossSalary - empTotalIns - pit2026;

  // Legacy 2025 Law comparison (same gross & insurance base for pure PIT law delta)
  const selfDeduction2025 = LEGACY_2025_SELF_DEDUCTION;
  const dependentDeduction2025 = dependents * LEGACY_2025_DEPENDENT_DEDUCTION;
  const totalDeduction2025 = selfDeduction2025 + dependentDeduction2025;
  const taxableIncome2025 = Math.max(0, assessableIncome - totalDeduction2025);
  const pit2025Calc = calculateProgressivePit(taxableIncome2025, PIT_BRACKETS_2025);
  const pit2025 = pit2025Calc.totalTax;
  const net2025 = grossSalary - empTotalIns - pit2025;

  const monthlyTaxSaving = Math.max(0, pit2025 - pit2026);
  const annualTaxSaving = monthlyTaxSaving * 12;
  const savingPercentVs2025 = pit2025 > 0 ? (monthlyTaxSaving / pit2025) * 100 : 0;

  // Employer Mandatory Contributions (17.5% BHXH + 3% BHYT + 1% BHTN + 2% Trade Union)
  const erBhxh = Math.round(bhxhBase * EMPLOYER_INSURANCE_RATES.bhxh);
  const erBhyt = Math.round(bhytBase * EMPLOYER_INSURANCE_RATES.bhyt);
  const erBhtn = Math.round(bhtnBase * EMPLOYER_INSURANCE_RATES.bhtn);
  const erUnion = Math.round(bhxhBase * EMPLOYER_INSURANCE_RATES.unionFee);
  const totalErContributions = erBhxh + erBhyt + erBhtn + erUnion;

  const employer: EmployerCostBreakdown = {
    bhxh: erBhxh,
    bhyt: erBhyt,
    bhtn: erBhtn,
    unionFee: erUnion,
    totalContributions: totalErContributions,
    totalEmployerCost: grossSalary + totalErContributions,
  };

  return {
    grossSalary,
    nonTaxableAllowance,
    dependents,
    region,
    regionalMinWage,
    bhtnCeiling,
    bhxhBhytCeiling: BHXH_BHYT_CEILING_2026,
    employeeInsurance,
    incomeBeforeTax,
    selfDeduction2026,
    dependentDeduction2026,
    totalDeduction2026,
    taxableIncome2026,
    pit2026,
    pit2026Breakdown: pit2026Calc.breakdown,
    net2026,
    effectiveTaxRate2026: grossSalary > 0 ? (pit2026 / grossSalary) * 100 : 0,
    selfDeduction2025,
    dependentDeduction2025,
    totalDeduction2025,
    taxableIncome2025,
    pit2025,
    pit2025Breakdown: pit2025Calc.breakdown,
    net2025,
    effectiveTaxRate2025: grossSalary > 0 ? (pit2025 / grossSalary) * 100 : 0,
    monthlyTaxSaving,
    annualTaxSaving,
    savingPercentVs2025,
    employer,
  };
}

export interface NetToGrossSolverDiagnostic {
  result: PayrollResult;
  iterations: number;
  residualVnd: number;
}

/**
 * Binary-search inverse solver with iteration & residual telemetry:
 * converges in <= 32 iterations to <= 1 VND residual across any salary & dependent configuration.
 */
export function solveNetToGrossDetailed(
  targetNet: number,
  options: Omit<PayrollInput, 'grossSalary'>
): NetToGrossSolverDiagnostic {
  const safeTarget = Math.max(0, Math.round(targetNet));
  if (safeTarget === 0) {
    const zeroRes = calculateGrossToNet({ ...options, grossSalary: 0 });
    return { result: zeroRes, iterations: 0, residualVnd: 0 };
  }

  let iterations = 0;
  let low = safeTarget;
  let high = Math.max(Math.ceil(safeTarget * 1.65) + 10_000_000, safeTarget + 32_000_000);

  while (calculateGrossToNet({ ...options, grossSalary: high }).net2026 < safeTarget) {
    iterations += 1;
    low = high;
    high = Math.ceil(high * 1.6);
  }

  while (high - low > 1) {
    iterations += 1;
    const mid = Math.floor((low + high) / 2);
    const res = calculateGrossToNet({ ...options, grossSalary: mid });
    if (res.net2026 < safeTarget) {
      low = mid;
    } else {
      high = mid;
    }
  }

  const lowRes = calculateGrossToNet({ ...options, grossSalary: low });
  const highRes = calculateGrossToNet({ ...options, grossSalary: high });

  const lowErr = Math.abs(lowRes.net2026 - safeTarget);
  const highErr = Math.abs(highRes.net2026 - safeTarget);
  const chosen = lowErr <= highErr ? lowRes : highRes;
  const residualVnd = Math.min(lowErr, highErr);

  return {
    result: chosen,
    iterations,
    residualVnd,
  };
}

/**
 * Binary-search inverse solver: finds the exact Gross VND whose 2026 Net equals targetNet
 * to within <= 1 VND accuracy across any salary & dependent configuration.
 */
export function solveNetToGross(
  targetNet: number,
  options: Omit<PayrollInput, 'grossSalary'>
): PayrollResult {
  return solveNetToGrossDetailed(targetNet, options).result;
}

export const DEPARTMENT_LIST: readonly DepartmentName[] = [
  'Engineering',
  'Sales',
  'Operations',
  'Product',
] as const;

export const BANK_NAPAS_BINS: Record<BankCode, { bin: string; fullName: string }> = {
  MB: { bin: '970422', fullName: 'MBBank (Military Commercial Joint Stock Bank)' },
  VCB: { bin: '970436', fullName: 'Vietcombank (Joint Stock Commercial Bank for Foreign Trade)' },
  TCB: { bin: '970407', fullName: 'Techcombank (Vietnam Technological & Commercial JSB)' },
  ACB: { bin: '970416', fullName: 'ACB (Asia Commercial Joint Stock Bank)' },
};

export const EMPLOYEES_STORAGE_KEY = 'codahr_payroll_employees_v2';

export const DEFAULT_PAYROLL_EMPLOYEES: EmployeePayrollRecord[] = [
  {
    id: 'emp-01',
    code: 'CHR-0101',
    fullName: 'Nguyễn Minh Quân',
    title: 'Principal .NET Architect',
    department: 'Engineering',
    region: 'I',
    grossSalary: 88_000_000,
    dependents: 2,
    insuranceMode: 'full',
    bankLast4: '4012',
    bankCode: 'MB',
    bankAccount: '0325454012',
  },
  {
    id: 'emp-02',
    code: 'CHR-0104',
    fullName: 'Trần Ngọc Khánh Linh',
    title: 'Staff Frontend Lead',
    department: 'Engineering',
    region: 'I',
    grossSalary: 62_000_000,
    dependents: 1,
    insuranceMode: 'full',
    bankLast4: '8821',
    bankCode: 'VCB',
    bankAccount: '0071001288821',
  },
  {
    id: 'emp-03',
    code: 'CHR-0109',
    fullName: 'Lê Hoàng Đức',
    title: 'Retail ERP Operations Director',
    department: 'Operations',
    region: 'I',
    grossSalary: 74_000_000,
    dependents: 2,
    insuranceMode: 'full',
    bankLast4: '1934',
    bankCode: 'MB',
    bankAccount: '0325451934',
  },
  {
    id: 'emp-04',
    code: 'CHR-0115',
    fullName: 'Phạm Thảo Vy',
    title: 'Senior Product Designer',
    department: 'Product',
    region: 'I',
    grossSalary: 42_000_000,
    dependents: 0,
    insuranceMode: 'full',
    bankLast4: '5507',
    bankCode: 'VCB',
    bankAccount: '0071001295507',
  },
  {
    id: 'emp-05',
    code: 'CHR-0122',
    fullName: 'Võ Quốc Bảo',
    title: 'Lead HRIS Product Manager',
    department: 'Product',
    region: 'II',
    grossSalary: 54_000_000,
    dependents: 1,
    insuranceMode: 'full',
    bankLast4: '7190',
    bankCode: 'MB',
    bankAccount: '0325457190',
  },
  {
    id: 'emp-06',
    code: 'CHR-0128',
    fullName: 'Đặng Phương Anh',
    title: 'Enterprise Sales Director',
    department: 'Sales',
    region: 'I',
    grossSalary: 52_000_000,
    dependents: 1,
    insuranceMode: 'full',
    bankLast4: '3318',
    bankCode: 'VCB',
    bankAccount: '0071001273318',
  },
  {
    id: 'emp-07',
    code: 'CHR-0134',
    fullName: 'Bùi Tấn Phát',
    title: 'Regional Operations Manager',
    department: 'Operations',
    region: 'II',
    grossSalary: 32_500_000,
    dependents: 2,
    insuranceMode: 'full',
    bankLast4: '6429',
    bankCode: 'MB',
    bankAccount: '0325456429',
  },
  {
    id: 'emp-08',
    code: 'CHR-0141',
    fullName: 'Huỳnh Gia Hân',
    title: 'B2B Account Executive',
    department: 'Sales',
    region: 'III',
    grossSalary: 28_000_000,
    dependents: 0,
    insuranceMode: 'full',
    bankLast4: '9045',
    bankCode: 'VCB',
    bankAccount: '0071001269045',
  },
];

function isValidDepartment(value: unknown): value is DepartmentName {
  return (
    value === 'Engineering' ||
    value === 'Sales' ||
    value === 'Operations' ||
    value === 'Product'
  );
}

function isValidRegion(value: unknown): value is RegionCode {
  return value === 'I' || value === 'II' || value === 'III' || value === 'IV';
}

export function loadEmployeesFromStorage(): EmployeePayrollRecord[] {
  if (typeof window === 'undefined') return DEFAULT_PAYROLL_EMPLOYEES;
  try {
    const raw = window.localStorage.getItem(EMPLOYEES_STORAGE_KEY);
    if (!raw) return DEFAULT_PAYROLL_EMPLOYEES;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_PAYROLL_EMPLOYEES;
    const sanitized = parsed
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item, idx): EmployeePayrollRecord => {
        const gross = Number(item.grossSalary);
        const deps = Number(item.dependents);
        const bankLast4 = String(item.bankLast4 ?? '0000').replace(/\D/g, '').slice(0, 4) || '0000';
        const bankCode: BankCode =
          item.bankCode === 'MB' ||
          item.bankCode === 'VCB' ||
          item.bankCode === 'TCB' ||
          item.bankCode === 'ACB'
            ? item.bankCode
            : 'MB';
        return {
          id: typeof item.id === 'string' && item.id.trim() ? item.id : `emp-restored-${idx}`,
          code: typeof item.code === 'string' && item.code.trim() ? item.code : `CHR-0${200 + idx}`,
          fullName: typeof item.fullName === 'string' && item.fullName.trim() ? item.fullName : 'Employee',
          title: typeof item.title === 'string' && item.title.trim() ? item.title : 'Staff',
          department: isValidDepartment(item.department) ? item.department : 'Engineering',
          region: isValidRegion(item.region) ? item.region : 'I',
          grossSalary: Number.isFinite(gross) && gross >= 0 ? Math.round(gross) : 30_000_000,
          dependents: Number.isFinite(deps) && deps >= 0 ? Math.min(10, Math.floor(deps)) : 0,
          insuranceMode: item.insuranceMode === 'custom' ? 'custom' : 'full',
          customInsuranceBase:
            typeof item.customInsuranceBase === 'number' && Number.isFinite(item.customInsuranceBase)
              ? Math.max(0, Math.round(item.customInsuranceBase))
              : undefined,
          bankLast4,
          bankCode,
          bankAccount:
            typeof item.bankAccount === 'string' && item.bankAccount.trim()
              ? item.bankAccount
              : `032545${bankLast4}`,
        };
      });
    return sanitized.length > 0 ? sanitized : DEFAULT_PAYROLL_EMPLOYEES;
  } catch {
    return DEFAULT_PAYROLL_EMPLOYEES;
  }
}

export function saveEmployeesToStorage(employees: EmployeePayrollRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(EMPLOYEES_STORAGE_KEY, JSON.stringify(employees));
  } catch {
    // Ignore storage quota errors in restricted browsing contexts
  }
}

export function computeDepartmentAnalytics(
  employees: EmployeePayrollRecord[]
): DepartmentAnalyticsItem[] {
  const batch = computeBatchPayroll(employees);
  const totalHeadcount = Math.max(1, batch.headcount);
  const totalEmployerCostAll = Math.max(1, batch.totalEmployerCost);

  const map = new Map<DepartmentName, DepartmentAnalyticsItem>();
  for (const dept of DEPARTMENT_LIST) {
    map.set(dept, {
      department: dept,
      headcount: 0,
      headcountSharePct: 0,
      totalGross: 0,
      totalNet: 0,
      totalEmployeeInsurance: 0,
      totalPit2026: 0,
      totalMonthlyTaxSaving: 0,
      totalEmployerContributions: 0,
      totalEmployerCost: 0,
      avgGross: 0,
      costSharePct: 0,
    });
  }

  for (const { employee, payroll } of batch.rows) {
    const entry = map.get(employee.department);
    if (!entry) continue;
    entry.headcount += 1;
    entry.totalGross += payroll.grossSalary;
    entry.totalNet += payroll.net2026;
    entry.totalEmployeeInsurance += payroll.employeeInsurance.total;
    entry.totalPit2026 += payroll.pit2026;
    entry.totalMonthlyTaxSaving += payroll.monthlyTaxSaving;
    entry.totalEmployerContributions += payroll.employer.totalContributions;
    entry.totalEmployerCost += payroll.employer.totalEmployerCost;
  }

  return DEPARTMENT_LIST.map((dept) => {
    const item = map.get(dept)!;
    return {
      ...item,
      headcountSharePct: batch.headcount > 0 ? (item.headcount / totalHeadcount) * 100 : 0,
      avgGross: item.headcount > 0 ? Math.round(item.totalGross / item.headcount) : 0,
      costSharePct:
        batch.totalEmployerCost > 0
          ? (item.totalEmployerCost / totalEmployerCostAll) * 100
          : 0,
    };
  });
}

export function computeBatchPayroll(employees: EmployeePayrollRecord[]): BatchPayrollSummary {
  const rows: BatchPayrollRow[] = employees.map((employee) => ({
    employee,
    payroll: calculateGrossToNet({
      grossSalary: employee.grossSalary,
      dependents: employee.dependents,
      region: employee.region,
      insuranceMode: employee.insuranceMode,
      customInsuranceBase: employee.customInsuranceBase,
    }),
  }));

  return rows.reduce<BatchPayrollSummary>(
    (acc, row) => {
      acc.totalGross += row.payroll.grossSalary;
      acc.totalEmployeeInsurance += row.payroll.employeeInsurance.total;
      acc.totalPit2026 += row.payroll.pit2026;
      acc.totalPit2025 += row.payroll.pit2025;
      acc.totalMonthlyTaxSaving += row.payroll.monthlyTaxSaving;
      acc.totalAnnualTaxSaving += row.payroll.annualTaxSaving;
      acc.totalNet += row.payroll.net2026;
      acc.totalEmployerCost += row.payroll.employer.totalEmployerCost;
      return acc;
    },
    {
      rows,
      headcount: rows.length,
      totalGross: 0,
      totalEmployeeInsurance: 0,
      totalPit2026: 0,
      totalPit2025: 0,
      totalMonthlyTaxSaving: 0,
      totalAnnualTaxSaving: 0,
      totalNet: 0,
      totalEmployerCost: 0,
    }
  );
}

/**
 * Sanitizes CSV cell values against RFC 4180 delimiter issues and Excel formula injection.
 */
function escapeCsvCell(value: string | number): string {
  let str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportPayrollToCsvBom(
  employees: EmployeePayrollRecord[],
  lang: 'vi' | 'en' = 'vi'
): string {
  const summary = computeBatchPayroll(employees);

  const headers =
    lang === 'vi'
      ? [
          'Mã NV',
          'Họ và tên',
          'Chức danh',
          'Phòng ban',
          'Vùng',
          'Người phụ thuộc',
          'Lương Gross (VND)',
          'BHXH NV (8%)',
          'BHYT NV (1.5%)',
          'BHTN NV (1%)',
          'Tổng BH NV',
          'Thuế TNCN 2026 (Luật 109/2025)',
          'Thuế TNCN 2025 (Cũ)',
          'Tiết kiệm thuế / tháng',
          'Thực lĩnh Net 2026 (VND)',
          'Tổng chi phí DN (VND)',
        ]
      : [
          'Emp Code',
          'Full Name',
          'Title',
          'Department',
          'Region',
          'Dependents',
          'Gross Salary (VND)',
          'Emp BHXH (8%)',
          'Emp BHYT (1.5%)',
          'Emp BHTN (1%)',
          'Total Emp Insurance',
          'PIT 2026 (Law 109/2025)',
          'Legacy PIT 2025',
          'Monthly Tax Saved',
          'Net Take-Home 2026 (VND)',
          'Employer Total Cost (VND)',
        ];

  const lines: string[] = [headers.map(escapeCsvCell).join(',')];

  for (const { employee, payroll } of summary.rows) {
    lines.push(
      [
        employee.code,
        employee.fullName,
        employee.title,
        employee.department,
        `Region ${employee.region}`,
        employee.dependents,
        payroll.grossSalary,
        payroll.employeeInsurance.bhxh,
        payroll.employeeInsurance.bhyt,
        payroll.employeeInsurance.bhtn,
        payroll.employeeInsurance.total,
        payroll.pit2026,
        payroll.pit2025,
        payroll.monthlyTaxSaving,
        payroll.net2026,
        payroll.employer.totalEmployerCost,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  lines.push(
    [
      'TOTAL',
      lang === 'vi' ? `Tổng cộng (${summary.headcount} nhân sự)` : `Total (${summary.headcount} employees)`,
      '',
      '',
      '',
      '',
      summary.totalGross,
      '',
      '',
      '',
      summary.totalEmployeeInsurance,
      summary.totalPit2026,
      summary.totalPit2025,
      summary.totalMonthlyTaxSaving,
      summary.totalNet,
      summary.totalEmployerCost,
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  // Prefix UTF-8 BOM (0xEF 0xBB 0xBF) so Microsoft Excel renders Vietnamese diacritics cleanly
  return `\uFEFF${lines.join('\r\n')}`;
}

function stripVietnameseDiacritics(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

/**
 * Exports MBBank Biz or Vietcombank VCB DigiBiz bulk salary transfer CSV with UTF-8 BOM
 * and strict Excel CSV formula-injection protection (RFC 4180 + leading formula neutralization).
 */
export function exportBankBatchCsvBom(
  employees: EmployeePayrollRecord[],
  bankFormat: BankBatchFormat = 'mbbank',
  payPeriod = 'T11/2026'
): string {
  const summary = computeBatchPayroll(employees);
  const safePeriod = stripVietnameseDiacritics(payPeriod).replace(/[^A-Za-z0-9/ -]/g, '').trim() || 'T11/2026';

  if (bankFormat === 'mbbank') {
    const headers = [
      'STT',
      'Số tài khoản hưởng thụ',
      'Tên người hưởng thụ',
      'Ngân hàng hưởng thụ',
      'Mã BIN NAPAS',
      'Số tiền chuyển (VNĐ)',
      'Loại tiền',
      'Nội dung chuyển lương',
      'Mã NV',
      'Phòng ban',
    ];
    const lines: string[] = [headers.map(escapeCsvCell).join(',')];

    summary.rows.forEach(({ employee, payroll }, index) => {
      const bankCode: BankCode = employee.bankCode ?? 'MB';
      const bankMeta = BANK_NAPAS_BINS[bankCode];
      const accountNo = employee.bankAccount?.trim() || `032545${employee.bankLast4}`;
      const memo = `THANH TOAN LUONG ${safePeriod} ${stripVietnameseDiacritics(employee.code)}`;
      lines.push(
        [
          index + 1,
          accountNo,
          employee.fullName,
          bankMeta.fullName,
          bankMeta.bin,
          payroll.net2026,
          'VND',
          memo,
          employee.code,
          employee.department,
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    });

    lines.push(
      [
        'TOTAL',
        '',
        `Tong cong ${summary.headcount} giao dich MBBank Biz`,
        '',
        '970422',
        summary.totalNet,
        'VND',
        `BATCH PAYROLL ${safePeriod}`,
        '',
        '',
      ]
        .map(escapeCsvCell)
        .join(',')
    );

    return `\uFEFF${lines.join('\r\n')}`;
  }

  // Vietcombank VCB DigiBiz Bulk Salary Disbursement Format
  const headers = [
    'STT',
    'So tai khoan nhan',
    'Ten nguoi thu huong',
    'Ngan hang thu huong',
    'Ma BIN',
    'So tien (VND)',
    'Dien giai chuyen khoan',
    'Ma nhan vien',
    'Phong ban',
  ];
  const lines: string[] = [headers.map(escapeCsvCell).join(',')];

  summary.rows.forEach(({ employee, payroll }, index) => {
    const bankCode: BankCode = employee.bankCode ?? 'VCB';
    const bankMeta = BANK_NAPAS_BINS[bankCode];
    const accountNo = employee.bankAccount?.trim() || `00710012${employee.bankLast4}`;
    const beneficiaryAscii = stripVietnameseDiacritics(employee.fullName).toUpperCase();
    const memo = `VCB PAYROLL ${safePeriod} ${stripVietnameseDiacritics(employee.code)}`;
    lines.push(
      [
        index + 1,
        accountNo,
        beneficiaryAscii,
        bankMeta.fullName,
        bankMeta.bin,
        payroll.net2026,
        memo,
        employee.code,
        employee.department,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  });

  lines.push(
    [
      'TOTAL',
      '',
      `TOTAL ${summary.headcount} TRANSFERS VCB DIGIBIZ`,
      '',
      '970436',
      summary.totalNet,
      `VCB BATCH ${safePeriod}`,
      '',
      '',
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return `\uFEFF${lines.join('\r\n')}`;
}

// ============================================================================
// VIETNAM LABOR CODE 2019 — OVERTIME & NIGHT SHIFT DIFFERENTIAL CALCULATOR
// ============================================================================

export type OvertimeType = 'weekday' | 'weekend' | 'holiday';

export interface OvertimeCalculation {
  hourlyBaseRate: number;
  multiplier: number;
  totalOtPay: number;
  taxableBasePart: number;
  taxExemptDifferentialPart: number;
}

export interface MonthlyOtScheduleInput {
  monthlyGross: number;
  dependents?: number;
  region?: RegionCode;
  standardWorkingDays?: number;
  weekdayOtHours: number; // 150%
  weekendOtHours: number; // 200%
  holidayOtHours: number; // 300%
  nightShiftRegularHours: number; // +30% night shift differential (total 130%, 30% exempt)
  weekdayNightOtHours?: number; // 200% or 210% under Art. 98 (150% + 30% + 20%*150% = 210%)
  weekendNightOtHours?: number; // 200% + 30% + 20%*200% = 270%
  holidayNightOtHours?: number; // 300% + 30% + 20%*300% = 390%
}

export interface MonthlyOtBucketResult {
  key: 'weekday' | 'weekend' | 'holiday' | 'night_regular' | 'night_ot';
  hours: number;
  multiplier: number;
  totalPay: number;
  taxableBasePart: number;
  taxExemptPremiumPart: number;
}

export interface MonthlyOtScheduleResult {
  hourlyBaseRate: number;
  standardWorkingDays: number;
  totalHours: number;
  totalPay: number;
  totalTaxableBase: number;
  totalTaxExemptPremium: number;
  exemptSharePct: number;
  pitSavedFromExemption2026: number;
  buckets: MonthlyOtBucketResult[];
}

export const OT_MULTIPLIERS: Record<OvertimeType, number> = {
  weekday: 1.5,
  weekend: 2.0,
  holiday: 3.0,
};

export function calculateOvertimePay(
  monthlyGross: number,
  hours: number,
  type: OvertimeType,
  isNightShift: boolean,
  standardWorkingDays = 22
): OvertimeCalculation {
  const safeGross = Math.max(0, monthlyGross);
  const safeHours = Math.max(0, hours);
  const safeDays = Math.max(1, standardWorkingDays);
  const hourlyBaseRate = safeGross / (safeDays * 8);
  const baseMultiplier = OT_MULTIPLIERS[type];
  // Labor Code Art. 98: Night OT adds 30% night shift premium + 20% of day/weekend/holiday rate
  const nightBonus = isNightShift ? 0.3 + 0.2 * baseMultiplier : 0;
  const multiplier = Number((baseMultiplier + nightBonus).toFixed(2));
  const totalOtPay = Math.round(hourlyBaseRate * safeHours * multiplier);
  const taxableBasePart = Math.round(hourlyBaseRate * safeHours);
  const taxExemptDifferentialPart = Math.max(0, totalOtPay - taxableBasePart);

  return {
    hourlyBaseRate: Math.round(hourlyBaseRate),
    multiplier,
    totalOtPay,
    taxableBasePart,
    taxExemptDifferentialPart,
  };
}

/**
 * Multi-bucket Vietnam Labor Code Art. 98 Overtime & Night Shift Tax-Exemption engine.
 * Strictly separates 100% taxable base pay from PIT-exempt overtime/night shift premiums
 * and calculates exact 2026 PIT savings under Law No. 109/2025/QH15.
 */
export function calculateMonthlyOtSchedule(
  input: MonthlyOtScheduleInput
): MonthlyOtScheduleResult {
  const safeGross = Math.max(0, Math.round(input.monthlyGross));
  const standardWorkingDays = Math.max(1, Math.min(31, Math.round(input.standardWorkingDays ?? 22)));
  const hourlyExact = safeGross / (standardWorkingDays * 8);

  const weekdayH = Math.max(0, input.weekdayOtHours);
  const weekendH = Math.max(0, input.weekendOtHours);
  const holidayH = Math.max(0, input.holidayOtHours);
  const nightRegH = Math.max(0, input.nightShiftRegularHours);
  const weekdayNightH = Math.max(0, input.weekdayNightOtHours ?? 0);
  const weekendNightH = Math.max(0, input.weekendNightOtHours ?? 0);
  const holidayNightH = Math.max(0, input.holidayNightOtHours ?? 0);

  const weekdayCalc = calculateOvertimePay(safeGross, weekdayH, 'weekday', false, standardWorkingDays);
  const weekendCalc = calculateOvertimePay(safeGross, weekendH, 'weekend', false, standardWorkingDays);
  const holidayCalc = calculateOvertimePay(safeGross, holidayH, 'holiday', false, standardWorkingDays);

  // Regular night shift (22:00 - 06:00): receives +30% differential above base wage;
  // under PIT rules, the +30% night differential is strictly tax-exempt while base 100% is already in regular salary
  // (when tracking extra night shift premium only, differential = 0.30 * hourly * hours; total night shift pay = 1.30x).
  const nightRegTotal = Math.round(hourlyExact * nightRegH * 1.3);
  const nightRegTaxable = Math.round(hourlyExact * nightRegH);
  const nightRegExempt = Math.max(0, nightRegTotal - nightRegTaxable);

  const wNightCalc = calculateOvertimePay(safeGross, weekdayNightH, 'weekday', true, standardWorkingDays);
  const weNightCalc = calculateOvertimePay(safeGross, weekendNightH, 'weekend', true, standardWorkingDays);
  const hNightCalc = calculateOvertimePay(safeGross, holidayNightH, 'holiday', true, standardWorkingDays);

  const nightOtHours = weekdayNightH + weekendNightH + holidayNightH;
  const nightOtTotal = wNightCalc.totalOtPay + weNightCalc.totalOtPay + hNightCalc.totalOtPay;
  const nightOtTaxable = wNightCalc.taxableBasePart + weNightCalc.taxableBasePart + hNightCalc.taxableBasePart;
  const nightOtExempt = Math.max(0, nightOtTotal - nightOtTaxable);

  const buckets: MonthlyOtBucketResult[] = [
    {
      key: 'weekday',
      hours: weekdayH,
      multiplier: 1.5,
      totalPay: weekdayCalc.totalOtPay,
      taxableBasePart: weekdayCalc.taxableBasePart,
      taxExemptPremiumPart: weekdayCalc.taxExemptDifferentialPart,
    },
    {
      key: 'weekend',
      hours: weekendH,
      multiplier: 2.0,
      totalPay: weekendCalc.totalOtPay,
      taxableBasePart: weekendCalc.taxableBasePart,
      taxExemptPremiumPart: weekendCalc.taxExemptDifferentialPart,
    },
    {
      key: 'holiday',
      hours: holidayH,
      multiplier: 3.0,
      totalPay: holidayCalc.totalOtPay,
      taxableBasePart: holidayCalc.taxableBasePart,
      taxExemptPremiumPart: holidayCalc.taxExemptDifferentialPart,
    },
    {
      key: 'night_regular',
      hours: nightRegH,
      multiplier: 1.3,
      totalPay: nightRegTotal,
      taxableBasePart: nightRegTaxable,
      taxExemptPremiumPart: nightRegExempt,
    },
    {
      key: 'night_ot',
      hours: nightOtHours,
      multiplier: nightOtHours > 0 ? Number((nightOtTotal / Math.max(1, hourlyExact * nightOtHours)).toFixed(2)) : 2.1,
      totalPay: nightOtTotal,
      taxableBasePart: nightOtTaxable,
      taxExemptPremiumPart: nightOtExempt,
    },
  ];

  const totalHours = buckets.reduce((sum, b) => sum + b.hours, 0);
  const totalPay = buckets.reduce((sum, b) => sum + b.totalPay, 0);
  const totalTaxableBase = buckets.reduce((sum, b) => sum + b.taxableBasePart, 0);
  const totalTaxExemptPremium = buckets.reduce((sum, b) => sum + b.taxExemptPremiumPart, 0);
  const exemptSharePct = totalPay > 0 ? (totalTaxExemptPremium / totalPay) * 100 : 0;

  // Compute exact 2026 PIT saved because totalTaxExemptPremium is excluded from taxable income
  const dependents = Math.max(0, Math.floor(input.dependents ?? 0));
  const region: RegionCode = input.region ?? 'I';
  const basePayroll = calculateGrossToNet({ grossSalary: safeGross, dependents, region });
  const taxableWithExemption = Math.max(
    0,
    basePayroll.incomeBeforeTax + totalTaxableBase - basePayroll.totalDeduction2026
  );
  const taxableWithoutExemption = Math.max(
    0,
    basePayroll.incomeBeforeTax + totalPay - basePayroll.totalDeduction2026
  );
  const pitWithExemption = calculateProgressivePit(taxableWithExemption, PIT_BRACKETS_2026).totalTax;
  const pitWithoutExemption = calculateProgressivePit(
    taxableWithoutExemption,
    PIT_BRACKETS_2026
  ).totalTax;
  const pitSavedFromExemption2026 = Math.max(0, pitWithoutExemption - pitWithExemption);

  return {
    hourlyBaseRate: Math.round(hourlyExact),
    standardWorkingDays,
    totalHours,
    totalPay,
    totalTaxableBase,
    totalTaxExemptPremium,
    exemptSharePct,
    pitSavedFromExemption2026,
    buckets,
  };
}
