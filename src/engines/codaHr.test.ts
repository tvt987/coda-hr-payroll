import { afterEach, describe, expect, it } from 'vitest';
import {
  BHXH_BHYT_CEILING_2026,
  DEFAULT_PAYROLL_EMPLOYEES,
  DEPARTMENT_LIST,
  EMPLOYEES_STORAGE_KEY,
  LAW_2026_DEPENDENT_DEDUCTION,
  LAW_2026_SELF_DEDUCTION,
  LEGACY_2025_DEPENDENT_DEDUCTION,
  LEGACY_2025_SELF_DEDUCTION,
  PIT_BRACKETS_2025,
  PIT_BRACKETS_2026,
  REGIONAL_MIN_WAGE_2026,
  calculateGrossToNet,
  calculateMonthlyOtSchedule,
  calculateOvertimePay,
  calculateProgressivePit,
  computeBatchPayroll,
  computeDepartmentAnalytics,
  exportBankBatchCsvBom,
  exportPayrollToCsvBom,
  getBhtnCeiling,
  loadEmployeesFromStorage,
  saveEmployeesToStorage,
  solveNetToGross,
  type EmployeePayrollRecord,
} from './payroll2026';
import {
  ANNUAL_DEPENDENT_DEDUCTION_2026,
  ANNUAL_PIT_BRACKETS_2026,
  ANNUAL_SELF_DEDUCTION_2026,
  calculateAnnualPitFinalization,
} from './pitFinalizationEngine';
import {
  ATS_STORAGE_KEY,
  DEFAULT_CANDIDATES,
  addCandidate,
  computeAtsMetrics,
  getNextStage,
  loadCandidatesFromStorage,
  moveCandidateStage,
  removeCandidate,
  saveCandidatesToStorage,
  validateSalaryBand,
} from './ats';
import {
  ENTERPRISE_VIP_PRO_PRICE_VND,
  MBBANK_VIETQR_CONFIG,
  buildVietQrEmvPayload,
  calculatePlanQuote,
  computeCrc16Ccitt,
} from './pricing';
import {
  DEFAULT_SHIFT_RECORDS,
  SHIFTS_STORAGE_KEY,
  cycleShiftStatus,
  loadShiftsFromStorage,
  saveShiftsToStorage,
} from './attendance';

function installMockWindowStorage() {
  const store = new Map<string, string>();
  const mockLocalStorage = {
    getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
  };
  (globalThis as unknown as { window?: { localStorage: typeof mockLocalStorage } }).window = {
    localStorage: mockLocalStorage,
  };
  return store;
}

afterEach(() => {
  delete (globalThis as unknown as { window?: unknown }).window;
});

describe('Vietnam 2026 Payroll Engine — Law No. 109/2025/QH15 & Decree 293/2025', () => {
  it('enforces exact 2026 statutory deductions and 5 progressive brackets', () => {
    expect(LAW_2026_SELF_DEDUCTION).toBe(15_500_000);
    expect(LAW_2026_DEPENDENT_DEDUCTION).toBe(6_200_000);
    expect(LEGACY_2025_SELF_DEDUCTION).toBe(11_000_000);
    expect(LEGACY_2025_DEPENDENT_DEDUCTION).toBe(4_400_000);
    expect(PIT_BRACKETS_2026).toHaveLength(5);
    expect(PIT_BRACKETS_2025).toHaveLength(7);
    expect(BHXH_BHYT_CEILING_2026).toBe(50_600_000);
  });

  it('computes exact Decree 293/2025 regional minimum wages and 20x BHTN caps', () => {
    expect(REGIONAL_MIN_WAGE_2026.I).toBe(5_310_000);
    expect(REGIONAL_MIN_WAGE_2026.II).toBe(4_730_000);
    expect(REGIONAL_MIN_WAGE_2026.III).toBe(4_140_000);
    expect(REGIONAL_MIN_WAGE_2026.IV).toBe(3_700_000);

    expect(getBhtnCeiling('I')).toBe(106_200_000);
    expect(getBhtnCeiling('II')).toBe(94_600_000);
    expect(getBhtnCeiling('III')).toBe(82_800_000);
    expect(getBhtnCeiling('IV')).toBe(74_000_000);
  });

  it('calculates exact 2026 5-bracket progressive PIT at every threshold', () => {
    expect(calculateProgressivePit(0, PIT_BRACKETS_2026).totalTax).toBe(0);
    expect(calculateProgressivePit(10_000_000, PIT_BRACKETS_2026).totalTax).toBe(500_000);
    expect(calculateProgressivePit(30_000_000, PIT_BRACKETS_2026).totalTax).toBe(2_500_000);
    expect(calculateProgressivePit(60_000_000, PIT_BRACKETS_2026).totalTax).toBe(8_500_000);
    expect(calculateProgressivePit(100_000_000, PIT_BRACKETS_2026).totalTax).toBe(20_500_000);
    expect(calculateProgressivePit(120_000_000, PIT_BRACKETS_2026).totalTax).toBe(27_500_000);
  });

  it('calculates exact Legacy 2025 7-bracket progressive PIT at key thresholds', () => {
    expect(calculateProgressivePit(5_000_000, PIT_BRACKETS_2025).totalTax).toBe(250_000);
    expect(calculateProgressivePit(10_000_000, PIT_BRACKETS_2025).totalTax).toBe(750_000);
    expect(calculateProgressivePit(18_000_000, PIT_BRACKETS_2025).totalTax).toBe(1_950_000);
    expect(calculateProgressivePit(32_000_000, PIT_BRACKETS_2025).totalTax).toBe(4_750_000);
    expect(calculateProgressivePit(52_000_000, PIT_BRACKETS_2025).totalTax).toBe(9_750_000);
    expect(calculateProgressivePit(80_000_000, PIT_BRACKETS_2025).totalTax).toBe(18_150_000);
    expect(calculateProgressivePit(100_000_000, PIT_BRACKETS_2025).totalTax).toBe(25_150_000);
  });

  it('eliminates PIT completely for 17M Gross with 0 dependents under 2026 Law vs paying tax under 2025 Law', () => {
    const res = calculateGrossToNet({ grossSalary: 17_000_000, dependents: 0, region: 'I' });
    expect(res.employeeInsurance.total).toBe(1_785_000);
    expect(res.taxableIncome2026).toBe(0);
    expect(res.pit2026).toBe(0);
    expect(res.taxableIncome2025).toBe(4_215_000);
    expect(res.pit2025).toBe(210_750);
    expect(res.monthlyTaxSaving).toBe(210_750);
    expect(res.annualTaxSaving).toBe(2_529_000);
    expect(res.net2026).toBe(15_215_000);
  });

  it('computes exact Gross -> Net and Legacy 2025 delta for 45M Gross, 1 dependent, Region I', () => {
    const res = calculateGrossToNet({ grossSalary: 45_000_000, dependents: 1, region: 'I' });
    expect(res.employeeInsurance.total).toBe(4_725_000);
    expect(res.incomeBeforeTax).toBe(40_275_000);
    expect(res.taxableIncome2026).toBe(18_575_000);
    expect(res.pit2026).toBe(1_357_500);
    expect(res.net2026).toBe(38_917_500);
    expect(res.taxableIncome2025).toBe(24_875_000);
    expect(res.pit2025).toBe(3_325_000);
    expect(res.monthlyTaxSaving).toBe(1_967_500);
    expect(res.annualTaxSaving).toBe(23_610_000);
  });

  it('caps BHXH & BHYT at 50,600,000 VND while applying regional BHTN caps for high earners', () => {
    const regionI = calculateGrossToNet({ grossSalary: 120_000_000, dependents: 0, region: 'I' });
    expect(regionI.employeeInsurance.bhxhBase).toBe(50_600_000);
    expect(regionI.employeeInsurance.bhytBase).toBe(50_600_000);
    expect(regionI.employeeInsurance.bhtnBase).toBe(106_200_000);
    expect(regionI.employeeInsurance.bhxh).toBe(4_048_000);
    expect(regionI.employeeInsurance.bhyt).toBe(759_000);
    expect(regionI.employeeInsurance.bhtn).toBe(1_062_000);

    const regionIV = calculateGrossToNet({ grossSalary: 120_000_000, dependents: 0, region: 'IV' });
    expect(regionIV.employeeInsurance.bhtnBase).toBe(74_000_000);
    expect(regionIV.employeeInsurance.bhtn).toBe(740_000);
  });

  it('respects custom declared insurance base mode', () => {
    const res = calculateGrossToNet({
      grossSalary: 40_000_000,
      dependents: 0,
      region: 'I',
      insuranceMode: 'custom',
      customInsuranceBase: 10_000_000,
    });
    expect(res.employeeInsurance.bhxh).toBe(800_000);
    expect(res.employeeInsurance.bhyt).toBe(150_000);
    expect(res.employeeInsurance.bhtn).toBe(100_000);
    expect(res.employeeInsurance.total).toBe(1_050_000);
  });

  it('calculates Employer Total Cost accurately (17.5% BHXH + 3% BHYT + 1% BHTN + 2% Union)', () => {
    const res = calculateGrossToNet({ grossSalary: 30_000_000, dependents: 0, region: 'I' });
    expect(res.employer.bhxh).toBe(5_250_000);
    expect(res.employer.bhyt).toBe(900_000);
    expect(res.employer.bhtn).toBe(300_000);
    expect(res.employer.unionFee).toBe(600_000);
    expect(res.employer.totalContributions).toBe(7_050_000);
    expect(res.employer.totalEmployerCost).toBe(37_050_000);
  });

  it('caps Employer BHXH, BHYT & Union at 50.6M and BHTN at regional ceiling for 100M Gross', () => {
    const res = calculateGrossToNet({ grossSalary: 100_000_000, dependents: 1, region: 'III' });
    expect(res.employer.bhxh).toBe(Math.round(50_600_000 * 0.175));
    expect(res.employer.bhyt).toBe(Math.round(50_600_000 * 0.03));
    expect(res.employer.unionFee).toBe(Math.round(50_600_000 * 0.02));
    expect(res.employer.bhtn).toBe(Math.round(82_800_000 * 0.01));
  });

  it('solves Net -> Gross inverse accurately within <= 1 VND across low, mid, high, and executive salaries', () => {
    const testCases = [
      { targetNet: 12_000_000, dependents: 0, region: 'IV' as const },
      { targetNet: 25_000_000, dependents: 1, region: 'II' as const },
      { targetNet: 48_500_000, dependents: 2, region: 'I' as const },
      { targetNet: 85_000_000, dependents: 0, region: 'I' as const },
      { targetNet: 160_000_000, dependents: 3, region: 'III' as const },
    ];

    for (const tc of testCases) {
      const solved = solveNetToGross(tc.targetNet, {
        dependents: tc.dependents,
        region: tc.region,
      });
      expect(Math.abs(solved.net2026 - tc.targetNet)).toBeLessThanOrEqual(1);
      expect(solved.grossSalary).toBeGreaterThanOrEqual(tc.targetNet);
    }
  });

  it('handles zero salary safely without NaN or negative values', () => {
    const res = calculateGrossToNet({ grossSalary: 0, dependents: 2, region: 'I' });
    expect(res.net2026).toBe(0);
    expect(res.pit2026).toBe(0);
    expect(res.effectiveTaxRate2026).toBe(0);
    expect(res.employer.totalEmployerCost).toBe(0);

    const inv = solveNetToGross(0, { dependents: 0, region: 'I' });
    expect(inv.grossSalary).toBe(0);
    expect(inv.net2026).toBe(0);
  });

  it('guarantees 2026 Law PIT is strictly <= Legacy 2025 PIT across the entire income curve', () => {
    for (let gross = 10_000_000; gross <= 200_000_000; gross += 10_000_000) {
      for (const dependents of [0, 1, 2]) {
        const res = calculateGrossToNet({ grossSalary: gross, dependents, region: 'I' });
        expect(res.pit2026).toBeLessThanOrEqual(res.pit2025);
        expect(res.monthlyTaxSaving).toBeGreaterThanOrEqual(0);
        expect(res.net2026).toBeGreaterThanOrEqual(res.net2025);
      }
    }
  });

  it('applies non-taxable allowances cleanly before computing 2026 PIT', () => {
    const withoutAllowance = calculateGrossToNet({
      grossSalary: 40_000_000,
      dependents: 0,
      region: 'I',
    });
    const withAllowance = calculateGrossToNet({
      grossSalary: 40_000_000,
      dependents: 0,
      region: 'I',
      nonTaxableAllowance: 2_000_000,
    });
    expect(withAllowance.taxableIncome2026).toBe(withoutAllowance.taxableIncome2026 - 2_000_000);
    expect(withAllowance.pit2026).toBeLessThan(withoutAllowance.pit2026);
    expect(withAllowance.net2026).toBeGreaterThan(withoutAllowance.net2026);
  });

  it('solves Net -> Gross accurately even when using custom declared insurance base', () => {
    const solved = solveNetToGross(50_000_000, {
      dependents: 1,
      region: 'I',
      insuranceMode: 'custom',
      customInsuranceBase: 15_000_000,
    });
    expect(Math.abs(solved.net2026 - 50_000_000)).toBeLessThanOrEqual(1);
    expect(solved.employeeInsurance.total).toBe(1_575_000);
  });
});

describe('2026 Annual PIT Finalization & 13th-Month Bonus Engine (Law 109/2025)', () => {
  it('enforces exact 2026 annual deduction ceilings and 5 annual progressive brackets', () => {
    expect(ANNUAL_SELF_DEDUCTION_2026).toBe(186_000_000);
    expect(ANNUAL_DEPENDENT_DEDUCTION_2026).toBe(74_400_000);
    expect(ANNUAL_PIT_BRACKETS_2026).toHaveLength(5);
    expect(ANNUAL_PIT_BRACKETS_2026[0].max).toBe(120_000_000);
    expect(ANNUAL_PIT_BRACKETS_2026[1].max).toBe(360_000_000);
    expect(ANNUAL_PIT_BRACKETS_2026[2].max).toBe(720_000_000);
    expect(ANNUAL_PIT_BRACKETS_2026[3].max).toBe(1_200_000_000);
    expect(ANNUAL_PIT_BRACKETS_2026[4].max).toBeNull();
  });

  it('calculates exact annual progressive PIT at every Law 109/2025 annual boundary', () => {
    expect(calculateProgressivePit(120_000_000, ANNUAL_PIT_BRACKETS_2026).totalTax).toBe(6_000_000);
    expect(calculateProgressivePit(360_000_000, ANNUAL_PIT_BRACKETS_2026).totalTax).toBe(30_000_000);
    expect(calculateProgressivePit(720_000_000, ANNUAL_PIT_BRACKETS_2026).totalTax).toBe(102_000_000);
    expect(calculateProgressivePit(1_200_000_000, ANNUAL_PIT_BRACKETS_2026).totalTax).toBe(246_000_000);
  });

  it('produces Additional Tax Due when 13th-month Tet & KPI bonuses are not top-up withheld', () => {
    const res = calculateAnnualPitFinalization({
      monthlyGross: 50_000_000,
      monthsWorked: 12,
      thirteenthMonthBonus: 50_000_000,
      performanceBonus: 30_000_000,
      dependents: 1,
      region: 'I',
      withholdingMode: 'monthly_salary_only',
    });

    expect(res.totalRegularSalary).toBe(600_000_000);
    expect(res.totalBonuses).toBe(80_000_000);
    expect(res.totalAnnualGross).toBe(680_000_000);
    // Insurance only applies to 12 regular months, NOT bonuses
    expect(res.totalAnnualEmployeeInsurance).toBe(res.monthlyEmployeeInsurance * 12);
    expect(res.status).toBe('additional_due');
    expect(res.additionalTaxDue).toBeGreaterThan(0);
    expect(res.refundAmount).toBe(0);
    expect(res.additionalTaxDue).toBe(res.finalAnnualPit2026 - res.alreadyWithheldTax);
  });

  it('produces Tax Refund when December payroll spikes a large bonus into top progressive tiers', () => {
    const res = calculateAnnualPitFinalization({
      monthlyGross: 45_000_000,
      monthsWorked: 12,
      thirteenthMonthBonus: 90_000_000,
      performanceBonus: 60_000_000,
      dependents: 1,
      region: 'I',
      withholdingMode: 'december_progressive_spike',
    });

    expect(res.estimatedBonusPitWithheld).toBeGreaterThan(0);
    expect(res.alreadyWithheldTax).toBeGreaterThan(res.finalAnnualPit2026);
    expect(res.status).toBe('refund');
    expect(res.refundAmount).toBeGreaterThan(0);
    expect(res.additionalTaxDue).toBe(0);
    expect(res.refundAmount).toBe(res.alreadyWithheldTax - res.finalAnnualPit2026);
  });

  it('produces Tax Refund for resident employee who worked fewer than 12 months (full 186M personal deduction)', () => {
    const res = calculateAnnualPitFinalization({
      monthlyGross: 40_000_000,
      monthsWorked: 7,
      thirteenthMonthBonus: 0,
      performanceBonus: 0,
      dependents: 0,
      region: 'I',
      withholdingMode: 'monthly_salary_only',
    });

    expect(res.annualSelfDeduction2026).toBe(186_000_000);
    expect(res.alreadyWithheldTax).toBeGreaterThan(res.finalAnnualPit2026);
    expect(res.status).toBe('refund');
    expect(res.refundAmount).toBeGreaterThan(0);
  });

  it('reports Settled (0 VND) when manual withheld tax exactly matches final 2026 annual PIT', () => {
    const baseline = calculateAnnualPitFinalization({
      monthlyGross: 60_000_000,
      thirteenthMonthBonus: 60_000_000,
      performanceBonus: 20_000_000,
      dependents: 2,
      region: 'I',
    });

    const settled = calculateAnnualPitFinalization({
      monthlyGross: 60_000_000,
      thirteenthMonthBonus: 60_000_000,
      performanceBonus: 20_000_000,
      dependents: 2,
      region: 'I',
      withholdingMode: 'manual',
      manualAlreadyWithheldTax: baseline.finalAnnualPit2026,
    });

    expect(settled.status).toBe('settled');
    expect(settled.taxDelta).toBe(0);
    expect(settled.refundAmount).toBe(0);
    expect(settled.additionalTaxDue).toBe(0);
  });

  it('computes exact flat 10% bonus withholding mode', () => {
    const res = calculateAnnualPitFinalization({
      monthlyGross: 35_000_000,
      thirteenthMonthBonus: 35_000_000,
      performanceBonus: 15_000_000,
      dependents: 0,
      region: 'I',
      withholdingMode: 'bonus_withheld_10pct',
    });

    expect(res.estimatedBonusPitWithheld).toBe(5_000_000);
    expect(res.alreadyWithheldTax).toBe(res.estimatedMonthlyPitWithheld + 5_000_000);
  });

  it('prorates dependent deductions accurately when dependentEligibleMonths < 12', () => {
    const fullYear = calculateAnnualPitFinalization({
      monthlyGross: 50_000_000,
      thirteenthMonthBonus: 50_000_000,
      performanceBonus: 0,
      dependents: 2,
      dependentEligibleMonths: 12,
      region: 'I',
    });
    const halfYear = calculateAnnualPitFinalization({
      monthlyGross: 50_000_000,
      thirteenthMonthBonus: 50_000_000,
      performanceBonus: 0,
      dependents: 2,
      dependentEligibleMonths: 6,
      region: 'I',
    });

    expect(fullYear.annualDependentDeduction2026).toBe(148_800_000);
    expect(halfYear.annualDependentDeduction2026).toBe(74_400_000);
    expect(halfYear.finalAnnualPit2026).toBeGreaterThan(fullYear.finalAnnualPit2026);
  });

  it('maintains exact bonus net take-home accounting identity and Legacy 2025 savings invariant', () => {
    const res = calculateAnnualPitFinalization({
      monthlyGross: 75_000_000,
      thirteenthMonthBonus: 75_000_000,
      performanceBonus: 45_000_000,
      dependents: 1,
      region: 'I',
    });

    expect(res.incrementalTaxOnBonuses2026 + res.netBonusTakeHome2026).toBe(res.totalBonuses);
    expect(res.effectiveBonusTaxRate2026).toBeGreaterThan(0);
    expect(res.finalAnnualPit2026).toBeLessThan(res.finalAnnualPit2025);
    expect(res.annualPitSavingsVs2025).toBe(res.finalAnnualPit2025 - res.finalAnnualPit2026);
    expect(res.totalAnnualNetTakeHome2026).toBe(
      res.totalAnnualGross - res.totalAnnualEmployeeInsurance - res.finalAnnualPit2026
    );
  });

  it('applies annual non-taxable allowances and custom insurance base cleanly', () => {
    const withoutAllow = calculateAnnualPitFinalization({
      monthlyGross: 50_000_000,
      thirteenthMonthBonus: 50_000_000,
      performanceBonus: 0,
      dependents: 0,
      region: 'I',
      insuranceMode: 'custom',
      customInsuranceBase: 20_000_000,
    });
    const withAllow = calculateAnnualPitFinalization({
      monthlyGross: 50_000_000,
      thirteenthMonthBonus: 50_000_000,
      performanceBonus: 0,
      annualNonTaxableAllowance: 12_000_000,
      dependents: 0,
      region: 'I',
      insuranceMode: 'custom',
      customInsuranceBase: 20_000_000,
    });

    expect(withoutAllow.monthlyEmployeeInsurance).toBe(2_100_000);
    expect(withAllow.annualTaxableIncome2026).toBe(
      withoutAllow.annualTaxableIncome2026 - 12_000_000
    );
    expect(withAllow.finalAnnualPit2026).toBeLessThan(withoutAllow.finalAnnualPit2026);
  });

  it('handles zero annual income safely with zero NaN and settled status', () => {
    const res = calculateAnnualPitFinalization({
      monthlyGross: 0,
      thirteenthMonthBonus: 0,
      performanceBonus: 0,
      dependents: 1,
      region: 'I',
    });

    expect(res.totalAnnualGross).toBe(0);
    expect(res.finalAnnualPit2026).toBe(0);
    expect(res.effectiveAnnualTaxRate2026).toBe(0);
    expect(res.effectiveBonusTaxRate2026).toBe(0);
    expect(res.status).toBe('settled');
  });
});

describe('Company Batch Payroll, Department SVG Analytics & Bank Bulk CSV Export', () => {
  it('aggregates the 8-employee company payroll batch accurately across all 4 departments', () => {
    expect(DEFAULT_PAYROLL_EMPLOYEES).toHaveLength(8);
    const batch = computeBatchPayroll(DEFAULT_PAYROLL_EMPLOYEES);
    expect(batch.headcount).toBe(8);
    expect(batch.totalGross).toBe(
      DEFAULT_PAYROLL_EMPLOYEES.reduce((sum, e) => sum + e.grossSalary, 0)
    );
    expect(batch.totalNet).toBe(
      batch.totalGross - batch.totalEmployeeInsurance - batch.totalPit2026
    );
    expect(batch.totalMonthlyTaxSaving).toBe(batch.totalPit2025 - batch.totalPit2026);
    expect(batch.totalAnnualTaxSaving).toBe(batch.totalMonthlyTaxSaving * 12);
    expect(batch.totalEmployerCost).toBeGreaterThan(batch.totalGross);
  });

  it('computes exact Department Cost & Headcount Analytics for Engineering, Sales, Operations & Product', () => {
    const analytics = computeDepartmentAnalytics(DEFAULT_PAYROLL_EMPLOYEES);
    const batch = computeBatchPayroll(DEFAULT_PAYROLL_EMPLOYEES);

    expect(analytics.map((a) => a.department)).toEqual(DEPARTMENT_LIST);
    expect(analytics.every((a) => a.headcount > 0)).toBe(true);

    const sumHeadcount = analytics.reduce((s, a) => s + a.headcount, 0);
    const sumGross = analytics.reduce((s, a) => s + a.totalGross, 0);
    const sumNet = analytics.reduce((s, a) => s + a.totalNet, 0);
    const sumCost = analytics.reduce((s, a) => s + a.totalEmployerCost, 0);
    const sumCostPct = analytics.reduce((s, a) => s + a.costSharePct, 0);

    expect(sumHeadcount).toBe(batch.headcount);
    expect(sumGross).toBe(batch.totalGross);
    expect(sumNet).toBe(batch.totalNet);
    expect(sumCost).toBe(batch.totalEmployerCost);
    expect(sumCostPct).toBeCloseTo(100, 4);

    for (const dept of analytics) {
      expect(dept.totalEmployerCost).toBe(dept.totalGross + dept.totalEmployerContributions);
      expect(dept.avgGross).toBe(Math.round(dept.totalGross / dept.headcount));
    }
  });

  it('returns clean zeroed department metrics for an empty employee list without NaN', () => {
    const analytics = computeDepartmentAnalytics([]);
    expect(analytics).toHaveLength(4);
    for (const dept of analytics) {
      expect(dept.headcount).toBe(0);
      expect(dept.avgGross).toBe(0);
      expect(dept.costSharePct).toBe(0);
      expect(Number.isNaN(dept.headcountSharePct)).toBe(false);
    }
  });

  it('exports UTF-8 BOM Payroll CSV with Vietnamese headers and neutralizes formula injection', () => {
    const customList: EmployeePayrollRecord[] = [
      ...DEFAULT_PAYROLL_EMPLOYEES.slice(0, 2),
      {
        id: 'emp-evil',
        code: 'CHR-9999',
        fullName: '=HYPERLINK("http://evil.local","Click")',
        title: 'Engineer, "Lead"',
        department: 'Engineering',
        region: 'I',
        grossSalary: 30_000_000,
        dependents: 0,
        insuranceMode: 'full',
        bankLast4: '0000',
      },
    ];

    const csvVi = exportPayrollToCsvBom(customList, 'vi');
    expect(csvVi.startsWith('\uFEFF')).toBe(true);
    expect(csvVi).toContain('Mã NV,Họ và tên');
    expect(csvVi).toContain('CHR-0101,Nguyễn Minh Quân');
    expect(csvVi).toContain(`"'=HYPERLINK(""http://evil.local"",""Click"")"`);
    expect(csvVi).toContain('"Engineer, ""Lead"""');
    expect(csvVi).toContain('TOTAL,Tổng cộng (3 nhân sự)');

    const csvEn = exportPayrollToCsvBom(customList, 'en');
    expect(csvEn.startsWith('\uFEFF')).toBe(true);
    expect(csvEn).toContain('Emp Code,Full Name');
  });

  it('exports MBBank Biz Bulk Salary Transfer CSV with UTF-8 BOM, NAPAS BINs & exact Net totals', () => {
    const batch = computeBatchPayroll(DEFAULT_PAYROLL_EMPLOYEES);
    const mbCsv = exportBankBatchCsvBom(DEFAULT_PAYROLL_EMPLOYEES, 'mbbank', 'T11/2026');

    expect(mbCsv.startsWith('\uFEFF')).toBe(true);
    expect(mbCsv).toContain('Số tài khoản hưởng thụ');
    expect(mbCsv).toContain('Mã BIN NAPAS');
    expect(mbCsv).toContain('970422');
    expect(mbCsv).toContain('970436');
    expect(mbCsv).toContain('THANH TOAN LUONG T11/2026 CHR-0101');
    expect(mbCsv).toContain(String(batch.rows[0].payroll.net2026));
    expect(mbCsv).toContain(`TOTAL,,Tong cong 8 giao dich MBBank Biz,,970422,${batch.totalNet},VND`);
  });

  it('exports Vietcombank VCB DigiBiz Bulk Salary CSV with ASCII uppercase beneficiaries & exact Net totals', () => {
    const batch = computeBatchPayroll(DEFAULT_PAYROLL_EMPLOYEES);
    const vcbCsv = exportBankBatchCsvBom(DEFAULT_PAYROLL_EMPLOYEES, 'vcb', 'T11/2026');

    expect(vcbCsv.startsWith('\uFEFF')).toBe(true);
    expect(vcbCsv).toContain('So tai khoan nhan,Ten nguoi thu huong');
    expect(vcbCsv).toContain('NGUYEN MINH QUAN');
    expect(vcbCsv).toContain('VCB PAYROLL T11/2026 CHR-0101');
    expect(vcbCsv).toContain(`TOTAL,,TOTAL 8 TRANSFERS VCB DIGIBIZ,,970436,${batch.totalNet}`);
  });

  it('neutralizes CSV formula injection in both MBBank and VCB bank disbursement exports', () => {
    const hostileEmployees: EmployeePayrollRecord[] = [
      {
        id: 'emp-inj-1',
        code: '+CMD',
        fullName: '=SUM(A1:A9)',
        title: 'Analyst',
        department: 'Sales',
        region: 'I',
        grossSalary: 25_000_000,
        dependents: 0,
        insuranceMode: 'full',
        bankLast4: '1234',
        bankCode: 'MB',
        bankAccount: '-19001234',
      },
      {
        id: 'emp-inj-2',
        code: '@EXEC',
        fullName: '+2+3',
        title: 'Ops',
        department: 'Operations',
        region: 'II',
        grossSalary: 20_000_000,
        dependents: 0,
        insuranceMode: 'full',
        bankLast4: '5678',
        bankCode: 'VCB',
        bankAccount: '=0071005678',
      },
    ];

    const mbCsv = exportBankBatchCsvBom(hostileEmployees, 'mbbank');
    expect(mbCsv).toContain("'-19001234,'=SUM(A1:A9)");
    expect(mbCsv).toContain("'+CMD");
    expect(mbCsv).toContain("'=0071005678,'+2+3");

    const vcbCsv = exportBankBatchCsvBom(hostileEmployees, 'vcb');
    expect(vcbCsv).toContain("'-19001234,'=SUM(A1:A9)");
    expect(vcbCsv).toContain("'@EXEC");
  });
});

describe('Vietnam Labor Code 2019 — Overtime & Shift Tax-Exemption Engine', () => {
  it('calculates single-type OT multipliers and tax-exempt differential accurately', () => {
    const weekdayDay = calculateOvertimePay(35_200_000, 10, 'weekday', false, 22);
    expect(weekdayDay.hourlyBaseRate).toBe(200_000);
    expect(weekdayDay.multiplier).toBe(1.5);
    expect(weekdayDay.totalOtPay).toBe(3_000_000);
    expect(weekdayDay.taxableBasePart).toBe(2_000_000);
    expect(weekdayDay.taxExemptDifferentialPart).toBe(1_000_000);

    const holidayNight = calculateOvertimePay(35_200_000, 4, 'holiday', true, 22);
    expect(holidayNight.multiplier).toBe(3.9);
    expect(holidayNight.totalOtPay).toBe(3_120_000);
    expect(holidayNight.taxExemptDifferentialPart).toBe(2_320_000);
  });

  it('computes multi-bucket monthly OT & +30% night shift schedule with exact taxable vs tax-exempt split', () => {
    // 35,200,000 / (22 * 8) = 200,000 VND/hour exact
    const schedule = calculateMonthlyOtSchedule({
      monthlyGross: 35_200_000,
      standardWorkingDays: 22,
      weekdayOtHours: 10, // 10 * 200k * 1.5 = 3,000,000 (2M taxable, 1M exempt)
      weekendOtHours: 5, // 5 * 200k * 2.0 = 2,000,000 (1M taxable, 1M exempt)
      holidayOtHours: 4, // 4 * 200k * 3.0 = 2,400,000 (800k taxable, 1.6M exempt)
      nightShiftRegularHours: 10, // 10 * 200k * 1.3 = 2,600,000 (2M taxable, 600k exempt)
      weekdayNightOtHours: 5, // 5 * 200k * 2.1 = 2,100,000 (1M taxable, 1.1M exempt)
      dependents: 0,
      region: 'I',
    });

    expect(schedule.hourlyBaseRate).toBe(200_000);
    expect(schedule.totalHours).toBe(34);
    expect(schedule.totalPay).toBe(12_100_000);
    expect(schedule.totalTaxableBase).toBe(6_800_000);
    expect(schedule.totalTaxExemptPremium).toBe(5_300_000);
    expect(schedule.totalTaxableBase + schedule.totalTaxExemptPremium).toBe(schedule.totalPay);
    expect(schedule.pitSavedFromExemption2026).toBeGreaterThan(0);
  });

  it('adjusts hourly rate properly for 24-day and 26-day standard monthly schedules', () => {
    const s22 = calculateMonthlyOtSchedule({
      monthlyGross: 44_000_000,
      standardWorkingDays: 22,
      weekdayOtHours: 8,
      weekendOtHours: 0,
      holidayOtHours: 0,
      nightShiftRegularHours: 0,
    });
    const s26 = calculateMonthlyOtSchedule({
      monthlyGross: 44_000_000,
      standardWorkingDays: 26,
      weekdayOtHours: 8,
      weekendOtHours: 0,
      holidayOtHours: 0,
      nightShiftRegularHours: 0,
    });

    expect(s22.hourlyBaseRate).toBeGreaterThan(s26.hourlyBaseRate);
    expect(s22.totalPay).toBeGreaterThan(s26.totalPay);
  });

  it('handles zero OT hours safely without NaN', () => {
    const zero = calculateMonthlyOtSchedule({
      monthlyGross: 40_000_000,
      weekdayOtHours: 0,
      weekendOtHours: 0,
      holidayOtHours: 0,
      nightShiftRegularHours: 0,
    });
    expect(zero.totalHours).toBe(0);
    expect(zero.totalPay).toBe(0);
    expect(zero.exemptSharePct).toBe(0);
    expect(zero.pitSavedFromExemption2026).toBe(0);
  });

  it('cycles attendance statuses cleanly through all 4 shift states', () => {
    expect(cycleShiftStatus('on_shift')).toBe('remote');
    expect(cycleShiftStatus('remote')).toBe('late');
    expect(cycleShiftStatus('late')).toBe('leave');
    expect(cycleShiftStatus('leave')).toBe('on_shift');
  });
});

describe('Kanban Candidate ATS Pipeline Engine', () => {
  it('moves candidates Left/Right across all 5 stages and clamps at boundaries', () => {
    expect(getNextStage('applied', 'left')).toBe('applied');
    expect(getNextStage('applied', 'right')).toBe('tech_screen');
    expect(getNextStage('tech_screen', 'right')).toBe('system_design');
    expect(getNextStage('system_design', 'right')).toBe('offer_extended');
    expect(getNextStage('offer_extended', 'right')).toBe('hired');
    expect(getNextStage('hired', 'right')).toBe('hired');
    expect(getNextStage('hired', 'left')).toBe('offer_extended');

    const moved = moveCandidateStage(DEFAULT_CANDIDATES, 'cand-01', 'right');
    const updated = moved.find((c) => c.id === 'cand-01');
    expect(updated?.stage).toBe('offer_extended');
  });

  it('validates candidate expected salary against role salary bands', () => {
    const band = { minGross: 40_000_000, maxGross: 55_000_000 };
    expect(validateSalaryBand(36_000_000, band).status).toBe('below');
    expect(validateSalaryBand(48_000_000, band).status).toBe('within');
    expect(validateSalaryBand(60_500_000, band).status).toBe('above');
    expect(Math.round(validateSalaryBand(60_500_000, band).deltaPct)).toBe(10);
  });

  it('adds and removes candidates with sanitized values and computes pipeline metrics', () => {
    const added = addCandidate(DEFAULT_CANDIDATES, {
      fullName: '  Trần Hải Đăng  ',
      role: 'Principal Security Architect',
      department: 'Engineering',
      stage: 'offer_extended',
      fitScore: 108,
      expectedGross: 72_000_000,
      bandMin: 60_000_000,
      bandMax: 75_000_000,
      yearsExp: 8,
      region: 'I',
      skills: ['AppSec', 'Zero Trust', 'OAuth2'],
      owner: 'Minh Quân',
      notes: 'Top benchmark score',
    });

    expect(added).toHaveLength(DEFAULT_CANDIDATES.length + 1);
    expect(added[0].fullName).toBe('Trần Hải Đăng');
    expect(added[0].fitScore).toBe(100);

    const metrics = computeAtsMetrics(added);
    expect(metrics.totalCandidates).toBe(added.length);
    expect(metrics.projectedMonthlyGrossCommit).toBeGreaterThan(180_000_000);
    expect(metrics.projectedMonthlyEmployerCost).toBeGreaterThan(
      metrics.projectedMonthlyGrossCommit
    );

    const removed = removeCandidate(added, added[0].id);
    expect(removed).toHaveLength(DEFAULT_CANDIDATES.length);
  });

  it('tracks multi-step ATS candidate promotion all the way to Hired and updates commit metrics', () => {
    let list = DEFAULT_CANDIDATES;
    list = moveCandidateStage(list, 'cand-05', 'right');
    list = moveCandidateStage(list, 'cand-05', 'right');
    list = moveCandidateStage(list, 'cand-05', 'right');
    list = moveCandidateStage(list, 'cand-05', 'right');
    const promoted = list.find((c) => c.id === 'cand-05');
    expect(promoted?.stage).toBe('hired');

    const beforeMetrics = computeAtsMetrics(DEFAULT_CANDIDATES);
    const afterMetrics = computeAtsMetrics(list);
    expect(afterMetrics.stageCounts.hired).toBe(beforeMetrics.stageCounts.hired + 1);
    expect(afterMetrics.projectedMonthlyGrossCommit).toBe(
      beforeMetrics.projectedMonthlyGrossCommit + 48_000_000
    );
  });
});

describe('Enterprise VIP PRO Pricing & Live MBBank EMVCo VietQR Engine', () => {
  it('enforces exact MBBank VietQR beneficiary constants (970422 / 0325456574 / TRUONG VAN TINH)', () => {
    expect(MBBANK_VIETQR_CONFIG.bankBin).toBe('970422');
    expect(MBBANK_VIETQR_CONFIG.bankCode).toBe('MB');
    expect(MBBANK_VIETQR_CONFIG.accountNumber).toBe('0325456574');
    expect(MBBANK_VIETQR_CONFIG.accountName).toBe('TRUONG VAN TINH');
    expect(ENTERPRISE_VIP_PRO_PRICE_VND).toBe(16_900_000);
  });

  it('enforces plan minimum seat floors and 20% annual billing discount', () => {
    const smeMonthly = calculatePlanQuote('sme', 5, 'monthly');
    expect(smeMonthly.seats).toBe(10);
    expect(smeMonthly.monthlyTotalVnd).toBe(690_000);
    expect(smeMonthly.annualSavingsVnd).toBe(0);

    const growthAnnual = calculatePlanQuote('growth', 50, 'annual');
    expect(growthAnnual.seats).toBe(50);
    expect(growthAnnual.effectiveMonthlyPerSeatVnd).toBe(95_200);
    expect(growthAnnual.billedTotalVnd).toBe(95_200 * 50 * 12);
    expect(growthAnnual.annualSavingsVnd).toBe(Math.round(119_000 * 50 * 12 * 0.2));
  });

  it('prices Enterprise VIP PRO at exact 16,900,000 VND/month for 100-seat floor and scales accurately', () => {
    const minEnterprise = calculatePlanQuote('enterprise', 40, 'monthly');
    expect(minEnterprise.seats).toBe(100);
    expect(minEnterprise.monthlyTotalVnd).toBe(16_900_000);
    expect(minEnterprise.billedTotalVnd).toBe(ENTERPRISE_VIP_PRO_PRICE_VND);

    const scaleEnterprise = calculatePlanQuote('enterprise', 500, 'annual');
    expect(scaleEnterprise.seats).toBe(500);
    expect(scaleEnterprise.effectiveMonthlyPerSeatVnd).toBe(135_200);
    expect(scaleEnterprise.annualSavingsVnd).toBe(Math.round(169_000 * 500 * 12 * 0.2));
  });

  it('computes RFC/EMVCo compliant CRC-16/CCITT-FALSE checksum', () => {
    expect(computeCrc16Ccitt('123456789')).toBe('29B1');
  });

  it('generates a valid MBBank (970422 / 0325456574) NAPAS 247 VietQR EMVCo payload for 16,900,000 VND', () => {
    const payload = buildVietQrEmvPayload({
      amountVnd: 16_900_000,
      memo: 'CODAHR ENTERPRISE 100SEATS 1M',
    });

    expect(payload.startsWith('000201010212')).toBe(true);
    expect(payload).toContain('A000000727');
    expect(payload).toContain('970422');
    expect(payload).toContain('0325456574');
    expect(payload).toContain('5303704');
    expect(payload).toContain('540816900000');
    expect(payload).toContain('5802VN');

    const bodyWithoutCrc = payload.slice(0, -4);
    const trailingCrc = payload.slice(-4);
    expect(computeCrc16Ccitt(bodyWithoutCrc)).toBe(trailingCrc);
  });

  it('sanitizes Vietnamese diacritics in MBBank VietQR memos and supports static QR (amount 0)', () => {
    const dynamicPayload = buildVietQrEmvPayload({
      amountVnd: 1_000_000,
      memo: 'Thanh toán CodaHR — Quý IV/2026!',
    });
    expect(dynamicPayload).toContain('Thanh toan CodaHR');
    expect(computeCrc16Ccitt(dynamicPayload.slice(0, -4))).toBe(dynamicPayload.slice(-4));

    const staticPayload = buildVietQrEmvPayload({ amountVnd: 0, memo: 'CODAHR VIP' });
    expect(staticPayload.startsWith('000201010211')).toBe(true);
    expect(computeCrc16Ccitt(staticPayload.slice(0, -4))).toBe(staticPayload.slice(-4));
  });
});

describe('Persistent Enterprise localStorage Vaults (Employees, ATS & Shifts)', () => {
  it('persists and restores Employee payroll ledger cleanly across reloads', () => {
    installMockWindowStorage();
    const custom: EmployeePayrollRecord[] = [
      {
        ...DEFAULT_PAYROLL_EMPLOYEES[0],
        id: 'emp-vault-01',
        fullName: 'Trần Minh Khang',
        grossSalary: 95_000_000,
      },
    ];
    saveEmployeesToStorage(custom);
    const loaded = loadEmployeesFromStorage();
    expect(loaded).toHaveLength(1);
    expect(loaded[0].fullName).toBe('Trần Minh Khang');
    expect(loaded[0].grossSalary).toBe(95_000_000);
  });

  it('recovers gracefully from corrupted Employee localStorage payloads', () => {
    const store = installMockWindowStorage();
    store.set(EMPLOYEES_STORAGE_KEY, '{corrupted_json');
    expect(loadEmployeesFromStorage()).toEqual(DEFAULT_PAYROLL_EMPLOYEES);

    store.set(EMPLOYEES_STORAGE_KEY, '[]');
    expect(loadEmployeesFromStorage()).toEqual(DEFAULT_PAYROLL_EMPLOYEES);
  });

  it('persists and restores Kanban ATS candidates and recovers from malformed JSON', () => {
    const store = installMockWindowStorage();
    const updated = moveCandidateStage(DEFAULT_CANDIDATES, 'cand-01', 'right');
    saveCandidatesToStorage(updated);
    const loaded = loadCandidatesFromStorage();
    expect(loaded.find((c) => c.id === 'cand-01')?.stage).toBe('offer_extended');

    store.set(ATS_STORAGE_KEY, 'not-json');
    expect(loadCandidatesFromStorage()).toEqual(DEFAULT_CANDIDATES);
  });

  it('persists and restores Shift Attendance roster and recovers from invalid storage state', () => {
    const store = installMockWindowStorage();
    const toggled = DEFAULT_SHIFT_RECORDS.map((r, i) =>
      i === 0 ? { ...r, status: cycleShiftStatus(r.status) } : r
    );
    saveShiftsToStorage(toggled);
    const loaded = loadShiftsFromStorage();
    expect(loaded[0].status).toBe('remote');

    store.set(SHIFTS_STORAGE_KEY, '{"bad":true}');
    expect(loadShiftsFromStorage()).toEqual(DEFAULT_SHIFT_RECORDS);
  });
});
