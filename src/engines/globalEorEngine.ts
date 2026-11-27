import { USD_EXCHANGE_RATE } from './pricing';

export type JurisdictionCode = 'VN' | 'SG' | 'US' | 'DE';

export type HiringRolePresetId = 'mid_senior' | 'senior_architect' | 'staff_principal' | 'equal_100k';

export interface StatutoryContributionItem {
  code: string;
  labelEn: string;
  labelVi: string;
  rateLabel: string;
  cappedAtUsd: number | null;
  amountUsd: number;
}

export interface JurisdictionBenchmarkMeta {
  code: JurisdictionCode;
  countryEn: string;
  countryVi: string;
  cityHub: string;
  currencyCode: string;
  defaultSeniorBaseUsd: number;
  entitySetupCostUsd: number;
  statutorySummaryEn: string;
  statutorySummaryVi: string;
  timezoneOverlapNoteEn: string;
  timezoneOverlapNoteVi: string;
}

export interface GlobalEorInput {
  salariesByJurisdiction?: Partial<Record<JurisdictionCode, number>>;
  eorMonthlyFeeUsd?: number;
  usHealthcareAnnualUsd?: number;
  headcount?: number;
}

export interface JurisdictionComparisonRow {
  code: JurisdictionCode;
  countryEn: string;
  countryVi: string;
  cityHub: string;
  annualBaseUsd: number;
  annualBaseVnd: number;
  statutoryItems: StatutoryContributionItem[];
  mandatoryEmployerBurdenUsd: number;
  mandatoryEmployerBurdenPct: number;
  localEntityAnnualUsd: number;
  localEntityAnnualVnd: number;
  eorFeeAnnualUsd: number;
  eorAnnualUsd: number;
  eorAnnualVnd: number;
  eorTotalBurdenPct: number;
  b2bContractorAnnualUsd: number;
  b2bContractorAnnualVnd: number;
  entitySetupCostUsd: number;
  entityBreakEvenHeadcount: number;
  teamLocalEntityAnnualUsd: number;
  teamEorAnnualUsd: number;
  teamB2bAnnualUsd: number;
}

export interface SavingsComparisonMetric {
  baselineCode: JurisdictionCode;
  baselineModel: 'local_entity' | 'eor';
  baselineAnnualUsd: number;
  vietnamB2bAnnualUsd: number;
  annualSavingsPerEngineerUsd: number;
  annualSavingsPerEngineerVnd: number;
  teamAnnualSavingsUsd: number;
  teamAnnualSavingsVnd: number;
  savingsPercent: number;
}

export interface GlobalEorComparisonResult {
  headcount: number;
  eorMonthlyFeeUsd: number;
  eorAnnualFeePerSeatUsd: number;
  usHealthcareAnnualUsd: number;
  usdToVndRate: number;
  jurisdictions: JurisdictionComparisonRow[];
  vietnamB2bVsUsLocal: SavingsComparisonMetric;
  vietnamB2bVsUsEor: SavingsComparisonMetric;
  vietnamB2bVsDeLocal: SavingsComparisonMetric;
  vietnamB2bVsDeEor: SavingsComparisonMetric;
  vietnamB2bVsSgLocal: SavingsComparisonMetric;
  vietnamB2bVsVnEor: SavingsComparisonMetric;
}

export const DEFAULT_EOR_MONTHLY_FEE_USD = 599;
export const DEFAULT_US_HEALTHCARE_ANNUAL_USD = 12_000;

// 2026 statutory annual wage ceilings (USD) aligned with CodaHr.Domain.GlobalEor
export const VN_BHXH_BHYT_ANNUAL_CAP_USD = Math.round((50_600_000 * 12) / USD_EXCHANGE_RATE); // $23,859
export const VN_BHTN_REGION1_ANNUAL_CAP_USD = Math.round((106_200_000 * 12) / USD_EXCHANGE_RATE); // $50,075
export const SG_CPF_OW_ANNUAL_CAP_USD = 72_000; // SGD 8,000/mo * 12 (~$72k USD)
export const SG_SDL_ANNUAL_CAP_USD = 102; // SGD 11.25/mo * 12 (~$102 USD)
export const US_OASDI_ANNUAL_CAP_USD = 176_100; // 6.2% Social Security wage base
export const US_FUTA_SUTA_WAGE_BASE_USD = 7_000; // 0.6% FUTA + 3.4% CA SUTA
export const DE_PENSION_UNEMP_ANNUAL_CAP_USD = 104_000; // Renten- & Arbeitslosenversicherung BBG
export const DE_HEALTH_CARE_ANNUAL_CAP_USD = 71_600; // Kranken- & Pflegeversicherung BBG

export const JURISDICTION_ORDER: readonly JurisdictionCode[] = ['VN', 'SG', 'DE', 'US'] as const;

export const JURISDICTION_METADATA: Record<JurisdictionCode, JurisdictionBenchmarkMeta> = {
  VN: {
    code: 'VN',
    countryEn: 'Vietnam',
    countryVi: 'Việt Nam',
    cityHub: 'Ho Chi Minh City',
    currencyCode: 'VND',
    defaultSeniorBaseUsd: 78_000,
    entitySetupCostUsd: 6_500,
    statutorySummaryEn: '21.5% capped (17.5% BHXH + 3% BHYT cap 50.6M₫/mo, 1% BHTN cap 106.2M₫/mo)',
    statutorySummaryVi: '21.5% có trần (17.5% BHXH + 3% BHYT trần 50.6tr/th, 1% BHTN trần 106.2tr/th)',
    timezoneOverlapNoteEn: '4–6h overlap with EU & US West/East via B2B wire/Deel',
    timezoneOverlapNoteVi: 'Overlap 4–6h với EU & Mỹ · Thanh toán B2B / Deel / Wire',
  },
  SG: {
    code: 'SG',
    countryEn: 'Singapore',
    countryVi: 'Singapore',
    cityHub: 'Singapore CBD',
    currencyCode: 'SGD',
    defaultSeniorBaseUsd: 115_000,
    entitySetupCostUsd: 4_500,
    statutorySummaryEn: '17.0% Employer CPF (capped at SGD 8k/mo OW) + Skills Dev Levy',
    statutorySummaryVi: '17.0% Quỹ CPF chủ sử dụng (trần SGD 8k/th) + Phí SDL',
    timezoneOverlapNoteEn: 'APAC financial hub · High local statutory & office cost',
    timezoneOverlapNoteVi: 'Trung tâm tài chính APAC · Chi phí vận hành cao',
  },
  DE: {
    code: 'DE',
    countryEn: 'Germany',
    countryVi: 'Đức',
    cityHub: 'Berlin',
    currencyCode: 'EUR',
    defaultSeniorBaseUsd: 105_000,
    entitySetupCostUsd: 15_000,
    statutorySummaryEn: '20.5% Social Security (9.3% Pension, 1.3% Unemp, 8.1% Health, 1.8% Care)',
    statutorySummaryVi: '20.5% An sinh xã hội (9.3% Hưu trí, 1.3% Thất nghiệp, 8.1% Y tế, 1.8% Chăm sóc)',
    timezoneOverlapNoteEn: 'Strict GmbH entity setup, Works Council & 3-month notice',
    timezoneOverlapNoteVi: 'Pháp nhân GmbH phức tạp, thời gian báo trước 3 tháng',
  },
  US: {
    code: 'US',
    countryEn: 'United States',
    countryVi: 'Hoa Kỳ',
    cityHub: 'San Francisco, CA',
    currencyCode: 'USD',
    defaultSeniorBaseUsd: 180_000,
    entitySetupCostUsd: 8_000,
    statutorySummaryEn: 'FICA (6.2% OASDI cap + 1.45% Medicare) + FUTA/SUTA + Group Healthcare',
    statutorySummaryVi: 'FICA (6.2% OASDI + 1.45% Medicare) + FUTA/SUTA + Bảo hiểm Y tế Mỹ',
    timezoneOverlapNoteEn: 'Peak onshore salary + medical insurance & payroll tax stack',
    timezoneOverlapNoteVi: 'Chi phí lương nội địa, thuế FICA & bảo hiểm y tế cao nhất',
  },
};

export interface RoleSalaryPreset {
  id: HiringRolePresetId;
  labelEn: string;
  labelVi: string;
  subtitleEn: string;
  subtitleVi: string;
  salaries: Record<JurisdictionCode, number>;
}

export const ROLE_SALARY_PRESETS: readonly RoleSalaryPreset[] = [
  {
    id: 'senior_architect',
    labelEn: 'Senior Remote Architect',
    labelVi: 'Senior / Solution Architect',
    subtitleEn: 'US $180k vs VN $78k (-62% B2B)',
    subtitleVi: 'Mỹ $180k vs VN $78k (-62% B2B)',
    salaries: { VN: 78_000, SG: 115_000, DE: 105_000, US: 180_000 },
  },
  {
    id: 'mid_senior',
    labelEn: 'Senior Full-Stack Eng',
    labelVi: 'Senior Full-Stack Eng',
    subtitleEn: 'US $150k vs VN $54k (-68% B2B)',
    subtitleVi: 'Mỹ $150k vs VN $54k (-68% B2B)',
    salaries: { VN: 54_000, SG: 92_000, DE: 86_000, US: 150_000 },
  },
  {
    id: 'staff_principal',
    labelEn: 'Staff / Principal Lead',
    labelVi: 'Staff / Principal Lead',
    subtitleEn: 'US $225k vs VN $96k (-62% B2B)',
    subtitleVi: 'Mỹ $225k vs VN $96k (-62% B2B)',
    salaries: { VN: 96_000, SG: 145_000, DE: 130_000, US: 225_000 },
  },
  {
    id: 'equal_100k',
    labelEn: 'Equal $100k Stress Test',
    labelVi: 'So sánh ngang mức $100k',
    subtitleEn: 'Pure statutory burden comparison',
    subtitleVi: 'Đo thuần gánh nặng thuế & BH chủ DN',
    salaries: { VN: 100_000, SG: 100_000, DE: 100_000, US: 100_000 },
  },
] as const;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function calculateJurisdictionStatutory(
  code: JurisdictionCode,
  annualBaseUsd: number,
  usHealthcareAnnualUsd: number
): StatutoryContributionItem[] {
  const safeBase = Math.max(0, Math.round(annualBaseUsd));
  if (safeBase === 0) {
    return [];
  }

  switch (code) {
    case 'VN': {
      const bhxhBase = Math.min(safeBase, VN_BHXH_BHYT_ANNUAL_CAP_USD);
      const bhtnBase = Math.min(safeBase, VN_BHTN_REGION1_ANNUAL_CAP_USD);
      return [
        {
          code: 'VN_BHXH',
          labelEn: 'Social Insurance (BHXH)',
          labelVi: 'BHXH Doanh nghiệp',
          rateLabel: '17.5%',
          cappedAtUsd: VN_BHXH_BHYT_ANNUAL_CAP_USD,
          amountUsd: Math.round(bhxhBase * 0.175),
        },
        {
          code: 'VN_BHYT',
          labelEn: 'Health Insurance (BHYT)',
          labelVi: 'BHYT Doanh nghiệp',
          rateLabel: '3.0%',
          cappedAtUsd: VN_BHXH_BHYT_ANNUAL_CAP_USD,
          amountUsd: Math.round(bhxhBase * 0.03),
        },
        {
          code: 'VN_BHTN',
          labelEn: 'Unemployment Ins. (BHTN)',
          labelVi: 'BHTN Vùng I',
          rateLabel: '1.0%',
          cappedAtUsd: VN_BHTN_REGION1_ANNUAL_CAP_USD,
          amountUsd: Math.round(bhtnBase * 0.01),
        },
      ];
    }

    case 'SG': {
      const cpfBase = Math.min(safeBase, SG_CPF_OW_ANNUAL_CAP_USD);
      const sdlAmount = Math.min(SG_SDL_ANNUAL_CAP_USD, Math.round(safeBase * 0.0025));
      return [
        {
          code: 'SG_CPF',
          labelEn: 'Employer CPF Contribution',
          labelVi: 'Quỹ CPF Chủ sử dụng',
          rateLabel: '17.0%',
          cappedAtUsd: SG_CPF_OW_ANNUAL_CAP_USD,
          amountUsd: Math.round(cpfBase * 0.17),
        },
        {
          code: 'SG_SDL',
          labelEn: 'Skills Development Levy (SDL)',
          labelVi: 'Phí Phát triển Kỹ năng (SDL)',
          rateLabel: '0.25%',
          cappedAtUsd: 40_800,
          amountUsd: sdlAmount,
        },
      ];
    }

    case 'DE': {
      const pensionBase = Math.min(safeBase, DE_PENSION_UNEMP_ANNUAL_CAP_USD);
      const healthBase = Math.min(safeBase, DE_HEALTH_CARE_ANNUAL_CAP_USD);
      return [
        {
          code: 'DE_PENSION',
          labelEn: 'Pension (Rentenversicherung)',
          labelVi: 'BH Hưu trí (Rentenversicherung)',
          rateLabel: '9.3%',
          cappedAtUsd: DE_PENSION_UNEMP_ANNUAL_CAP_USD,
          amountUsd: Math.round(pensionBase * 0.093),
        },
        {
          code: 'DE_UNEMP',
          labelEn: 'Unemployment (Arbeitslosen)',
          labelVi: 'BH Thất nghiệp (Arbeitslosen)',
          rateLabel: '1.3%',
          cappedAtUsd: DE_PENSION_UNEMP_ANNUAL_CAP_USD,
          amountUsd: Math.round(pensionBase * 0.013),
        },
        {
          code: 'DE_HEALTH',
          labelEn: 'Health (Krankenversicherung)',
          labelVi: 'BH Y tế (Krankenversicherung)',
          rateLabel: '8.1%',
          cappedAtUsd: DE_HEALTH_CARE_ANNUAL_CAP_USD,
          amountUsd: Math.round(healthBase * 0.081),
        },
        {
          code: 'DE_CARE',
          labelEn: 'Long-Term Care (Pflege)',
          labelVi: 'BH Chăm sóc dài hạn (Pflege)',
          rateLabel: '1.8%',
          cappedAtUsd: DE_HEALTH_CARE_ANNUAL_CAP_USD,
          amountUsd: Math.round(healthBase * 0.018),
        },
      ];
    }

    case 'US': {
      const oasdiBase = Math.min(safeBase, US_OASDI_ANNUAL_CAP_USD);
      const futaBase = Math.min(safeBase, US_FUTA_SUTA_WAGE_BASE_USD);
      const healthcare = Math.max(0, Math.round(usHealthcareAnnualUsd));
      return [
        {
          code: 'US_OASDI',
          labelEn: 'FICA Social Security (OASDI)',
          labelVi: 'FICA An sinh Xã hội (OASDI)',
          rateLabel: '6.2%',
          cappedAtUsd: US_OASDI_ANNUAL_CAP_USD,
          amountUsd: Math.round(oasdiBase * 0.062),
        },
        {
          code: 'US_MEDICARE',
          labelEn: 'FICA Medicare',
          labelVi: 'FICA Medicare (Không trần)',
          rateLabel: '1.45%',
          cappedAtUsd: null,
          amountUsd: Math.round(safeBase * 0.0145),
        },
        {
          code: 'US_FUTA_SUTA',
          labelEn: 'FUTA (0.6%) + CA SUTA (3.4%)',
          labelVi: 'Thuế Thất nghiệp FUTA + SUTA',
          rateLabel: '4.0%',
          cappedAtUsd: US_FUTA_SUTA_WAGE_BASE_USD,
          amountUsd: Math.round(futaBase * 0.04),
        },
        {
          code: 'US_HEALTHCARE',
          labelEn: 'Employer Group Healthcare',
          labelVi: 'Bảo hiểm Y tế Doanh nghiệp Mỹ',
          rateLabel: 'Fixed/yr',
          cappedAtUsd: null,
          amountUsd: healthcare,
        },
      ];
    }
  }
}

function buildSavingsMetric(
  baselineCode: JurisdictionCode,
  baselineModel: 'local_entity' | 'eor',
  baselineAnnualUsd: number,
  vietnamB2bAnnualUsd: number,
  headcount: number
): SavingsComparisonMetric {
  const savingsPerEng = baselineAnnualUsd - vietnamB2bAnnualUsd;
  const savingsPct =
    baselineAnnualUsd > 0 ? round2((savingsPerEng / baselineAnnualUsd) * 100) : 0;
  const teamSavings = savingsPerEng * headcount;
  return {
    baselineCode,
    baselineModel,
    baselineAnnualUsd,
    vietnamB2bAnnualUsd,
    annualSavingsPerEngineerUsd: savingsPerEng,
    annualSavingsPerEngineerVnd: savingsPerEng * USD_EXCHANGE_RATE,
    teamAnnualSavingsUsd: teamSavings,
    teamAnnualSavingsVnd: teamSavings * USD_EXCHANGE_RATE,
    savingsPercent: savingsPct,
  };
}

/**
 * Compares hiring across Vietnam (HCMC), Singapore, Germany (Berlin), and United States (SF)
 * across 3 operating models: Local Entity Statutory Payroll, Global EOR ($599/mo), and Direct B2B Contractor ($0 overhead).
 */
export function compareGlobalEorCosts(input: GlobalEorInput = {}): GlobalEorComparisonResult {
  const headcount = Math.max(1, Math.min(1_000, Math.round(input.headcount ?? 1)));
  const eorMonthlyFeeUsd = Math.max(0, Math.round(input.eorMonthlyFeeUsd ?? DEFAULT_EOR_MONTHLY_FEE_USD));
  const eorAnnualFeePerSeatUsd = eorMonthlyFeeUsd * 12;
  const usHealthcareAnnualUsd = Math.max(
    0,
    Math.round(input.usHealthcareAnnualUsd ?? DEFAULT_US_HEALTHCARE_ANNUAL_USD)
  );

  const jurisdictions: JurisdictionComparisonRow[] = JURISDICTION_ORDER.map((code) => {
    const meta = JURISDICTION_METADATA[code];
    const annualBaseUsd = Math.max(
      0,
      Math.round(input.salariesByJurisdiction?.[code] ?? meta.defaultSeniorBaseUsd)
    );
    const statutoryItems = calculateJurisdictionStatutory(code, annualBaseUsd, usHealthcareAnnualUsd);
    const mandatoryEmployerBurdenUsd = statutoryItems.reduce((sum, item) => sum + item.amountUsd, 0);
    const mandatoryEmployerBurdenPct =
      annualBaseUsd > 0 ? round2((mandatoryEmployerBurdenUsd / annualBaseUsd) * 100) : 0;

    const localEntityAnnualUsd = annualBaseUsd + mandatoryEmployerBurdenUsd;
    const eorAnnualUsd = localEntityAnnualUsd + eorAnnualFeePerSeatUsd;
    const eorTotalBurdenPct =
      annualBaseUsd > 0
        ? round2(((mandatoryEmployerBurdenUsd + eorAnnualFeePerSeatUsd) / annualBaseUsd) * 100)
        : 0;
    const b2bContractorAnnualUsd = annualBaseUsd;

    const entityBreakEvenHeadcount =
      eorAnnualFeePerSeatUsd > 0
        ? Math.max(1, Math.ceil(meta.entitySetupCostUsd / eorAnnualFeePerSeatUsd))
        : 1;

    return {
      code,
      countryEn: meta.countryEn,
      countryVi: meta.countryVi,
      cityHub: meta.cityHub,
      annualBaseUsd,
      annualBaseVnd: annualBaseUsd * USD_EXCHANGE_RATE,
      statutoryItems,
      mandatoryEmployerBurdenUsd,
      mandatoryEmployerBurdenPct,
      localEntityAnnualUsd,
      localEntityAnnualVnd: localEntityAnnualUsd * USD_EXCHANGE_RATE,
      eorFeeAnnualUsd: eorAnnualFeePerSeatUsd,
      eorAnnualUsd,
      eorAnnualVnd: eorAnnualUsd * USD_EXCHANGE_RATE,
      eorTotalBurdenPct,
      b2bContractorAnnualUsd,
      b2bContractorAnnualVnd: b2bContractorAnnualUsd * USD_EXCHANGE_RATE,
      entitySetupCostUsd: meta.entitySetupCostUsd,
      entityBreakEvenHeadcount,
      teamLocalEntityAnnualUsd: localEntityAnnualUsd * headcount,
      teamEorAnnualUsd: eorAnnualUsd * headcount,
      teamB2bAnnualUsd: b2bContractorAnnualUsd * headcount,
    };
  });

  const byCode = new Map(jurisdictions.map((j) => [j.code, j]));
  const vn = byCode.get('VN')!;
  const sg = byCode.get('SG')!;
  const de = byCode.get('DE')!;
  const us = byCode.get('US')!;

  return {
    headcount,
    eorMonthlyFeeUsd,
    eorAnnualFeePerSeatUsd,
    usHealthcareAnnualUsd,
    usdToVndRate: USD_EXCHANGE_RATE,
    jurisdictions,
    vietnamB2bVsUsLocal: buildSavingsMetric(
      'US',
      'local_entity',
      us.localEntityAnnualUsd,
      vn.b2bContractorAnnualUsd,
      headcount
    ),
    vietnamB2bVsUsEor: buildSavingsMetric(
      'US',
      'eor',
      us.eorAnnualUsd,
      vn.b2bContractorAnnualUsd,
      headcount
    ),
    vietnamB2bVsDeLocal: buildSavingsMetric(
      'DE',
      'local_entity',
      de.localEntityAnnualUsd,
      vn.b2bContractorAnnualUsd,
      headcount
    ),
    vietnamB2bVsDeEor: buildSavingsMetric(
      'DE',
      'eor',
      de.eorAnnualUsd,
      vn.b2bContractorAnnualUsd,
      headcount
    ),
    vietnamB2bVsSgLocal: buildSavingsMetric(
      'SG',
      'local_entity',
      sg.localEntityAnnualUsd,
      vn.b2bContractorAnnualUsd,
      headcount
    ),
    vietnamB2bVsVnEor: buildSavingsMetric(
      'VN',
      'eor',
      vn.eorAnnualUsd,
      vn.b2bContractorAnnualUsd,
      headcount
    ),
  };
}
