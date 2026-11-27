import { USD_EXCHANGE_RATE } from './pricing';

export type EsopTaxRegime = 'VN_SECURITIES_0_1' | 'US_LTCG_20';

export interface EsopVestingInput {
  optionGrantShares: number; // 10,000 - 250,000
  strikePriceUsd: number; // $0.50 - $5.00
  current409AFmvUsd: number; // Current 409A FMV per share
  exitMultiple: number; // 2x - 15x on Current 409A FMV
  totalMonths?: number; // Default 48 (4 years)
  cliffMonths?: number; // Default 12 (1-year 25% cliff)
  selectedTaxRegime?: EsopTaxRegime;
}

export interface EsopMonthlyPoint {
  month: number;
  isCliffMonth: boolean;
  newlyVestedShares: number;
  cumulativeVestedShares: number;
  vestedPercent: number;
  exerciseCostUsd: number;
  grossExitProceedsUsd: number;
  grossSpreadGainUsd: number;
  vnSecuritiesTaxUsd: number; // 0.1% on gross securities transfer proceeds
  vnNetExitPayoutUsd: number;
  usCapitalGainsTaxUsd: number; // 20% on net capital gain
  usNetExitPayoutUsd: number;
  selectedTaxUsd: number;
  selectedNetExitPayoutUsd: number;
  vnTaxAdvantageUsd: number;
}

export interface EsopMilestoneSummary {
  year: number;
  month: number;
  labelEn: string;
  labelVi: string;
  cumulativeVestedShares: number;
  vestedPercent: number;
  exerciseCostUsd: number;
  grossExitProceedsUsd: number;
  grossSpreadGainUsd: number;
  vnSecuritiesTaxUsd: number;
  vnNetExitPayoutUsd: number;
  usCapitalGainsTaxUsd: number;
  usNetExitPayoutUsd: number;
  vnTaxAdvantageUsd: number;
}

export interface EsopVestingScheduleResult {
  optionGrantShares: number;
  strikePriceUsd: number;
  current409AFmvUsd: number;
  exitMultiple: number;
  projectedExitSharePriceUsd: number;
  currentPaperSpreadPerShareUsd: number;
  exitSpreadPerShareUsd: number;
  isUnderwaterAtExit: boolean;
  totalMonths: number;
  cliffMonths: number;
  cliffUnlockShares: number;
  monthlyPostCliffShares: number;
  selectedTaxRegime: EsopTaxRegime;
  totalExerciseCostUsd: number;
  totalGrossExitProceedsUsd: number;
  totalGrossSpreadGainUsd: number;
  vnSecuritiesTaxRate: number;
  usCapitalGainsTaxRate: number;
  totalVnSecuritiesTaxUsd: number;
  totalVnNetExitPayoutUsd: number;
  totalVnNetExitPayoutVnd: number;
  totalUsCapitalGainsTaxUsd: number;
  totalUsNetExitPayoutUsd: number;
  totalUsNetExitPayoutVnd: number;
  selectedNetExitPayoutUsd: number;
  selectedNetExitPayoutVnd: number;
  vnVsUsTaxSavingsUsd: number;
  vnVsUsTaxSavingsVnd: number;
  annualizedNetEquityCompUsd: number;
  schedule: EsopMonthlyPoint[];
  milestones: EsopMilestoneSummary[];
}

export const VN_SECURITIES_TRANSFER_TAX_RATE = 0.001; // 0.1% on gross sale proceeds
export const US_LTCG_TAX_RATE = 0.2; // 20% Federal Long-Term Capital Gains

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Generates a 48-month (4-Year) startup ESOP / Stock Option vesting schedule with a
 * 12-month (25%) cliff and 1/48th monthly vesting thereafter, modeling Vietnam 0.1%
 * Securities Transfer Tax vs US 20% Long-Term Capital Gains Tax at projected exit.
 */
export function simulateEsopVesting(input: EsopVestingInput): EsopVestingScheduleResult {
  const optionGrantShares = Math.max(0, Math.round(input.optionGrantShares));
  const strikePriceUsd = Math.max(0, round2(input.strikePriceUsd));
  const current409AFmvUsd = Math.max(0, round2(input.current409AFmvUsd));
  const exitMultiple = Math.max(0, round2(input.exitMultiple));
  const totalMonths = Math.max(12, Math.min(120, Math.round(input.totalMonths ?? 48)));
  const cliffMonths = Math.max(0, Math.min(totalMonths, Math.round(input.cliffMonths ?? 12)));
  const selectedTaxRegime: EsopTaxRegime = input.selectedTaxRegime ?? 'VN_SECURITIES_0_1';

  const projectedExitSharePriceUsd = round2(current409AFmvUsd * exitMultiple);
  const currentPaperSpreadPerShareUsd = Math.max(0, round2(current409AFmvUsd - strikePriceUsd));
  const exitSpreadPerShareUsd = Math.max(0, round2(projectedExitSharePriceUsd - strikePriceUsd));
  const isUnderwaterAtExit = projectedExitSharePriceUsd <= strikePriceUsd;

  const schedule: EsopMonthlyPoint[] = [];
  let prevVested = 0;

  for (let month = 0; month <= totalMonths; month += 1) {
    let cumulativeVestedShares: number;
    if (month === 0 || (cliffMonths > 0 && month < cliffMonths)) {
      cumulativeVestedShares = 0;
    } else if (month === totalMonths) {
      cumulativeVestedShares = optionGrantShares;
    } else {
      cumulativeVestedShares = Math.floor((optionGrantShares * month) / totalMonths);
    }

    const newlyVestedShares = Math.max(0, cumulativeVestedShares - prevVested);
    prevVested = cumulativeVestedShares;

    const vestedPercent =
      optionGrantShares > 0 ? round2((cumulativeVestedShares / optionGrantShares) * 100) : 0;

    const exerciseCostUsd = round2(cumulativeVestedShares * strikePriceUsd);
    const grossExitProceedsUsd = round2(cumulativeVestedShares * projectedExitSharePriceUsd);
    const grossSpreadGainUsd = isUnderwaterAtExit
      ? 0
      : Math.max(0, round2(grossExitProceedsUsd - exerciseCostUsd));

    const vnSecuritiesTaxUsd =
      grossSpreadGainUsd > 0
        ? round2(grossExitProceedsUsd * VN_SECURITIES_TRANSFER_TAX_RATE)
        : 0;
    const vnNetExitPayoutUsd =
      grossSpreadGainUsd > 0 ? Math.max(0, round2(grossSpreadGainUsd - vnSecuritiesTaxUsd)) : 0;

    const usCapitalGainsTaxUsd =
      grossSpreadGainUsd > 0 ? round2(grossSpreadGainUsd * US_LTCG_TAX_RATE) : 0;
    const usNetExitPayoutUsd =
      grossSpreadGainUsd > 0 ? Math.max(0, round2(grossSpreadGainUsd - usCapitalGainsTaxUsd)) : 0;

    const selectedTaxUsd =
      selectedTaxRegime === 'VN_SECURITIES_0_1' ? vnSecuritiesTaxUsd : usCapitalGainsTaxUsd;
    const selectedNetExitPayoutUsd =
      selectedTaxRegime === 'VN_SECURITIES_0_1' ? vnNetExitPayoutUsd : usNetExitPayoutUsd;
    const vnTaxAdvantageUsd = round2(usCapitalGainsTaxUsd - vnSecuritiesTaxUsd);

    schedule.push({
      month,
      isCliffMonth: cliffMonths > 0 && month === cliffMonths,
      newlyVestedShares,
      cumulativeVestedShares,
      vestedPercent,
      exerciseCostUsd,
      grossExitProceedsUsd,
      grossSpreadGainUsd,
      vnSecuritiesTaxUsd,
      vnNetExitPayoutUsd,
      usCapitalGainsTaxUsd,
      usNetExitPayoutUsd,
      selectedTaxUsd,
      selectedNetExitPayoutUsd,
      vnTaxAdvantageUsd,
    });
  }

  const finalPoint = schedule[schedule.length - 1];
  const cliffPoint = cliffMonths > 0 ? schedule[cliffMonths] : schedule[1];
  const cliffUnlockShares = cliffMonths > 0 ? cliffPoint.cumulativeVestedShares : 0;
  const monthlyPostCliffShares =
    totalMonths > 0 ? Math.floor(optionGrantShares / totalMonths) : 0;

  const totalYears = Math.max(1, Math.round(totalMonths / 12));
  const milestones: EsopMilestoneSummary[] = [];
  for (let year = 1; year <= totalYears; year += 1) {
    const m = Math.min(totalMonths, year * 12);
    const pt = schedule[m];
    const isCliff = cliffMonths > 0 && m === cliffMonths;
    milestones.push({
      year,
      month: m,
      labelEn: isCliff ? `Year ${year} (12M Cliff)` : year === totalYears ? `Year ${year} (Full Vest)` : `Year ${year} (M${m})`,
      labelVi: isCliff ? `Năm ${year} (Cliff 12T)` : year === totalYears ? `Năm ${year} (Vest 100%)` : `Năm ${year} (T${m})`,
      cumulativeVestedShares: pt.cumulativeVestedShares,
      vestedPercent: pt.vestedPercent,
      exerciseCostUsd: pt.exerciseCostUsd,
      grossExitProceedsUsd: pt.grossExitProceedsUsd,
      grossSpreadGainUsd: pt.grossSpreadGainUsd,
      vnSecuritiesTaxUsd: pt.vnSecuritiesTaxUsd,
      vnNetExitPayoutUsd: pt.vnNetExitPayoutUsd,
      usCapitalGainsTaxUsd: pt.usCapitalGainsTaxUsd,
      usNetExitPayoutUsd: pt.usNetExitPayoutUsd,
      vnTaxAdvantageUsd: pt.vnTaxAdvantageUsd,
    });
  }

  const vnVsUsTaxSavingsUsd = round2(
    finalPoint.usCapitalGainsTaxUsd - finalPoint.vnSecuritiesTaxUsd
  );

  return {
    optionGrantShares,
    strikePriceUsd,
    current409AFmvUsd,
    exitMultiple,
    projectedExitSharePriceUsd,
    currentPaperSpreadPerShareUsd,
    exitSpreadPerShareUsd,
    isUnderwaterAtExit,
    totalMonths,
    cliffMonths,
    cliffUnlockShares,
    monthlyPostCliffShares,
    selectedTaxRegime,
    totalExerciseCostUsd: finalPoint.exerciseCostUsd,
    totalGrossExitProceedsUsd: finalPoint.grossExitProceedsUsd,
    totalGrossSpreadGainUsd: finalPoint.grossSpreadGainUsd,
    vnSecuritiesTaxRate: VN_SECURITIES_TRANSFER_TAX_RATE,
    usCapitalGainsTaxRate: US_LTCG_TAX_RATE,
    totalVnSecuritiesTaxUsd: finalPoint.vnSecuritiesTaxUsd,
    totalVnNetExitPayoutUsd: finalPoint.vnNetExitPayoutUsd,
    totalVnNetExitPayoutVnd: Math.round(finalPoint.vnNetExitPayoutUsd * USD_EXCHANGE_RATE),
    totalUsCapitalGainsTaxUsd: finalPoint.usCapitalGainsTaxUsd,
    totalUsNetExitPayoutUsd: finalPoint.usNetExitPayoutUsd,
    totalUsNetExitPayoutVnd: Math.round(finalPoint.usNetExitPayoutUsd * USD_EXCHANGE_RATE),
    selectedNetExitPayoutUsd: finalPoint.selectedNetExitPayoutUsd,
    selectedNetExitPayoutVnd: Math.round(finalPoint.selectedNetExitPayoutUsd * USD_EXCHANGE_RATE),
    vnVsUsTaxSavingsUsd,
    vnVsUsTaxSavingsVnd: Math.round(vnVsUsTaxSavingsUsd * USD_EXCHANGE_RATE),
    annualizedNetEquityCompUsd: round2(finalPoint.selectedNetExitPayoutUsd / totalYears),
    schedule,
    milestones,
  };
}
