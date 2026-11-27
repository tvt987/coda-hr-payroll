import {
  LAW_2026_DEPENDENT_DEDUCTION,
  LAW_2026_SELF_DEDUCTION,
  LEGACY_2025_DEPENDENT_DEDUCTION,
  LEGACY_2025_SELF_DEDUCTION,
  PIT_BRACKETS_2025,
  PIT_BRACKETS_2026,
  calculateGrossToNet,
  calculateProgressivePit,
  type PitBracket,
  type PitBracketSlice,
  type RegionCode,
} from './payroll2026';

export type WithholdingMode =
  | 'monthly_salary_only'
  | 'bonus_withheld_10pct'
  | 'december_progressive_spike'
  | 'manual';

export type FinalizationStatus = 'refund' | 'additional_due' | 'settled';

export interface AnnualPitFinalizationInput {
  monthlyGross: number;
  monthsWorked?: number;
  thirteenthMonthBonus: number;
  performanceBonus: number;
  annualNonTaxableAllowance?: number;
  dependents: number;
  dependentEligibleMonths?: number;
  region: RegionCode;
  insuranceMode?: 'full' | 'custom';
  customInsuranceBase?: number;
  withholdingMode?: WithholdingMode;
  manualAlreadyWithheldTax?: number;
}

export interface AnnualPitFinalizationResult {
  monthsWorked: number;
  monthlyGross: number;
  totalRegularSalary: number;
  thirteenthMonthBonus: number;
  performanceBonus: number;
  totalBonuses: number;
  totalAnnualGross: number;
  annualNonTaxableAllowance: number;
  monthlyEmployeeInsurance: number;
  totalAnnualEmployeeInsurance: number;
  annualIncomeBeforeDeductions: number;

  // 2026 Law No. 109/2025/QH15 Annual Finalization
  annualSelfDeduction2026: number;
  dependentEligibleMonths: number;
  annualDependentDeduction2026: number;
  totalAnnualDeductions2026: number;
  annualTaxableIncome2026: number;
  finalAnnualPit2026: number;
  annualPit2026Breakdown: PitBracketSlice[];
  effectiveAnnualTaxRate2026: number;

  // Legacy 2025 Comparison
  annualSelfDeduction2025: number;
  annualDependentDeduction2025: number;
  totalAnnualDeductions2025: number;
  annualTaxableIncome2025: number;
  finalAnnualPit2025: number;
  annualPitSavingsVs2025: number;
  savingPercentVs2025: number;

  // Withholding & Final Settlement (Refund vs Additional Tax Due)
  withholdingMode: WithholdingMode;
  estimatedMonthlyPitWithheld: number;
  estimatedBonusPitWithheld: number;
  alreadyWithheldTax: number;
  taxDelta: number; // positive => additional tax due; negative => tax refund
  status: FinalizationStatus;
  refundAmount: number;
  additionalTaxDue: number;

  // 13th-Month & Performance Bonus Net Analysis
  incrementalTaxOnBonuses2026: number;
  netBonusTakeHome2026: number;
  effectiveBonusTaxRate2026: number;
  totalAnnualNetTakeHome2026: number;
}

// ============================================================================
// ANNUAL STATUTORY CONSTANTS — LAW NO. 109/2025/QH15 (12-MONTH SCHEDULE)
// ============================================================================

export const ANNUAL_SELF_DEDUCTION_2026 = LAW_2026_SELF_DEDUCTION * 12; // 186,000,000 VND
export const ANNUAL_DEPENDENT_DEDUCTION_2026 = LAW_2026_DEPENDENT_DEDUCTION * 12; // 74,400,000 VND

export const ANNUAL_SELF_DEDUCTION_2025 = LEGACY_2025_SELF_DEDUCTION * 12; // 132,000,000 VND
export const ANNUAL_DEPENDENT_DEDUCTION_2025 = LEGACY_2025_DEPENDENT_DEDUCTION * 12; // 52,800,000 VND

export const ANNUAL_PIT_BRACKETS_2026: readonly PitBracket[] = PIT_BRACKETS_2026.map((b) => ({
  level: b.level,
  min: b.min * 12,
  max: b.max === null ? null : b.max * 12,
  rate: b.rate,
}));

export const ANNUAL_PIT_BRACKETS_2025: readonly PitBracket[] = PIT_BRACKETS_2025.map((b) => ({
  level: b.level,
  min: b.min * 12,
  max: b.max === null ? null : b.max * 12,
  rate: b.rate,
}));

/**
 * Calculates full-year Vietnam Personal Income Tax Finalization (Quyet toan thue TNCN cuoi nam)
 * under Law No. 109/2025/QH15 (5 progressive tiers, 15.5M self / 6.2M dependent per month),
 * accurately modeling 13th-month Tet bonus, KPI/performance bonus, monthly withholding,
 * and exact Tax Refund vs Additional Tax Due.
 */
export function calculateAnnualPitFinalization(
  input: AnnualPitFinalizationInput
): AnnualPitFinalizationResult {
  const monthlyGross = Math.max(0, Math.round(input.monthlyGross));
  const monthsWorked = Math.max(1, Math.min(12, Math.round(input.monthsWorked ?? 12)));
  const thirteenthMonthBonus = Math.max(0, Math.round(input.thirteenthMonthBonus));
  const performanceBonus = Math.max(0, Math.round(input.performanceBonus));
  const annualNonTaxableAllowance = Math.max(0, Math.round(input.annualNonTaxableAllowance ?? 0));
  const dependents = Math.max(0, Math.floor(input.dependents));
  const dependentEligibleMonths = Math.max(
    0,
    Math.min(12, Math.round(input.dependentEligibleMonths ?? 12))
  );
  const withholdingMode: WithholdingMode = input.withholdingMode ?? 'monthly_salary_only';

  const totalRegularSalary = monthlyGross * monthsWorked;
  const totalBonuses = thirteenthMonthBonus + performanceBonus;
  const totalAnnualGross = totalRegularSalary + totalBonuses;

  // Statutory BHXH/BHYT/BHTN applies only to contractual monthly salary, not 13th-month/KPI bonuses.
  const regularMonthCalc = calculateGrossToNet({
    grossSalary: monthlyGross,
    dependents,
    region: input.region,
    insuranceMode: input.insuranceMode,
    customInsuranceBase: input.customInsuranceBase,
    nonTaxableAllowance: Math.round(annualNonTaxableAllowance / 12),
  });

  const monthlyEmployeeInsurance = regularMonthCalc.employeeInsurance.total;
  const totalAnnualEmployeeInsurance = monthlyEmployeeInsurance * monthsWorked;

  const annualIncomeBeforeDeductions = Math.max(
    0,
    totalAnnualGross - totalAnnualEmployeeInsurance - annualNonTaxableAllowance
  );

  // Resident taxpayer is entitled to full 12 months of personal self-deduction regardless of months worked.
  const annualSelfDeduction2026 = ANNUAL_SELF_DEDUCTION_2026;
  const annualDependentDeduction2026 =
    dependents * LAW_2026_DEPENDENT_DEDUCTION * dependentEligibleMonths;
  const totalAnnualDeductions2026 = annualSelfDeduction2026 + annualDependentDeduction2026;

  const annualTaxableIncome2026 = Math.max(
    0,
    annualIncomeBeforeDeductions - totalAnnualDeductions2026
  );
  const pit2026Calc = calculateProgressivePit(annualTaxableIncome2026, ANNUAL_PIT_BRACKETS_2026);
  const finalAnnualPit2026 = pit2026Calc.totalTax;

  // Compare against Legacy 2025 Law (7 tiers, 11M / 4.4M)
  const annualSelfDeduction2025 = ANNUAL_SELF_DEDUCTION_2025;
  const annualDependentDeduction2025 =
    dependents * LEGACY_2025_DEPENDENT_DEDUCTION * dependentEligibleMonths;
  const totalAnnualDeductions2025 = annualSelfDeduction2025 + annualDependentDeduction2025;
  const annualTaxableIncome2025 = Math.max(
    0,
    annualIncomeBeforeDeductions - totalAnnualDeductions2025
  );
  const pit2025Calc = calculateProgressivePit(annualTaxableIncome2025, ANNUAL_PIT_BRACKETS_2025);
  const finalAnnualPit2025 = pit2025Calc.totalTax;
  const annualPitSavingsVs2025 = Math.max(0, finalAnnualPit2025 - finalAnnualPit2026);
  const savingPercentVs2025 =
    finalAnnualPit2025 > 0 ? (annualPitSavingsVs2025 / finalAnnualPit2025) * 100 : 0;

  // Incremental tax caused specifically by 13th-month + performance bonuses
  const annualTaxableWithoutBonuses = Math.max(
    0,
    totalRegularSalary -
      totalAnnualEmployeeInsurance -
      annualNonTaxableAllowance -
      totalAnnualDeductions2026
  );
  const pitWithoutBonuses = calculateProgressivePit(
    annualTaxableWithoutBonuses,
    ANNUAL_PIT_BRACKETS_2026
  ).totalTax;
  const incrementalTaxOnBonuses2026 = Math.max(0, finalAnnualPit2026 - pitWithoutBonuses);
  const netBonusTakeHome2026 = Math.max(0, totalBonuses - incrementalTaxOnBonuses2026);
  const effectiveBonusTaxRate2026 =
    totalBonuses > 0 ? (incrementalTaxOnBonuses2026 / totalBonuses) * 100 : 0;

  // Calculate already-withheld tax across the year depending on corporate withholding practice
  const estimatedMonthlyPitWithheld = regularMonthCalc.pit2026 * monthsWorked;
  let estimatedBonusPitWithheld = 0;

  if (withholdingMode === 'bonus_withheld_10pct') {
    estimatedBonusPitWithheld = Math.round(totalBonuses * 0.1);
  } else if (withholdingMode === 'december_progressive_spike' && totalBonuses > 0) {
    // Common Vietnam corporate scenario: bonuses are paid with December payroll, spiking that month
    // into higher progressive brackets before annualization smooths the tax curve.
    const decRegularTaxable = regularMonthCalc.taxableIncome2026;
    const decCombinedTaxable = Math.max(
      0,
      monthlyGross +
        totalBonuses -
        monthlyEmployeeInsurance -
        Math.round(annualNonTaxableAllowance / 12) -
        (LAW_2026_SELF_DEDUCTION + dependents * LAW_2026_DEPENDENT_DEDUCTION)
    );
    const decRegularPit = calculateProgressivePit(decRegularTaxable, PIT_BRACKETS_2026).totalTax;
    const decCombinedPit = calculateProgressivePit(decCombinedTaxable, PIT_BRACKETS_2026).totalTax;
    estimatedBonusPitWithheld = Math.max(0, decCombinedPit - decRegularPit);
  }

  const alreadyWithheldTax =
    withholdingMode === 'manual'
      ? Math.max(0, Math.round(input.manualAlreadyWithheldTax ?? 0))
      : estimatedMonthlyPitWithheld + estimatedBonusPitWithheld;

  const taxDelta = finalAnnualPit2026 - alreadyWithheldTax;
  const status: FinalizationStatus =
    taxDelta < 0 ? 'refund' : taxDelta > 0 ? 'additional_due' : 'settled';
  const refundAmount = Math.max(0, -taxDelta);
  const additionalTaxDue = Math.max(0, taxDelta);

  const effectiveAnnualTaxRate2026 =
    totalAnnualGross > 0 ? (finalAnnualPit2026 / totalAnnualGross) * 100 : 0;
  const totalAnnualNetTakeHome2026 =
    totalAnnualGross - totalAnnualEmployeeInsurance - finalAnnualPit2026;

  return {
    monthsWorked,
    monthlyGross,
    totalRegularSalary,
    thirteenthMonthBonus,
    performanceBonus,
    totalBonuses,
    totalAnnualGross,
    annualNonTaxableAllowance,
    monthlyEmployeeInsurance,
    totalAnnualEmployeeInsurance,
    annualIncomeBeforeDeductions,

    annualSelfDeduction2026,
    dependentEligibleMonths,
    annualDependentDeduction2026,
    totalAnnualDeductions2026,
    annualTaxableIncome2026,
    finalAnnualPit2026,
    annualPit2026Breakdown: pit2026Calc.breakdown,
    effectiveAnnualTaxRate2026,

    annualSelfDeduction2025,
    annualDependentDeduction2025,
    totalAnnualDeductions2025,
    annualTaxableIncome2025,
    finalAnnualPit2025,
    annualPitSavingsVs2025,
    savingPercentVs2025,

    withholdingMode,
    estimatedMonthlyPitWithheld,
    estimatedBonusPitWithheld,
    alreadyWithheldTax,
    taxDelta,
    status,
    refundAmount,
    additionalTaxDue,

    incrementalTaxOnBonuses2026,
    netBonusTakeHome2026,
    effectiveBonusTaxRate2026,
    totalAnnualNetTakeHome2026,
  };
}
