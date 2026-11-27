import {
  DEPARTMENT_LIST,
  calculateGrossToNet,
  type DepartmentName,
  type EmployeePayrollRecord,
} from './payroll2026';

export type SeniorityBandLevel = 'L3_MID' | 'L4_SENIOR' | 'L5_LEAD' | 'L6_DIRECTOR';

export type CompaRatioBandZone = 'retention_risk' | 'below_mid' | 'aligned' | 'over_band';

export interface MarketSalaryBand {
  department: DepartmentName;
  level: SeniorityBandLevel;
  levelLabelVi: string;
  levelLabelEn: string;
  p25Gross: number;
  p50Gross: number;
  p75Gross: number;
  bandMinGross: number;
  bandMaxGross: number;
}

export interface EmployeeBandAnalysis {
  employee: EmployeePayrollRecord;
  level: SeniorityBandLevel;
  benchmark: MarketSalaryBand;
  compaRatio: number;
  rangePenetrationPct: number;
  zone: CompaRatioBandZone;
  deltaVsP50Vnd: number;
  deltaVsP50Pct: number;
  currentNet2026: number;
  currentEmployerCost: number;
}

export interface DepartmentBandHeatmapRow {
  department: DepartmentName;
  headcount: number;
  avgGross: number;
  avgMarketP25: number;
  avgMarketP50: number;
  avgMarketP75: number;
  avgCompaRatio: number;
  minCompaRatio: number;
  maxCompaRatio: number;
  equitySpread: number;
  retentionRiskCount: number;
  belowMidCount: number;
  alignedCount: number;
  overBandCount: number;
  totalMonthlyGross: number;
  totalMonthlyEmployerCost: number;
  employees: EmployeeBandAnalysis[];
}

export interface OrgSalaryBandReport {
  departments: DepartmentBandHeatmapRow[];
  employees: EmployeeBandAnalysis[];
  headcount: number;
  orgAvgCompaRatio: number;
  retentionRiskCount: number;
  belowMidCount: number;
  alignedCount: number;
  overBandCount: number;
  totalMonthlyGross: number;
  totalMonthlyEmployerCost: number;
}

export interface MeritBudgetSimulationInput {
  baseMeritPct: number; // e.g., 6 (%)
  retentionBoostPct: number; // extra % for compa-ratio < 0.85
  capOverBand: boolean; // if true, > 1.15 gets overBandCapPct instead of baseMeritPct
  overBandCapPct?: number; // default 0%
  departmentAdjustmentsPct?: Partial<Record<DepartmentName, number>>;
  annualBudgetCeilingVnd?: number; // target annual employer CTC merit budget
}

export interface EmployeeMeritSimulationRow {
  analysis: EmployeeBandAnalysis;
  appliedMeritPct: number;
  grossRaiseMonthly: number;
  newGrossSalary: number;
  newCompaRatio: number;
  newZone: CompaRatioBandZone;
  oldNet2026: number;
  newNet2026: number;
  netGainMonthly: number;
  oldEmployerCostMonthly: number;
  newEmployerCostMonthly: number;
  employerCostDeltaMonthly: number;
  employerCostDeltaAnnual: number;
}

export interface DepartmentMeritRollup {
  department: DepartmentName;
  headcount: number;
  avgRaisePct: number;
  monthlyGrossDelta: number;
  annualGrossDelta: number;
  monthlyEmployerCostDelta: number;
  annualEmployerCostDelta: number;
}

export interface MeritBudgetSimulationResult {
  rows: EmployeeMeritSimulationRow[];
  departmentRollups: DepartmentMeritRollup[];
  headcount: number;
  totalCurrentMonthlyGross: number;
  totalNewMonthlyGross: number;
  monthlyGrossDelta: number;
  annualGrossDelta: number;
  totalCurrentMonthlyEmployerCost: number;
  totalNewMonthlyEmployerCost: number;
  monthlyEmployerCostDelta: number;
  annualEmployerCostDelta: number;
  effectiveAvgRaisePct: number;
  retentionRiskBefore: number;
  retentionRiskAfter: number;
  retentionRisksResolved: number;
  overBandBefore: number;
  overBandAfter: number;
  annualBudgetCeilingVnd: number;
  budgetUtilizationPct: number;
  isOverBudget: boolean;
}

// ============================================================================
// VIETNAM 2026 MARKET COMPENSATION BENCHMARKS (P25 / P50 / P75 — MONTHLY GROSS VND)
// ============================================================================

export const COMPA_RETENTION_RISK_THRESHOLD = 0.85;
export const COMPA_BELOW_MID_THRESHOLD = 0.95;
export const COMPA_OVER_BAND_THRESHOLD = 1.15;

export const MARKET_SALARY_BANDS_2026: readonly MarketSalaryBand[] = [
  // Engineering
  {
    department: 'Engineering',
    level: 'L3_MID',
    levelLabelVi: 'Kỹ sư Mid (L3)',
    levelLabelEn: 'Mid Engineer (L3)',
    p25Gross: 28_000_000,
    p50Gross: 36_000_000,
    p75Gross: 45_000_000,
    bandMinGross: 26_000_000,
    bandMaxGross: 48_000_000,
  },
  {
    department: 'Engineering',
    level: 'L4_SENIOR',
    levelLabelVi: 'Senior Engineer (L4)',
    levelLabelEn: 'Senior Engineer (L4)',
    p25Gross: 44_000_000,
    p50Gross: 54_000_000,
    p75Gross: 66_000_000,
    bandMinGross: 42_000_000,
    bandMaxGross: 70_000_000,
  },
  {
    department: 'Engineering',
    level: 'L5_LEAD',
    levelLabelVi: 'Staff / Tech Lead (L5)',
    levelLabelEn: 'Staff / Tech Lead (L5)',
    p25Gross: 56_000_000,
    p50Gross: 68_000_000,
    p75Gross: 80_000_000,
    bandMinGross: 52_000_000,
    bandMaxGross: 84_000_000,
  },
  {
    department: 'Engineering',
    level: 'L6_DIRECTOR',
    levelLabelVi: 'Principal / Architect (L6)',
    levelLabelEn: 'Principal / Architect (L6)',
    p25Gross: 64_000_000,
    p50Gross: 74_000_000,
    p75Gross: 86_000_000,
    bandMinGross: 60_000_000,
    bandMaxGross: 90_000_000,
  },

  // Product
  {
    department: 'Product',
    level: 'L3_MID',
    levelLabelVi: 'Product Mid (L3)',
    levelLabelEn: 'Product Mid (L3)',
    p25Gross: 26_000_000,
    p50Gross: 34_000_000,
    p75Gross: 42_000_000,
    bandMinGross: 24_000_000,
    bandMaxGross: 45_000_000,
  },
  {
    department: 'Product',
    level: 'L4_SENIOR',
    levelLabelVi: 'Senior Product / Design (L4)',
    levelLabelEn: 'Senior Product / Design (L4)',
    p25Gross: 42_000_000,
    p50Gross: 51_000_000,
    p75Gross: 60_000_000,
    bandMinGross: 39_000_000,
    bandMaxGross: 64_000_000,
  },
  {
    department: 'Product',
    level: 'L5_LEAD',
    levelLabelVi: 'Lead PM (L5)',
    levelLabelEn: 'Lead PM (L5)',
    p25Gross: 48_000_000,
    p50Gross: 58_000_000,
    p75Gross: 70_000_000,
    bandMinGross: 45_000_000,
    bandMaxGross: 74_000_000,
  },
  {
    department: 'Product',
    level: 'L6_DIRECTOR',
    levelLabelVi: 'Product Director (L6)',
    levelLabelEn: 'Product Director (L6)',
    p25Gross: 62_000_000,
    p50Gross: 75_000_000,
    p75Gross: 90_000_000,
    bandMinGross: 58_000_000,
    bandMaxGross: 95_000_000,
  },

  // Sales
  {
    department: 'Sales',
    level: 'L3_MID',
    levelLabelVi: 'Account Executive (L3)',
    levelLabelEn: 'Account Executive (L3)',
    p25Gross: 24_000_000,
    p50Gross: 30_000_000,
    p75Gross: 38_000_000,
    bandMinGross: 22_000_000,
    bandMaxGross: 40_000_000,
  },
  {
    department: 'Sales',
    level: 'L4_SENIOR',
    levelLabelVi: 'Senior AE / Manager (L4)',
    levelLabelEn: 'Senior AE / Manager (L4)',
    p25Gross: 34_000_000,
    p50Gross: 42_000_000,
    p75Gross: 52_000_000,
    bandMinGross: 32_000_000,
    bandMaxGross: 55_000_000,
  },
  {
    department: 'Sales',
    level: 'L5_LEAD',
    levelLabelVi: 'Sales Lead (L5)',
    levelLabelEn: 'Sales Lead (L5)',
    p25Gross: 40_000_000,
    p50Gross: 48_000_000,
    p75Gross: 58_000_000,
    bandMinGross: 38_000_000,
    bandMaxGross: 62_000_000,
  },
  {
    department: 'Sales',
    level: 'L6_DIRECTOR',
    levelLabelVi: 'Sales Director (L6)',
    levelLabelEn: 'Sales Director (L6)',
    p25Gross: 46_000_000,
    p50Gross: 56_000_000,
    p75Gross: 68_000_000,
    bandMinGross: 44_000_000,
    bandMaxGross: 72_000_000,
  },

  // Operations
  {
    department: 'Operations',
    level: 'L3_MID',
    levelLabelVi: 'Ops Specialist (L3)',
    levelLabelEn: 'Ops Specialist (L3)',
    p25Gross: 22_000_000,
    p50Gross: 28_000_000,
    p75Gross: 35_000_000,
    bandMinGross: 20_000_000,
    bandMaxGross: 38_000_000,
  },
  {
    department: 'Operations',
    level: 'L4_SENIOR',
    levelLabelVi: 'Operations Manager (L4)',
    levelLabelEn: 'Operations Manager (L4)',
    p25Gross: 33_000_000,
    p50Gross: 41_000_000,
    p75Gross: 50_000_000,
    bandMinGross: 30_000_000,
    bandMaxGross: 54_000_000,
  },
  {
    department: 'Operations',
    level: 'L5_LEAD',
    levelLabelVi: 'Senior Ops Lead (L5)',
    levelLabelEn: 'Senior Ops Lead (L5)',
    p25Gross: 44_000_000,
    p50Gross: 52_000_000,
    p75Gross: 62_000_000,
    bandMinGross: 40_000_000,
    bandMaxGross: 66_000_000,
  },
  {
    department: 'Operations',
    level: 'L6_DIRECTOR',
    levelLabelVi: 'Operations Director (L6)',
    levelLabelEn: 'Operations Director (L6)',
    p25Gross: 54_000_000,
    p50Gross: 62_000_000,
    p75Gross: 72_000_000,
    bandMinGross: 50_000_000,
    bandMaxGross: 76_000_000,
  },
] as const;

export function inferSeniorityLevel(title: string): SeniorityBandLevel {
  const normalized = title.toLowerCase();
  if (
    normalized.includes('director') ||
    normalized.includes('principal') ||
    normalized.includes('architect') ||
    normalized.includes('vp') ||
    normalized.includes('chief') ||
    normalized.includes('head')
  ) {
    return 'L6_DIRECTOR';
  }
  if (normalized.includes('staff') || normalized.includes('lead')) {
    return 'L5_LEAD';
  }
  if (
    normalized.includes('senior') ||
    normalized.includes('sr.') ||
    normalized.includes('manager')
  ) {
    return 'L4_SENIOR';
  }
  return 'L3_MID';
}

export function getMarketBand(
  department: DepartmentName,
  level: SeniorityBandLevel
): MarketSalaryBand {
  const match = MARKET_SALARY_BANDS_2026.find(
    (b) => b.department === department && b.level === level
  );
  if (match) return match;
  return MARKET_SALARY_BANDS_2026[0];
}

export function classifyCompaRatio(compaRatio: number): CompaRatioBandZone {
  if (compaRatio < COMPA_RETENTION_RISK_THRESHOLD) return 'retention_risk';
  if (compaRatio > COMPA_OVER_BAND_THRESHOLD) return 'over_band';
  if (compaRatio < COMPA_BELOW_MID_THRESHOLD) return 'below_mid';
  return 'aligned';
}

export function computeCompaRatio(grossSalary: number, marketP50: number): number {
  if (marketP50 <= 0) return 0;
  return Number((Math.max(0, grossSalary) / marketP50).toFixed(4));
}

export function computeRangePenetrationPct(
  grossSalary: number,
  p25Gross: number,
  p75Gross: number
): number {
  const span = p75Gross - p25Gross;
  if (span <= 0) return 50;
  return Number((((grossSalary - p25Gross) / span) * 100).toFixed(1));
}

export function analyzeEmployeeBand(
  employee: EmployeePayrollRecord,
  overrideLevel?: SeniorityBandLevel
): EmployeeBandAnalysis {
  const level = overrideLevel ?? inferSeniorityLevel(employee.title);
  const benchmark = getMarketBand(employee.department, level);
  const compaRatio = computeCompaRatio(employee.grossSalary, benchmark.p50Gross);
  const rangePenetrationPct = computeRangePenetrationPct(
    employee.grossSalary,
    benchmark.p25Gross,
    benchmark.p75Gross
  );
  const zone = classifyCompaRatio(compaRatio);
  const deltaVsP50Vnd = employee.grossSalary - benchmark.p50Gross;
  const deltaVsP50Pct =
    benchmark.p50Gross > 0 ? Number(((deltaVsP50Vnd / benchmark.p50Gross) * 100).toFixed(1)) : 0;

  const payroll = calculateGrossToNet({
    grossSalary: employee.grossSalary,
    dependents: employee.dependents,
    region: employee.region,
    insuranceMode: employee.insuranceMode,
    customInsuranceBase: employee.customInsuranceBase,
  });

  return {
    employee,
    level,
    benchmark,
    compaRatio,
    rangePenetrationPct,
    zone,
    deltaVsP50Vnd,
    deltaVsP50Pct,
    currentNet2026: payroll.net2026,
    currentEmployerCost: payroll.employer.totalEmployerCost,
  };
}

export function computeOrgSalaryBandReport(
  employees: EmployeePayrollRecord[]
): OrgSalaryBandReport {
  const analyzed = employees.map((emp) => analyzeEmployeeBand(emp));

  const departments: DepartmentBandHeatmapRow[] = DEPARTMENT_LIST.map((dept) => {
    const deptItems = analyzed.filter((a) => a.employee.department === dept);
    const headcount = deptItems.length;

    if (headcount === 0) {
      const fallbackBand = getMarketBand(dept, 'L4_SENIOR');
      return {
        department: dept,
        headcount: 0,
        avgGross: 0,
        avgMarketP25: fallbackBand.p25Gross,
        avgMarketP50: fallbackBand.p50Gross,
        avgMarketP75: fallbackBand.p75Gross,
        avgCompaRatio: 0,
        minCompaRatio: 0,
        maxCompaRatio: 0,
        equitySpread: 0,
        retentionRiskCount: 0,
        belowMidCount: 0,
        alignedCount: 0,
        overBandCount: 0,
        totalMonthlyGross: 0,
        totalMonthlyEmployerCost: 0,
        employees: [],
      };
    }

    const totalMonthlyGross = deptItems.reduce((s, i) => s + i.employee.grossSalary, 0);
    const totalMonthlyEmployerCost = deptItems.reduce((s, i) => s + i.currentEmployerCost, 0);
    const avgGross = Math.round(totalMonthlyGross / headcount);
    const avgMarketP25 = Math.round(
      deptItems.reduce((s, i) => s + i.benchmark.p25Gross, 0) / headcount
    );
    const avgMarketP50 = Math.round(
      deptItems.reduce((s, i) => s + i.benchmark.p50Gross, 0) / headcount
    );
    const avgMarketP75 = Math.round(
      deptItems.reduce((s, i) => s + i.benchmark.p75Gross, 0) / headcount
    );
    const ratios = deptItems.map((i) => i.compaRatio);
    const avgCompaRatio = Number(
      (ratios.reduce((s, r) => s + r, 0) / headcount).toFixed(4)
    );
    const minCompaRatio = Math.min(...ratios);
    const maxCompaRatio = Math.max(...ratios);
    const equitySpread = Number((maxCompaRatio - minCompaRatio).toFixed(4));

    return {
      department: dept,
      headcount,
      avgGross,
      avgMarketP25,
      avgMarketP50,
      avgMarketP75,
      avgCompaRatio,
      minCompaRatio,
      maxCompaRatio,
      equitySpread,
      retentionRiskCount: deptItems.filter((i) => i.zone === 'retention_risk').length,
      belowMidCount: deptItems.filter((i) => i.zone === 'below_mid').length,
      alignedCount: deptItems.filter((i) => i.zone === 'aligned').length,
      overBandCount: deptItems.filter((i) => i.zone === 'over_band').length,
      totalMonthlyGross,
      totalMonthlyEmployerCost,
      employees: deptItems,
    };
  });

  const headcount = analyzed.length;
  const orgAvgCompaRatio =
    headcount > 0
      ? Number(
          (analyzed.reduce((s, i) => s + i.compaRatio, 0) / headcount).toFixed(4)
        )
      : 0;

  return {
    departments,
    employees: analyzed,
    headcount,
    orgAvgCompaRatio,
    retentionRiskCount: analyzed.filter((i) => i.zone === 'retention_risk').length,
    belowMidCount: analyzed.filter((i) => i.zone === 'below_mid').length,
    alignedCount: analyzed.filter((i) => i.zone === 'aligned').length,
    overBandCount: analyzed.filter((i) => i.zone === 'over_band').length,
    totalMonthlyGross: analyzed.reduce((s, i) => s + i.employee.grossSalary, 0),
    totalMonthlyEmployerCost: analyzed.reduce((s, i) => s + i.currentEmployerCost, 0),
  };
}

export function simulateMeritBudget(
  employees: EmployeePayrollRecord[],
  input: MeritBudgetSimulationInput
): MeritBudgetSimulationResult {
  const baseMeritPct = Math.max(0, Math.min(30, input.baseMeritPct));
  const retentionBoostPct = Math.max(0, Math.min(30, input.retentionBoostPct));
  const overBandCapPct = Math.max(0, Math.min(15, input.overBandCapPct ?? 0));
  const annualBudgetCeilingVnd = Math.max(0, Math.round(input.annualBudgetCeilingVnd ?? 450_000_000));
  const deptAdj = input.departmentAdjustmentsPct ?? {};

  const analyzed = employees.map((emp) => analyzeEmployeeBand(emp));

  const rows: EmployeeMeritSimulationRow[] = analyzed.map((analysis) => {
    const deptDelta = deptAdj[analysis.employee.department] ?? 0;
    let appliedMeritPct = baseMeritPct + deptDelta;

    if (analysis.zone === 'retention_risk') {
      appliedMeritPct += retentionBoostPct;
    } else if (analysis.zone === 'over_band' && input.capOverBand) {
      appliedMeritPct = Math.min(appliedMeritPct, overBandCapPct);
    }

    appliedMeritPct = Number(Math.max(0, Math.min(40, appliedMeritPct)).toFixed(2));

    const grossRaiseMonthly = Math.round(
      (analysis.employee.grossSalary * appliedMeritPct) / 100
    );
    const newGrossSalary = analysis.employee.grossSalary + grossRaiseMonthly;
    const newCompaRatio = computeCompaRatio(newGrossSalary, analysis.benchmark.p50Gross);
    const newZone = classifyCompaRatio(newCompaRatio);

    const newPayroll = calculateGrossToNet({
      grossSalary: newGrossSalary,
      dependents: analysis.employee.dependents,
      region: analysis.employee.region,
      insuranceMode: analysis.employee.insuranceMode,
      customInsuranceBase: analysis.employee.customInsuranceBase,
    });

    const netGainMonthly = newPayroll.net2026 - analysis.currentNet2026;
    const employerCostDeltaMonthly =
      newPayroll.employer.totalEmployerCost - analysis.currentEmployerCost;
    const employerCostDeltaAnnual = employerCostDeltaMonthly * 12;

    return {
      analysis,
      appliedMeritPct,
      grossRaiseMonthly,
      newGrossSalary,
      newCompaRatio,
      newZone,
      oldNet2026: analysis.currentNet2026,
      newNet2026: newPayroll.net2026,
      netGainMonthly,
      oldEmployerCostMonthly: analysis.currentEmployerCost,
      newEmployerCostMonthly: newPayroll.employer.totalEmployerCost,
      employerCostDeltaMonthly,
      employerCostDeltaAnnual,
    };
  });

  const departmentRollups: DepartmentMeritRollup[] = DEPARTMENT_LIST.map((dept) => {
    const deptRows = rows.filter((r) => r.analysis.employee.department === dept);
    const headcount = deptRows.length;
    const monthlyGrossDelta = deptRows.reduce((s, r) => s + r.grossRaiseMonthly, 0);
    const monthlyEmployerCostDelta = deptRows.reduce((s, r) => s + r.employerCostDeltaMonthly, 0);
    const deptCurrentGross = deptRows.reduce((s, r) => s + r.analysis.employee.grossSalary, 0);

    return {
      department: dept,
      headcount,
      avgRaisePct:
        deptCurrentGross > 0
          ? Number(((monthlyGrossDelta / deptCurrentGross) * 100).toFixed(2))
          : 0,
      monthlyGrossDelta,
      annualGrossDelta: monthlyGrossDelta * 12,
      monthlyEmployerCostDelta,
      annualEmployerCostDelta: monthlyEmployerCostDelta * 12,
    };
  });

  const totalCurrentMonthlyGross = rows.reduce((s, r) => s + r.analysis.employee.grossSalary, 0);
  const totalNewMonthlyGross = rows.reduce((s, r) => s + r.newGrossSalary, 0);
  const monthlyGrossDelta = totalNewMonthlyGross - totalCurrentMonthlyGross;
  const annualGrossDelta = monthlyGrossDelta * 12;

  const totalCurrentMonthlyEmployerCost = rows.reduce(
    (s, r) => s + r.oldEmployerCostMonthly,
    0
  );
  const totalNewMonthlyEmployerCost = rows.reduce((s, r) => s + r.newEmployerCostMonthly, 0);
  const monthlyEmployerCostDelta =
    totalNewMonthlyEmployerCost - totalCurrentMonthlyEmployerCost;
  const annualEmployerCostDelta = monthlyEmployerCostDelta * 12;

  const effectiveAvgRaisePct =
    totalCurrentMonthlyGross > 0
      ? Number(((monthlyGrossDelta / totalCurrentMonthlyGross) * 100).toFixed(2))
      : 0;

  const retentionRiskBefore = rows.filter((r) => r.analysis.zone === 'retention_risk').length;
  const retentionRiskAfter = rows.filter((r) => r.newZone === 'retention_risk').length;
  const overBandBefore = rows.filter((r) => r.analysis.zone === 'over_band').length;
  const overBandAfter = rows.filter((r) => r.newZone === 'over_band').length;

  const budgetUtilizationPct =
    annualBudgetCeilingVnd > 0
      ? Number(((annualEmployerCostDelta / annualBudgetCeilingVnd) * 100).toFixed(1))
      : 0;

  return {
    rows,
    departmentRollups,
    headcount: rows.length,
    totalCurrentMonthlyGross,
    totalNewMonthlyGross,
    monthlyGrossDelta,
    annualGrossDelta,
    totalCurrentMonthlyEmployerCost,
    totalNewMonthlyEmployerCost,
    monthlyEmployerCostDelta,
    annualEmployerCostDelta,
    effectiveAvgRaisePct,
    retentionRiskBefore,
    retentionRiskAfter,
    retentionRisksResolved: Math.max(0, retentionRiskBefore - retentionRiskAfter),
    overBandBefore,
    overBandAfter,
    annualBudgetCeilingVnd,
    budgetUtilizationPct,
    isOverBudget: annualBudgetCeilingVnd > 0 && annualEmployerCostDelta > annualBudgetCeilingVnd,
  };
}
