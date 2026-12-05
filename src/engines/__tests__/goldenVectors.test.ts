import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  BHXH_BHYT_CEILING_2026,
  EMPLOYEE_INSURANCE_RATES,
  EMPLOYER_INSURANCE_RATES,
  LAW_2026_DEPENDENT_DEDUCTION,
  LAW_2026_SELF_DEDUCTION,
  LEGACY_2025_DEPENDENT_DEDUCTION,
  LEGACY_2025_SELF_DEDUCTION,
  PIT_BRACKETS_2026,
  REGIONAL_MIN_WAGE_2026,
  calculateGrossToNet,
  calculateProgressivePit,
  getBhtnCeiling,
  solveNetToGrossDetailed,
  type RegionCode,
} from '../payroll2026';

interface GoldenVectorsFile {
  schemaVersion: string;
  constants: {
    personalDeduction2026: number;
    dependentDeduction2026: number;
    legacyPersonalDeduction2025: number;
    legacyDependentDeduction2025: number;
    bhxhBhytCeiling2026: number;
    employeeRates: { bhxh: number; bhyt: number; bhtn: number; total: number };
    employerRates: { bhxh: number; bhyt: number; bhtn: number; unionFee: number; total: number };
    regionalMinWages2026: Record<RegionCode, number>;
    bhtnCeilings2026: Record<RegionCode, number>;
    pitBrackets2026: Array<{ level: number; min: number; max: number | null; rate: number }>;
  };
  progressivePit2026Vectors: Array<{ taxableIncome: number; expectedTax: number }>;
  grossToNetVectors: Array<{
    id: string;
    grossSalary: number;
    dependents: number;
    region: RegionCode;
    expected: {
      bhxhBase: number;
      bhtnBase: number;
      empBhxh: number;
      empBhyt: number;
      empBhtn: number;
      empInsuranceTotal: number;
      incomeBeforeTax: number;
      taxableIncome2026: number;
      pit2026: number;
      net2026: number;
      taxableIncome2025: number;
      pit2025: number;
      net2025: number;
      monthlyTaxSaving: number;
      annualTaxSaving: number;
      erBhxh: number;
      erBhyt: number;
      erBhtn: number;
      erUnionFee: number;
      erTotalContributions: number;
      erTotalEmployerCost: number;
    };
  }>;
  netToGrossVectors: Array<{
    id: string;
    targetNet: number;
    dependents: number;
    region: RegionCode;
    maxIterations: number;
    maxResidualVnd: number;
  }>;
  pitDominanceCurve: {
    minGross: number;
    maxGross: number;
    stepGross: number;
    dependentsList: number[];
    regions: RegionCode[];
  };
}

const goldenPath = resolve(__dirname, '../../../tests/golden_vectors.json');
const golden: GoldenVectorsFile = JSON.parse(readFileSync(goldenPath, 'utf-8')) as GoldenVectorsFile;

describe('Shared tests/golden_vectors.json Cross-Language Parity (TypeScript)', () => {
  it('verifies Law 109/2025 & Decree 293/2025 statutory constants, 5-tier PIT, and dual ceilings', () => {
    const c = golden.constants;
    expect(LAW_2026_SELF_DEDUCTION).toBe(c.personalDeduction2026);
    expect(LAW_2026_DEPENDENT_DEDUCTION).toBe(c.dependentDeduction2026);
    expect(LEGACY_2025_SELF_DEDUCTION).toBe(c.legacyPersonalDeduction2025);
    expect(LEGACY_2025_DEPENDENT_DEDUCTION).toBe(c.legacyDependentDeduction2025);
    expect(BHXH_BHYT_CEILING_2026).toBe(c.bhxhBhytCeiling2026);

    expect(EMPLOYEE_INSURANCE_RATES.bhxh).toBe(c.employeeRates.bhxh);
    expect(EMPLOYEE_INSURANCE_RATES.bhyt).toBe(c.employeeRates.bhyt);
    expect(EMPLOYEE_INSURANCE_RATES.bhtn).toBe(c.employeeRates.bhtn);

    expect(EMPLOYER_INSURANCE_RATES.bhxh).toBe(c.employerRates.bhxh);
    expect(EMPLOYER_INSURANCE_RATES.bhyt).toBe(c.employerRates.bhyt);
    expect(EMPLOYER_INSURANCE_RATES.bhtn).toBe(c.employerRates.bhtn);
    expect(EMPLOYER_INSURANCE_RATES.unionFee).toBe(c.employerRates.unionFee);
    const totalErRate =
      EMPLOYER_INSURANCE_RATES.bhxh +
      EMPLOYER_INSURANCE_RATES.bhyt +
      EMPLOYER_INSURANCE_RATES.bhtn +
      EMPLOYER_INSURANCE_RATES.unionFee;
    expect(totalErRate).toBeCloseTo(c.employerRates.total, 6);

    for (const region of ['I', 'II', 'III', 'IV'] as const) {
      expect(REGIONAL_MIN_WAGE_2026[region]).toBe(c.regionalMinWages2026[region]);
      expect(getBhtnCeiling(region)).toBe(c.bhtnCeilings2026[region]);
    }

    expect(PIT_BRACKETS_2026).toEqual(c.pitBrackets2026);
  });

  it('matches all 5-tier progressive PIT boundary vectors to the exact VND integer', () => {
    for (const vec of golden.progressivePit2026Vectors) {
      const calc = calculateProgressivePit(vec.taxableIncome, PIT_BRACKETS_2026);
      expect(calc.totalTax).toBe(vec.expectedTax);
    }
  });

  it('matches every Gross -> Net & 23.5% Employer Ledger golden vector bit-for-bit', () => {
    for (const vec of golden.grossToNetVectors) {
      const res = calculateGrossToNet({
        grossSalary: vec.grossSalary,
        dependents: vec.dependents,
        region: vec.region,
      });
      const e = vec.expected;
      expect(res.employeeInsurance.bhxhBase, vec.id).toBe(e.bhxhBase);
      expect(res.employeeInsurance.bhtnBase, vec.id).toBe(e.bhtnBase);
      expect(res.employeeInsurance.bhxh, vec.id).toBe(e.empBhxh);
      expect(res.employeeInsurance.bhyt, vec.id).toBe(e.empBhyt);
      expect(res.employeeInsurance.bhtn, vec.id).toBe(e.empBhtn);
      expect(res.employeeInsurance.total, vec.id).toBe(e.empInsuranceTotal);
      expect(res.incomeBeforeTax, vec.id).toBe(e.incomeBeforeTax);
      expect(res.taxableIncome2026, vec.id).toBe(e.taxableIncome2026);
      expect(res.pit2026, vec.id).toBe(e.pit2026);
      expect(res.net2026, vec.id).toBe(e.net2026);
      expect(res.taxableIncome2025, vec.id).toBe(e.taxableIncome2025);
      expect(res.pit2025, vec.id).toBe(e.pit2025);
      expect(res.net2025, vec.id).toBe(e.net2025);
      expect(res.monthlyTaxSaving, vec.id).toBe(e.monthlyTaxSaving);
      expect(res.annualTaxSaving, vec.id).toBe(e.annualTaxSaving);
      expect(res.employer.bhxh, vec.id).toBe(e.erBhxh);
      expect(res.employer.bhyt, vec.id).toBe(e.erBhyt);
      expect(res.employer.bhtn, vec.id).toBe(e.erBhtn);
      expect(res.employer.unionFee, vec.id).toBe(e.erUnionFee);
      expect(res.employer.totalContributions, vec.id).toBe(e.erTotalContributions);
      expect(res.employer.totalEmployerCost, vec.id).toBe(e.erTotalEmployerCost);
    }
  });

  it('converges Net -> Gross binary search in <= 32 iterations with <= 1 VND residual', () => {
    for (const vec of golden.netToGrossVectors) {
      const diag = solveNetToGrossDetailed(vec.targetNet, {
        dependents: vec.dependents,
        region: vec.region,
      });
      expect(diag.iterations, vec.id).toBeGreaterThan(0);
      expect(diag.iterations, vec.id).toBeLessThanOrEqual(vec.maxIterations);
      expect(diag.residualVnd, vec.id).toBeLessThanOrEqual(vec.maxResidualVnd);
      expect(Math.abs(diag.result.net2026 - vec.targetNet), vec.id).toBeLessThanOrEqual(
        vec.maxResidualVnd
      );
    }
  });

  it('enforces pit2026 <= pit2025 across the full 10M..200M multi-region curve', () => {
    const { minGross, maxGross, stepGross, dependentsList, regions } = golden.pitDominanceCurve;
    for (let gross = minGross; gross <= maxGross; gross += stepGross) {
      for (const deps of dependentsList) {
        for (const region of regions) {
          const res = calculateGrossToNet({ grossSalary: gross, dependents: deps, region });
          expect(res.pit2026).toBeLessThanOrEqual(res.pit2025);
          expect(res.net2026).toBeGreaterThanOrEqual(res.net2025);
        }
      }
    }
  });
});
