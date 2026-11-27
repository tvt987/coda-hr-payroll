import { describe, expect, it } from 'vitest';
import {
  BHXH_BHYT_CEILING_2026,
  DEFAULT_PAYROLL_EMPLOYEES,
  LAW_2026_DEPENDENT_DEDUCTION,
  LAW_2026_SELF_DEDUCTION,
  LEGACY_2025_DEPENDENT_DEDUCTION,
  LEGACY_2025_SELF_DEDUCTION,
  PIT_BRACKETS_2025,
  PIT_BRACKETS_2026,
  REGIONAL_MIN_WAGE_2026,
  calculateGrossToNet,
  calculateOvertimePay,
  calculateProgressivePit,
  computeBatchPayroll,
  exportPayrollToCsvBom,
  getBhtnCeiling,
  solveNetToGross,
  type EmployeePayrollRecord,
} from './payroll2026';
import {
  DEFAULT_CANDIDATES,
  addCandidate,
  computeAtsMetrics,
  getNextStage,
  moveCandidateStage,
  removeCandidate,
  validateSalaryBand,
} from './ats';
import {
  TECHCOMBANK_VIETQR_CONFIG,
  buildVietQrEmvPayload,
  calculatePlanQuote,
  computeCrc16Ccitt,
} from './pricing';
import { cycleShiftStatus } from './attendance';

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
    // Insurance = 17M * 10.5% = 1,785,000 -> Income before tax = 15,215,000 (< 15.5M self deduction)
    expect(res.employeeInsurance.total).toBe(1_785_000);
    expect(res.taxableIncome2026).toBe(0);
    expect(res.pit2026).toBe(0);
    // Legacy 2025 taxable = 15,215,000 - 11,000,000 = 4,215,000 -> 5% = 210,750
    expect(res.taxableIncome2025).toBe(4_215_000);
    expect(res.pit2025).toBe(210_750);
    expect(res.monthlyTaxSaving).toBe(210_750);
    expect(res.annualTaxSaving).toBe(2_529_000);
    expect(res.net2026).toBe(15_215_000);
  });

  it('computes exact Gross -> Net and Legacy 2025 delta for 45M Gross, 1 dependent, Region I', () => {
    const res = calculateGrossToNet({ grossSalary: 45_000_000, dependents: 1, region: 'I' });
    // Insurance = 45M * 10.5% = 4,725,000; pre-tax = 40,275,000
    expect(res.employeeInsurance.total).toBe(4_725_000);
    expect(res.incomeBeforeTax).toBe(40_275_000);
    // 2026 deduction = 15.5M + 6.2M = 21.7M -> taxable = 18,575,000
    // PIT 2026 = 10M*5% (500k) + 8.575M*10% (857,500) = 1,357,500
    expect(res.taxableIncome2026).toBe(18_575_000);
    expect(res.pit2026).toBe(1_357_500);
    expect(res.net2026).toBe(38_917_500);

    // 2025 deduction = 11M + 4.4M = 15.4M -> taxable = 24,875,000
    // PIT 2025 = 1,950,000 (first 18M) + 6,875,000*20% (1,375,000) = 3,325,000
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

  it('aggregates the 8-employee company payroll batch accurately', () => {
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

  it('exports UTF-8 BOM CSV with Vietnamese headers and neutralizes formula injection', () => {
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
    // Formula injection must be prefixed with apostrophe
    expect(csvVi).toContain(`"'=HYPERLINK(""http://evil.local"",""Click"")"`);
    expect(csvVi).toContain('"Engineer, ""Lead"""');
    expect(csvVi).toContain('TOTAL,Tổng cộng (3 nhân sự)');

    const csvEn = exportPayrollToCsvBom(customList, 'en');
    expect(csvEn.startsWith('\uFEFF')).toBe(true);
    expect(csvEn).toContain('Emp Code,Full Name');
  });

  it('calculates Vietnam Labor Code 2019 OT multipliers and tax-exempt differential accurately', () => {
    const weekdayDay = calculateOvertimePay(35_200_000, 10, 'weekday', false, 22);
    // Hourly base = 35,200,000 / 176 = 200,000
    expect(weekdayDay.hourlyBaseRate).toBe(200_000);
    expect(weekdayDay.multiplier).toBe(1.5);
    expect(weekdayDay.totalOtPay).toBe(3_000_000);
    expect(weekdayDay.taxableBasePart).toBe(2_000_000);
    expect(weekdayDay.taxExemptDifferentialPart).toBe(1_000_000);

    const holidayNight = calculateOvertimePay(35_200_000, 4, 'holiday', true, 22);
    // Holiday night multiplier = 3.0 + 0.3 + 0.2*3.0 = 3.9
    expect(holidayNight.multiplier).toBe(3.9);
    expect(holidayNight.totalOtPay).toBe(3_120_000);
    expect(holidayNight.taxExemptDifferentialPart).toBe(2_320_000);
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
      fitScore: 108, // should clamp to 100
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

  it('cycles attendance statuses cleanly through all 4 shift states', () => {
    expect(cycleShiftStatus('on_shift')).toBe('remote');
    expect(cycleShiftStatus('remote')).toBe('late');
    expect(cycleShiftStatus('late')).toBe('leave');
    expect(cycleShiftStatus('leave')).toBe('on_shift');
  });
});

describe('Enterprise Pricing & Techcombank EMVCo VietQR Engine', () => {
  it('enforces plan minimum seat floors and 20% annual billing discount', () => {
    const smeMonthly = calculatePlanQuote('sme', 5, 'monthly');
    expect(smeMonthly.seats).toBe(10); // SME minSeats = 10
    expect(smeMonthly.monthlyTotalVnd).toBe(690_000);
    expect(smeMonthly.annualSavingsVnd).toBe(0);

    const growthAnnual = calculatePlanQuote('growth', 50, 'annual');
    expect(growthAnnual.seats).toBe(50);
    expect(growthAnnual.effectiveMonthlyPerSeatVnd).toBe(95_200);
    expect(growthAnnual.billedTotalVnd).toBe(95_200 * 50 * 12);
    expect(growthAnnual.annualSavingsVnd).toBe(Math.round(119_000 * 50 * 12 * 0.2));
  });

  it('computes RFC/EMVCo compliant CRC-16/CCITT-FALSE checksum', () => {
    // Standard CRC-16/CCITT-FALSE test vector: "123456789" -> 0x29B1
    expect(computeCrc16Ccitt('123456789')).toBe('29B1');
  });

  it('generates a valid Techcombank NAPAS 247 VietQR EMVCo payload', () => {
    const payload = buildVietQrEmvPayload({
      amountVnd: 5_950_000,
      memo: 'CODAHR GROWTH 50SEATS 1M',
    });

    expect(payload.startsWith('000201010212')).toBe(true);
    expect(payload).toContain('A000000727');
    expect(payload).toContain(TECHCOMBANK_VIETQR_CONFIG.bankBin);
    expect(payload).toContain(TECHCOMBANK_VIETQR_CONFIG.accountNumber);
    expect(payload).toContain('5303704');
    expect(payload).toContain('54075950000');
    expect(payload).toContain('5802VN');

    const bodyWithoutCrc = payload.slice(0, -4);
    const trailingCrc = payload.slice(-4);
    expect(computeCrc16Ccitt(bodyWithoutCrc)).toBe(trailingCrc);
  });

  it('sanitizes Vietnamese diacritics in VietQR invoice memos safely', () => {
    const payload = buildVietQrEmvPayload({
      amountVnd: 1_000_000,
      memo: 'Thanh toán CodaHR — Quý IV/2026!',
    });
    expect(payload).toContain('Thanh toan CodaHR');
    const bodyWithoutCrc = payload.slice(0, -4);
    expect(computeCrc16Ccitt(bodyWithoutCrc)).toBe(payload.slice(-4));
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

  it('enforces Enterprise plan 100-seat minimum floor and accurate 500-seat quote', () => {
    const minEnterprise = calculatePlanQuote('enterprise', 40, 'monthly');
    expect(minEnterprise.seats).toBe(100);
    expect(minEnterprise.monthlyTotalVnd).toBe(18_900_000);

    const scaleEnterprise = calculatePlanQuote('enterprise', 500, 'annual');
    expect(scaleEnterprise.seats).toBe(500);
    expect(scaleEnterprise.effectiveMonthlyPerSeatVnd).toBe(151_200);
    expect(scaleEnterprise.annualSavingsVnd).toBe(Math.round(189_000 * 500 * 12 * 0.2));
  });

  it('tracks multi-step ATS candidate promotion all the way to Hired and updates commit metrics', () => {
    let list = DEFAULT_CANDIDATES;
    // cand-05 starts in 'applied'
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
