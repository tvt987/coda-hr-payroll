import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PAYROLL_EMPLOYEES,
  DEPARTMENT_LIST,
  type EmployeePayrollRecord,
} from './payroll2026';
import {
  COMPA_BELOW_MID_THRESHOLD,
  COMPA_OVER_BAND_THRESHOLD,
  COMPA_RETENTION_RISK_THRESHOLD,
  MARKET_SALARY_BANDS_2026,
  analyzeEmployeeBand,
  classifyCompaRatio,
  computeCompaRatio,
  computeOrgSalaryBandReport,
  computeRangePenetrationPct,
  getMarketBand,
  inferSeniorityLevel,
  simulateMeritBudget,
} from './salaryBandEngine';
import {
  DEFAULT_CANDIDATES,
  modelCandidateOffer,
  moveCandidateToStage,
  updateCandidateOffer,
  validateStageTransition,
} from './ats';

describe('Organization Salary Band & Equity Heatmap Engine (2026 Vietnam Market)', () => {
  it('defines P25 < P50 < P75 benchmarks across all 4 departments and 4 seniority levels', () => {
    expect(MARKET_SALARY_BANDS_2026).toHaveLength(16);
    for (const dept of DEPARTMENT_LIST) {
      const deptBands = MARKET_SALARY_BANDS_2026.filter((b) => b.department === dept);
      expect(deptBands).toHaveLength(4);
      for (const band of deptBands) {
        expect(band.bandMinGross).toBeLessThanOrEqual(band.p25Gross);
        expect(band.p25Gross).toBeLessThan(band.p50Gross);
        expect(band.p50Gross).toBeLessThan(band.p75Gross);
        expect(band.p75Gross).toBeLessThanOrEqual(band.bandMaxGross);
      }
    }
  });

  it('infers seniority levels accurately from enterprise job titles', () => {
    expect(inferSeniorityLevel('Principal .NET Architect')).toBe('L6_DIRECTOR');
    expect(inferSeniorityLevel('Enterprise Sales Director')).toBe('L6_DIRECTOR');
    expect(inferSeniorityLevel('Staff Frontend Lead')).toBe('L5_LEAD');
    expect(inferSeniorityLevel('Lead HRIS Product Manager')).toBe('L5_LEAD');
    expect(inferSeniorityLevel('Senior Product Designer')).toBe('L4_SENIOR');
    expect(inferSeniorityLevel('Regional Operations Manager')).toBe('L4_SENIOR');
    expect(inferSeniorityLevel('B2B Account Executive')).toBe('L3_MID');
  });

  it('retrieves exact market salary bands by department and seniority', () => {
    const engL5 = getMarketBand('Engineering', 'L5_LEAD');
    expect(engL5.department).toBe('Engineering');
    expect(engL5.p25Gross).toBe(56_000_000);
    expect(engL5.p50Gross).toBe(68_000_000);
    expect(engL5.p75Gross).toBe(80_000_000);

    const opsL4 = getMarketBand('Operations', 'L4_SENIOR');
    expect(opsL4.p50Gross).toBe(41_000_000);
  });

  it('classifies compa-ratio outliers strictly at < 0.85 retention risk and > 1.15 over-band', () => {
    expect(COMPA_RETENTION_RISK_THRESHOLD).toBe(0.85);
    expect(COMPA_BELOW_MID_THRESHOLD).toBe(0.95);
    expect(COMPA_OVER_BAND_THRESHOLD).toBe(1.15);

    expect(classifyCompaRatio(0.79)).toBe('retention_risk');
    expect(classifyCompaRatio(0.8499)).toBe('retention_risk');
    expect(classifyCompaRatio(0.85)).toBe('below_mid');
    expect(classifyCompaRatio(0.9499)).toBe('below_mid');
    expect(classifyCompaRatio(0.95)).toBe('aligned');
    expect(classifyCompaRatio(1.0)).toBe('aligned');
    expect(classifyCompaRatio(1.15)).toBe('aligned');
    expect(classifyCompaRatio(1.1501)).toBe('over_band');
    expect(classifyCompaRatio(1.28)).toBe('over_band');
  });

  it('computes exact compa-ratio and range penetration percentages', () => {
    expect(computeCompaRatio(50_000_000, 50_000_000)).toBe(1);
    expect(computeCompaRatio(40_000_000, 50_000_000)).toBe(0.8);
    expect(computeCompaRatio(60_000_000, 0)).toBe(0);

    expect(computeRangePenetrationPct(40_000_000, 40_000_000, 60_000_000)).toBe(0);
    expect(computeRangePenetrationPct(50_000_000, 40_000_000, 60_000_000)).toBe(50);
    expect(computeRangePenetrationPct(60_000_000, 40_000_000, 60_000_000)).toBe(100);
    expect(computeRangePenetrationPct(70_000_000, 40_000_000, 60_000_000)).toBe(150);
  });

  it('flags retention-risk (<0.85) and over-band (>1.15) outliers across default company roster', () => {
    const report = computeOrgSalaryBandReport(DEFAULT_PAYROLL_EMPLOYEES);
    expect(report.headcount).toBe(8);
    expect(report.departments).toHaveLength(4);
    expect(report.retentionRiskCount).toBe(2); // emp-04 (0.8235) & emp-07 (0.7927)
    expect(report.overBandCount).toBe(2); // emp-01 (1.1892) & emp-03 (1.1935)
    expect(
      report.retentionRiskCount +
        report.belowMidCount +
        report.alignedCount +
        report.overBandCount
    ).toBe(report.headcount);
  });

  it('maintains strict department-to-organization aggregation invariants', () => {
    const report = computeOrgSalaryBandReport(DEFAULT_PAYROLL_EMPLOYEES);
    const deptHeadcountSum = report.departments.reduce((s, d) => s + d.headcount, 0);
    const deptGrossSum = report.departments.reduce((s, d) => s + d.totalMonthlyGross, 0);
    const deptCostSum = report.departments.reduce((s, d) => s + d.totalMonthlyEmployerCost, 0);
    const deptRetentionSum = report.departments.reduce((s, d) => s + d.retentionRiskCount, 0);
    const deptOverBandSum = report.departments.reduce((s, d) => s + d.overBandCount, 0);

    expect(deptHeadcountSum).toBe(report.headcount);
    expect(deptGrossSum).toBe(report.totalMonthlyGross);
    expect(deptCostSum).toBe(report.totalMonthlyEmployerCost);
    expect(deptRetentionSum).toBe(report.retentionRiskCount);
    expect(deptOverBandSum).toBe(report.overBandCount);

    for (const dept of report.departments) {
      expect(dept.equitySpread).toBeCloseTo(dept.maxCompaRatio - dept.minCompaRatio, 4);
      expect(dept.avgGross).toBe(Math.round(dept.totalMonthlyGross / dept.headcount));
    }
  });

  it('handles empty organization roster cleanly without NaN or divide-by-zero', () => {
    const empty = computeOrgSalaryBandReport([]);
    expect(empty.headcount).toBe(0);
    expect(empty.orgAvgCompaRatio).toBe(0);
    expect(empty.totalMonthlyGross).toBe(0);
    expect(empty.departments).toHaveLength(4);
    for (const dept of empty.departments) {
      expect(dept.headcount).toBe(0);
      expect(dept.avgCompaRatio).toBe(0);
      expect(Number.isNaN(dept.avgCompaRatio)).toBe(false);
    }
  });

  it('supports explicit seniority override in analyzeEmployeeBand', () => {
    const emp = DEFAULT_PAYROLL_EMPLOYEES[3]; // Phạm Thảo Vy, 42M Product
    const asSenior = analyzeEmployeeBand(emp, 'L4_SENIOR');
    const asMid = analyzeEmployeeBand(emp, 'L3_MID');
    expect(asSenior.zone).toBe('retention_risk');
    expect(asMid.zone).toBe('over_band');
    expect(asMid.compaRatio).toBeGreaterThan(asSenior.compaRatio);
  });

  it('simulates zero merit raise with exact 0 VND gross and employer cost delta', () => {
    const sim = simulateMeritBudget(DEFAULT_PAYROLL_EMPLOYEES, {
      baseMeritPct: 0,
      retentionBoostPct: 0,
      capOverBand: true,
    });
    expect(sim.monthlyGrossDelta).toBe(0);
    expect(sim.annualGrossDelta).toBe(0);
    expect(sim.monthlyEmployerCostDelta).toBe(0);
    expect(sim.annualEmployerCostDelta).toBe(0);
    expect(sim.effectiveAvgRaisePct).toBe(0);
    expect(sim.retentionRisksResolved).toBe(0);
  });

  it('applies extra retention catch-up boost to <0.85 outliers and resolves retention risk', () => {
    const sim = simulateMeritBudget(DEFAULT_PAYROLL_EMPLOYEES, {
      baseMeritPct: 5,
      retentionBoostPct: 6,
      capOverBand: true,
      overBandCapPct: 0,
    });

    expect(sim.retentionRiskBefore).toBe(2);
    expect(sim.retentionRiskAfter).toBe(0);
    expect(sim.retentionRisksResolved).toBe(2);

    const emp07 = sim.rows.find((r) => r.analysis.employee.id === 'emp-07');
    expect(emp07?.appliedMeritPct).toBe(11);
    expect(emp07?.newCompaRatio).toBeGreaterThanOrEqual(0.85);
    expect(emp07?.netGainMonthly).toBeGreaterThan(0);
  });

  it('caps over-band (>1.15) employees when capOverBand is enabled vs uncapped when disabled', () => {
    const capped = simulateMeritBudget(DEFAULT_PAYROLL_EMPLOYEES, {
      baseMeritPct: 7,
      retentionBoostPct: 4,
      capOverBand: true,
      overBandCapPct: 1,
    });
    const uncapped = simulateMeritBudget(DEFAULT_PAYROLL_EMPLOYEES, {
      baseMeritPct: 7,
      retentionBoostPct: 4,
      capOverBand: false,
    });

    const emp01Capped = capped.rows.find((r) => r.analysis.employee.id === 'emp-01');
    const emp01Uncapped = uncapped.rows.find((r) => r.analysis.employee.id === 'emp-01');

    expect(emp01Capped?.appliedMeritPct).toBe(1);
    expect(emp01Uncapped?.appliedMeritPct).toBe(7);
    expect(uncapped.annualEmployerCostDelta).toBeGreaterThan(capped.annualEmployerCostDelta);
  });

  it('computes exact 2026 employer cost delta including 23.5% statutory contributions below 50.6M cap', () => {
    const singleJunior: EmployeePayrollRecord[] = [
      {
        id: 'emp-cap-check',
        code: 'CHR-0900',
        fullName: 'Test Engineer',
        title: 'Software Engineer',
        department: 'Engineering',
        region: 'I',
        grossSalary: 30_000_000,
        dependents: 0,
        insuranceMode: 'full',
        bankLast4: '1111',
      },
    ];

    const sim = simulateMeritBudget(singleJunior, {
      baseMeritPct: 10,
      retentionBoostPct: 0,
      capOverBand: false,
    });

    // 30M -> 33M (+3M gross); both below 50.6M cap so employer contrib rises by exact 23.5% of 3M = 705,000
    expect(sim.monthlyGrossDelta).toBe(3_000_000);
    expect(sim.monthlyEmployerCostDelta).toBe(3_705_000);
    expect(sim.annualEmployerCostDelta).toBe(3_705_000 * 12);
  });

  it('respects BHXH/BHYT 50.6M ceiling in employer cost delta for high-salary raises', () => {
    const highEarner: EmployeePayrollRecord[] = [
      {
        id: 'emp-high-check',
        code: 'CHR-0901',
        fullName: 'Principal Lead',
        title: 'Principal Engineer',
        department: 'Engineering',
        region: 'I',
        grossSalary: 110_000_000, // already above both 50.6M BHXH/BHYT and 106.2M Region I BHTN ceilings
        dependents: 0,
        insuranceMode: 'full',
        bankLast4: '2222',
      },
    ];

    const sim = simulateMeritBudget(highEarner, {
      baseMeritPct: 10,
      retentionBoostPct: 0,
      capOverBand: false,
    });

    // Since already above all statutory caps, employer delta equals exact gross raise (+11M)
    expect(sim.monthlyGrossDelta).toBe(11_000_000);
    expect(sim.monthlyEmployerCostDelta).toBe(11_000_000);
  });

  it('applies per-department merit adjustments and rolls up department spend accurately', () => {
    const sim = simulateMeritBudget(DEFAULT_PAYROLL_EMPLOYEES, {
      baseMeritPct: 5,
      retentionBoostPct: 0,
      capOverBand: false,
      departmentAdjustmentsPct: {
        Engineering: 3,
        Sales: -2,
      },
    });

    const engRollup = sim.departmentRollups.find((d) => d.department === 'Engineering')!;
    const salesRollup = sim.departmentRollups.find((d) => d.department === 'Sales')!;
    expect(engRollup.avgRaisePct).toBe(8);
    expect(salesRollup.avgRaisePct).toBe(3);

    const rollupAnnualSum = sim.departmentRollups.reduce((s, d) => s + d.annualEmployerCostDelta, 0);
    expect(rollupAnnualSum).toBe(sim.annualEmployerCostDelta);
  });

  it('detects over-budget merit plans against annual budget ceiling', () => {
    const tight = simulateMeritBudget(DEFAULT_PAYROLL_EMPLOYEES, {
      baseMeritPct: 12,
      retentionBoostPct: 6,
      capOverBand: false,
      annualBudgetCeilingVnd: 200_000_000,
    });
    expect(tight.isOverBudget).toBe(true);
    expect(tight.budgetUtilizationPct).toBeGreaterThan(100);

    const comfortable = simulateMeritBudget(DEFAULT_PAYROLL_EMPLOYEES, {
      baseMeritPct: 4,
      retentionBoostPct: 3,
      capOverBand: true,
      annualBudgetCeilingVnd: 500_000_000,
    });
    expect(comfortable.isOverBudget).toBe(false);
    expect(comfortable.budgetUtilizationPct).toBeLessThan(100);
  });
});

describe('ATS v3.0 Drag-Drop Stage Transitions & Offer Gross↔Net 2026 Modeler', () => {
  it('moves candidate directly to any target stage via moveCandidateToStage', () => {
    const updated = moveCandidateToStage(DEFAULT_CANDIDATES, 'cand-05', 'offer_extended');
    const cand = updated.find((c) => c.id === 'cand-05');
    expect(cand?.stage).toBe('offer_extended');
    // Unchanged candidate stays intact
    expect(updated.find((c) => c.id === 'cand-01')?.stage).toBe('system_design');
  });

  it('enforces strict ATS stage transition validation rules', () => {
    expect(validateStageTransition('applied', 'tech_screen').allowed).toBe(true);
    expect(validateStageTransition('tech_screen', 'system_design').allowed).toBe(true);
    expect(validateStageTransition('system_design', 'offer_extended').allowed).toBe(true);
    expect(validateStageTransition('offer_extended', 'hired').allowed).toBe(true);
    // Rejects skipping stages, self-transitions, and regressing out of Hired
    expect(validateStageTransition('applied', 'hired').allowed).toBe(false);
    expect(validateStageTransition('applied', 'offer_extended').allowed).toBe(false);
    expect(validateStageTransition('tech_screen', 'tech_screen').allowed).toBe(false);
    expect(validateStageTransition('hired', 'offer_extended').allowed).toBe(false);
  });

  it('models candidate Gross -> Net offer with exact 2026 Law 109/2025 Net and 23.5% Employer Cost', () => {
    const offer = modelCandidateOffer({
      mode: 'gross_to_net',
      amountVnd: 60_000_000,
      dependents: 1,
      region: 'I',
      signingBonusVnd: 20_000_000,
      includeThirteenthMonth: true,
      salaryBand: { minGross: 55_000_000, maxGross: 70_000_000 },
    });

    expect(offer.payroll.grossSalary).toBe(60_000_000);
    expect(offer.payroll.net2026).toBeGreaterThan(offer.payroll.net2025);
    expect(offer.bandValidation.status).toBe('within');
    expect(offer.monthlyEmployerCost).toBe(offer.payroll.employer.totalEmployerCost);
    expect(offer.annualTotalEmployerCost).toBe(
      offer.monthlyEmployerCost * 12 + 60_000_000 + 20_000_000
    );
    expect(offer.annualCandidateNetEstimate).toBeGreaterThan(offer.payroll.net2026 * 12);
  });

  it('models candidate Net -> Gross offer via inverse solver within <= 1 VND accuracy', () => {
    const offer = modelCandidateOffer({
      mode: 'net_to_gross',
      amountVnd: 50_000_000,
      dependents: 2,
      region: 'I',
      includeThirteenthMonth: false,
      salaryBand: { minGross: 50_000_000, maxGross: 65_000_000 },
    });

    expect(Math.abs(offer.payroll.net2026 - 50_000_000)).toBeLessThanOrEqual(1);
    expect(offer.payroll.grossSalary).toBeGreaterThan(50_000_000);
    expect(offer.annualTotalEmployerCost).toBe(offer.monthlyEmployerCost * 12);
  });

  it('updates candidate offer gross, region, stage, and notes cleanly via updateCandidateOffer', () => {
    const next = updateCandidateOffer(DEFAULT_CANDIDATES, 'cand-01', {
      expectedGross: 68_000_000,
      region: 'II',
      stage: 'offer_extended',
      notes: 'Approved final 2026 offer package.',
    });

    const updated = next.find((c) => c.id === 'cand-01')!;
    expect(updated.expectedGross).toBe(68_000_000);
    expect(updated.region).toBe('II');
    expect(updated.stage).toBe('offer_extended');
    expect(updated.notes).toBe('Approved final 2026 offer package.');
  });
});
