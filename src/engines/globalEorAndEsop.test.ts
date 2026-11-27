import { describe, expect, it } from 'vitest';
import {
  DEFAULT_EOR_MONTHLY_FEE_USD,
  DEFAULT_US_HEALTHCARE_ANNUAL_USD,
  DE_HEALTH_CARE_ANNUAL_CAP_USD,
  DE_PENSION_UNEMP_ANNUAL_CAP_USD,
  ROLE_SALARY_PRESETS,
  SG_CPF_OW_ANNUAL_CAP_USD,
  SG_SDL_ANNUAL_CAP_USD,
  US_OASDI_ANNUAL_CAP_USD,
  VN_BHTN_REGION1_ANNUAL_CAP_USD,
  VN_BHXH_BHYT_ANNUAL_CAP_USD,
  calculateJurisdictionStatutory,
  compareGlobalEorCosts,
} from './globalEorEngine';
import {
  US_LTCG_TAX_RATE,
  VN_SECURITIES_TRANSFER_TAX_RATE,
  simulateEsopVesting,
} from './esopVestingEngine';
import { USD_EXCHANGE_RATE } from './pricing';

describe('CodaHR v4.0 — Global EOR vs Local Entity vs Direct B2B Contractor Engine', () => {
  it('computes default 4-jurisdiction Senior Remote Architect comparison with ~62% VN B2B savings vs US SF', () => {
    const res = compareGlobalEorCosts();
    expect(res.headcount).toBe(1);
    expect(res.eorMonthlyFeeUsd).toBe(DEFAULT_EOR_MONTHLY_FEE_USD);
    expect(res.eorAnnualFeePerSeatUsd).toBe(7_188);
    expect(res.jurisdictions).toHaveLength(4);
    expect(res.jurisdictions.map((j) => j.code)).toEqual(['VN', 'SG', 'DE', 'US']);

    // US Local Entity = $180,000 + $10,918 OASDI + $2,610 Medicare + $280 FUTA/SUTA + $12,000 Health = $205,808
    const us = res.jurisdictions.find((j) => j.code === 'US')!;
    expect(us.localEntityAnnualUsd).toBe(205_808);
    expect(us.eorAnnualUsd).toBe(212_996);
    expect(us.b2bContractorAnnualUsd).toBe(180_000);

    // Vietnam B2B Contractor ($78,000) vs US SF Local Entity ($205,808) => -62.1% savings
    expect(res.vietnamB2bVsUsLocal.annualSavingsPerEngineerUsd).toBe(127_808);
    expect(res.vietnamB2bVsUsLocal.savingsPercent).toBe(62.1);
    expect(res.vietnamB2bVsUsEor.annualSavingsPerEngineerUsd).toBe(134_996);
    expect(res.vietnamB2bVsUsEor.savingsPercent).toBe(63.38);
  });

  it('enforces exact 21.5% Vietnam statutory employer rate below BHXH/BHYT ceiling', () => {
    const items = calculateJurisdictionStatutory('VN', 20_000, DEFAULT_US_HEALTHCARE_ANNUAL_USD);
    const bhxh = items.find((i) => i.code === 'VN_BHXH')!;
    const bhyt = items.find((i) => i.code === 'VN_BHYT')!;
    const bhtn = items.find((i) => i.code === 'VN_BHTN')!;

    expect(bhxh.amountUsd).toBe(3_500); // 17.5%
    expect(bhyt.amountUsd).toBe(600); // 3.0%
    expect(bhtn.amountUsd).toBe(200); // 1.0%
    expect(bhxh.amountUsd + bhyt.amountUsd + bhtn.amountUsd).toBe(4_300); // Exact 21.5%
  });

  it('caps Vietnam employer BHXH/BHYT at 50.6M VND/mo and BHTN at 106.2M VND/mo for senior salaries', () => {
    const items = calculateJurisdictionStatutory('VN', 78_000, DEFAULT_US_HEALTHCARE_ANNUAL_USD);
    const total = items.reduce((s, i) => s + i.amountUsd, 0);
    const expected =
      Math.round(VN_BHXH_BHYT_ANNUAL_CAP_USD * 0.175) +
      Math.round(VN_BHXH_BHYT_ANNUAL_CAP_USD * 0.03) +
      Math.round(VN_BHTN_REGION1_ANNUAL_CAP_USD * 0.01);
    expect(total).toBe(expected);
    expect(total).toBe(5_392);
  });

  it('computes Singapore 17% employer CPF accurately below cap and caps at SGD 8k/mo OW ceiling', () => {
    const belowCap = calculateJurisdictionStatutory('SG', 60_000, 12_000);
    expect(belowCap.find((i) => i.code === 'SG_CPF')!.amountUsd).toBe(10_200);
    expect(belowCap.find((i) => i.code === 'SG_SDL')!.amountUsd).toBe(SG_SDL_ANNUAL_CAP_USD);

    const aboveCap = calculateJurisdictionStatutory('SG', 140_000, 12_000);
    expect(aboveCap.find((i) => i.code === 'SG_CPF')!.amountUsd).toBe(
      Math.round(SG_CPF_OW_ANNUAL_CAP_USD * 0.17)
    );
    expect(aboveCap.find((i) => i.code === 'SG_CPF')!.amountUsd).toBe(12_240);
  });

  it('computes Germany exact 20.5% statutory social security below health/care BBG cap', () => {
    const belowCap = calculateJurisdictionStatutory('DE', 60_000, 12_000);
    const total = belowCap.reduce((s, i) => s + i.amountUsd, 0);
    expect(total).toBe(12_300); // 60,000 * (9.3% + 1.3% + 8.1% + 1.8% = 20.5%)
  });

  it('caps Germany social security pillars at 2026 BBG ceilings for senior salaries', () => {
    const aboveCap = calculateJurisdictionStatutory('DE', 130_000, 12_000);
    const pension = aboveCap.find((i) => i.code === 'DE_PENSION')!.amountUsd;
    const unemp = aboveCap.find((i) => i.code === 'DE_UNEMP')!.amountUsd;
    const health = aboveCap.find((i) => i.code === 'DE_HEALTH')!.amountUsd;
    const care = aboveCap.find((i) => i.code === 'DE_CARE')!.amountUsd;

    expect(pension).toBe(Math.round(DE_PENSION_UNEMP_ANNUAL_CAP_USD * 0.093));
    expect(unemp).toBe(Math.round(DE_PENSION_UNEMP_ANNUAL_CAP_USD * 0.013));
    expect(health).toBe(Math.round(DE_HEALTH_CARE_ANNUAL_CAP_USD * 0.081));
    expect(care).toBe(Math.round(DE_HEALTH_CARE_ANNUAL_CAP_USD * 0.018));
    expect(pension + unemp + health + care).toBe(18_113);
  });

  it('computes US FICA OASDI capped at $176.1k, uncapped Medicare 1.45%, FUTA/SUTA & Healthcare', () => {
    const usHigh = calculateJurisdictionStatutory('US', 250_000, 14_400);
    expect(usHigh.find((i) => i.code === 'US_OASDI')!.amountUsd).toBe(
      Math.round(US_OASDI_ANNUAL_CAP_USD * 0.062)
    );
    expect(usHigh.find((i) => i.code === 'US_MEDICARE')!.amountUsd).toBe(3_625);
    expect(usHigh.find((i) => i.code === 'US_FUTA_SUTA')!.amountUsd).toBe(280);
    expect(usHigh.find((i) => i.code === 'US_HEALTHCARE')!.amountUsd).toBe(14_400);
  });

  it('maintains strict cost ordering: B2B Contractor <= Local Entity <= Global EOR in every country', () => {
    const res = compareGlobalEorCosts({ eorMonthlyFeeUsd: 599 });
    for (const row of res.jurisdictions) {
      expect(row.b2bContractorAnnualUsd).toBe(row.annualBaseUsd);
      expect(row.localEntityAnnualUsd).toBeGreaterThan(row.b2bContractorAnnualUsd);
      expect(row.eorAnnualUsd).toBe(row.localEntityAnnualUsd + 599 * 12);
    }
  });

  it('computes exact Vietnam B2B savings vs Germany Berlin and Singapore Local Entities', () => {
    const res = compareGlobalEorCosts();
    // DE Local Entity = 105,000 + 18,113 = 123,113; VN B2B = 78,000 -> savings 45,113 (36.64%)
    expect(res.vietnamB2bVsDeLocal.annualSavingsPerEngineerUsd).toBe(45_113);
    expect(res.vietnamB2bVsDeLocal.savingsPercent).toBe(36.64);

    // SG Local Entity = 115,000 + 12,240 + 102 = 127,342; VN B2B = 78,000 -> savings 49,342 (38.75%)
    expect(res.vietnamB2bVsSgLocal.annualSavingsPerEngineerUsd).toBe(49_342);
    expect(res.vietnamB2bVsSgLocal.savingsPercent).toBe(38.75);

    // VN EOR = 78,000 + 5,392 + 7,188 = 90,580 -> VN B2B saves $12,580/yr (13.89%)
    expect(res.vietnamB2bVsVnEor.annualSavingsPerEngineerUsd).toBe(12_580);
    expect(res.vietnamB2bVsVnEor.savingsPercent).toBe(13.89);
  });

  it('scales team costs and VND conversions linearly by headcount', () => {
    const res = compareGlobalEorCosts({ headcount: 5 });
    const us = res.jurisdictions.find((j) => j.code === 'US')!;
    expect(us.teamLocalEntityAnnualUsd).toBe(us.localEntityAnnualUsd * 5);
    expect(us.teamEorAnnualUsd).toBe(us.eorAnnualUsd * 5);
    expect(us.localEntityAnnualVnd).toBe(us.localEntityAnnualUsd * USD_EXCHANGE_RATE);
    expect(res.vietnamB2bVsUsLocal.teamAnnualSavingsUsd).toBe(127_808 * 5);
    expect(res.vietnamB2bVsUsLocal.teamAnnualSavingsVnd).toBe(127_808 * 5 * USD_EXCHANGE_RATE);
  });

  it('updates EOR costs and entity break-even headcount when EOR monthly fee changes', () => {
    const cheapEor = compareGlobalEorCosts({ eorMonthlyFeeUsd: 299 });
    const premiumEor = compareGlobalEorCosts({ eorMonthlyFeeUsd: 899 });

    const deCheap = cheapEor.jurisdictions.find((j) => j.code === 'DE')!;
    const dePremium = premiumEor.jurisdictions.find((j) => j.code === 'DE')!;

    expect(dePremium.eorFeeAnnualUsd - deCheap.eorFeeAnnualUsd).toBe(600 * 12);
    // Higher EOR fee lowers the headcount threshold where opening a GmbH entity breaks even
    expect(dePremium.entityBreakEvenHeadcount).toBeLessThan(deCheap.entityBreakEvenHeadcount);
  });

  it('supports all 4 role salary presets with positive Vietnam B2B savings vs US onshore', () => {
    for (const preset of ROLE_SALARY_PRESETS) {
      const res = compareGlobalEorCosts({ salariesByJurisdiction: preset.salaries });
      expect(res.vietnamB2bVsUsLocal.annualSavingsPerEngineerUsd).toBeGreaterThan(0);
      if (preset.id === 'equal_100k') {
        // At equal $100k salary, pure statutory burden % is lowest in VN vs DE/US/SG
        const vn = res.jurisdictions.find((j) => j.code === 'VN')!;
        const de = res.jurisdictions.find((j) => j.code === 'DE')!;
        const us = res.jurisdictions.find((j) => j.code === 'US')!;
        expect(vn.mandatoryEmployerBurdenPct).toBeLessThan(de.mandatoryEmployerBurdenPct);
        expect(vn.mandatoryEmployerBurdenPct).toBeLessThan(us.mandatoryEmployerBurdenPct);
      }
    }
  });

  it('handles zero salary and zero healthcare gracefully without NaN or negative costs', () => {
    const res = compareGlobalEorCosts({
      salariesByJurisdiction: { VN: 0, SG: 0, DE: 0, US: 0 },
      usHealthcareAnnualUsd: 0,
      eorMonthlyFeeUsd: 0,
    });
    for (const row of res.jurisdictions) {
      expect(row.mandatoryEmployerBurdenUsd).toBe(0);
      expect(row.mandatoryEmployerBurdenPct).toBe(0);
      expect(row.localEntityAnnualUsd).toBe(0);
      expect(row.eorAnnualUsd).toBe(0);
    }
    expect(res.vietnamB2bVsUsLocal.savingsPercent).toBe(0);
  });
});

describe('CodaHR v4.0 — 4-Year ESOP Vesting & 1-Year Cliff Tax Simulator', () => {
  it('enforces strict 0 vested shares for Months 0..11 and exact 25% cliff jump at Month 12', () => {
    const res = simulateEsopVesting({
      optionGrantShares: 60_000,
      strikePriceUsd: 1.0,
      current409AFmvUsd: 2.5,
      exitMultiple: 5,
    });

    expect(res.schedule).toHaveLength(49); // Month 0 through Month 48 inclusive
    for (let m = 0; m < 12; m += 1) {
      expect(res.schedule[m].cumulativeVestedShares).toBe(0);
      expect(res.schedule[m].vestedPercent).toBe(0);
      expect(res.schedule[m].vnNetExitPayoutUsd).toBe(0);
      expect(res.schedule[m].usNetExitPayoutUsd).toBe(0);
    }

    const cliff = res.schedule[12];
    expect(cliff.isCliffMonth).toBe(true);
    expect(cliff.cumulativeVestedShares).toBe(15_000);
    expect(cliff.newlyVestedShares).toBe(15_000);
    expect(cliff.vestedPercent).toBe(25);
    expect(res.cliffUnlockShares).toBe(15_000);
  });

  it('vests exact 1/48th monthly post-cliff and reaches 100% grant at Month 48 with zero drift', () => {
    const res = simulateEsopVesting({
      optionGrantShares: 60_000,
      strikePriceUsd: 1.0,
      current409AFmvUsd: 2.5,
      exitMultiple: 5,
    });

    expect(res.monthlyPostCliffShares).toBe(1_250);
    for (let m = 13; m <= 48; m += 1) {
      expect(res.schedule[m].newlyVestedShares).toBe(1_250);
      expect(res.schedule[m].cumulativeVestedShares).toBe(15_000 + (m - 12) * 1_250);
    }
    expect(res.schedule[48].cumulativeVestedShares).toBe(60_000);
    expect(res.schedule[48].vestedPercent).toBe(100);
  });

  it('reconciles non-divisible option grant shares cleanly at Month 48 with monotonic vesting', () => {
    const res = simulateEsopVesting({
      optionGrantShares: 10_000,
      strikePriceUsd: 0.75,
      current409AFmvUsd: 2.0,
      exitMultiple: 4,
    });

    expect(res.schedule[12].cumulativeVestedShares).toBe(2_500);
    for (let m = 1; m <= 48; m += 1) {
      expect(res.schedule[m].cumulativeVestedShares).toBeGreaterThanOrEqual(
        res.schedule[m - 1].cumulativeVestedShares
      );
    }
    expect(res.schedule[48].cumulativeVestedShares).toBe(10_000);
    const sumNewlyVested = res.schedule.reduce((s, pt) => s + pt.newlyVestedShares, 0);
    expect(sumNewlyVested).toBe(10_000);
  });

  it('computes exact VN 0.1% Securities Transfer Tax vs US 20% Capital Gains Tax at full vest', () => {
    const res = simulateEsopVesting({
      optionGrantShares: 60_000,
      strikePriceUsd: 1.0,
      current409AFmvUsd: 2.5,
      exitMultiple: 5,
    });

    // Exit share price = $2.50 * 5 = $12.50
    expect(res.projectedExitSharePriceUsd).toBe(12.5);
    expect(res.totalExerciseCostUsd).toBe(60_000);
    expect(res.totalGrossExitProceedsUsd).toBe(750_000);
    expect(res.totalGrossSpreadGainUsd).toBe(690_000);

    // VN 0.1% on gross proceeds = $750; VN Net = $690,000 - $750 = $689,250
    expect(res.vnSecuritiesTaxRate).toBe(VN_SECURITIES_TRANSFER_TAX_RATE);
    expect(res.totalVnSecuritiesTaxUsd).toBe(750);
    expect(res.totalVnNetExitPayoutUsd).toBe(689_250);

    // US 20% LTCG on gain = $138,000; US Net = $690,000 - $138,000 = $552,000
    expect(res.usCapitalGainsTaxRate).toBe(US_LTCG_TAX_RATE);
    expect(res.totalUsCapitalGainsTaxUsd).toBe(138_000);
    expect(res.totalUsNetExitPayoutUsd).toBe(552_000);

    // Vietnam tax advantage = $138,000 - $750 = $137,250
    expect(res.vnVsUsTaxSavingsUsd).toBe(137_250);
    expect(res.totalVnNetExitPayoutVnd).toBe(Math.round(689_250 * USD_EXCHANGE_RATE));
  });

  it('computes exact Month-12 Cliff net payout under both VN and US tax regimes', () => {
    const res = simulateEsopVesting({
      optionGrantShares: 60_000,
      strikePriceUsd: 1.0,
      current409AFmvUsd: 2.5,
      exitMultiple: 5,
    });
    const cliff = res.schedule[12];
    expect(cliff.exerciseCostUsd).toBe(15_000);
    expect(cliff.grossExitProceedsUsd).toBe(187_500);
    expect(cliff.grossSpreadGainUsd).toBe(172_500);
    expect(cliff.vnSecuritiesTaxUsd).toBe(187.5);
    expect(cliff.vnNetExitPayoutUsd).toBe(172_312.5);
    expect(cliff.usCapitalGainsTaxUsd).toBe(34_500);
    expect(cliff.usNetExitPayoutUsd).toBe(138_000);
    expect(cliff.vnTaxAdvantageUsd).toBe(34_312.5);
  });

  it('switches selectedNetExitPayoutUsd cleanly between VN_SECURITIES_0_1 and US_LTCG_20', () => {
    const vnView = simulateEsopVesting({
      optionGrantShares: 100_000,
      strikePriceUsd: 2.0,
      current409AFmvUsd: 4.0,
      exitMultiple: 3,
      selectedTaxRegime: 'VN_SECURITIES_0_1',
    });
    const usView = simulateEsopVesting({
      optionGrantShares: 100_000,
      strikePriceUsd: 2.0,
      current409AFmvUsd: 4.0,
      exitMultiple: 3,
      selectedTaxRegime: 'US_LTCG_20',
    });

    expect(vnView.selectedNetExitPayoutUsd).toBe(vnView.totalVnNetExitPayoutUsd);
    expect(usView.selectedNetExitPayoutUsd).toBe(usView.totalUsNetExitPayoutUsd);
    expect(vnView.selectedNetExitPayoutUsd).toBeGreaterThan(usView.selectedNetExitPayoutUsd);
  });

  it('handles underwater options (projected exit <= strike price) with $0 gain and $0 tax', () => {
    const res = simulateEsopVesting({
      optionGrantShares: 50_000,
      strikePriceUsd: 5.0,
      current409AFmvUsd: 2.0,
      exitMultiple: 2, // Exit = $4.00 <= $5.00 strike
    });

    expect(res.isUnderwaterAtExit).toBe(true);
    expect(res.exitSpreadPerShareUsd).toBe(0);
    expect(res.totalGrossSpreadGainUsd).toBe(0);
    expect(res.totalVnSecuritiesTaxUsd).toBe(0);
    expect(res.totalUsCapitalGainsTaxUsd).toBe(0);
    expect(res.totalVnNetExitPayoutUsd).toBe(0);
    expect(res.totalUsNetExitPayoutUsd).toBe(0);
  });

  it('scales exit proceeds and net payout monotonically with exit multiple (2x -> 15x)', () => {
    let prevVnNet = -1;
    let prevUsNet = -1;
    for (const mult of [2, 4, 6, 10, 15]) {
      const res = simulateEsopVesting({
        optionGrantShares: 40_000,
        strikePriceUsd: 1.5,
        current409AFmvUsd: 2.5,
        exitMultiple: mult,
      });
      expect(res.totalVnNetExitPayoutUsd).toBeGreaterThan(prevVnNet);
      expect(res.totalUsNetExitPayoutUsd).toBeGreaterThan(prevUsNet);
      expect(res.totalVnNetExitPayoutUsd).toBeGreaterThan(res.totalUsNetExitPayoutUsd);
      prevVnNet = res.totalVnNetExitPayoutUsd;
      prevUsNet = res.totalUsNetExitPayoutUsd;
    }
  });

  it('generates 4 annual milestones (M12, M24, M36, M48) with 25% / 50% / 75% / 100% vesting', () => {
    const res = simulateEsopVesting({
      optionGrantShares: 120_000,
      strikePriceUsd: 1.0,
      current409AFmvUsd: 3.0,
      exitMultiple: 5,
    });
    expect(res.milestones).toHaveLength(4);
    expect(res.milestones.map((m) => m.month)).toEqual([12, 24, 36, 48]);
    expect(res.milestones.map((m) => m.vestedPercent)).toEqual([25, 50, 75, 100]);
    expect(res.milestones[3].cumulativeVestedShares).toBe(120_000);
  });

  it('supports zero-cliff monthly vesting schedule when cliffMonths = 0', () => {
    const res = simulateEsopVesting({
      optionGrantShares: 48_000,
      strikePriceUsd: 1.0,
      current409AFmvUsd: 2.0,
      exitMultiple: 5,
      cliffMonths: 0,
    });
    expect(res.schedule[1].cumulativeVestedShares).toBe(1_000);
    expect(res.schedule[6].cumulativeVestedShares).toBe(6_000);
    expect(res.schedule[12].isCliffMonth).toBe(false);
    expect(res.schedule[48].cumulativeVestedShares).toBe(48_000);
  });

  it('computes maximum grant tier (250,000 shares @ 15x exit) cleanly without overflow', () => {
    const res = simulateEsopVesting({
      optionGrantShares: 250_000,
      strikePriceUsd: 0.5,
      current409AFmvUsd: 3.0,
      exitMultiple: 15,
    });
    // Exit share price = $45; Gross proceeds = $11,250,000; Exercise = $125,000; Gain = $11,125,000
    expect(res.totalGrossExitProceedsUsd).toBe(11_250_000);
    expect(res.totalExerciseCostUsd).toBe(125_000);
    expect(res.totalGrossSpreadGainUsd).toBe(11_125_000);
    expect(res.totalVnSecuritiesTaxUsd).toBe(11_250);
    expect(res.totalUsCapitalGainsTaxUsd).toBe(2_225_000);
    expect(res.vnVsUsTaxSavingsUsd).toBe(2_213_750);
  });

  it('computes annualizedNetEquityCompUsd accurately as total net payout divided by 4 years', () => {
    const res = simulateEsopVesting({
      optionGrantShares: 60_000,
      strikePriceUsd: 1.0,
      current409AFmvUsd: 2.5,
      exitMultiple: 5,
      selectedTaxRegime: 'VN_SECURITIES_0_1',
    });
    expect(res.annualizedNetEquityCompUsd).toBe(172_312.5); // 689,250 / 4
  });

  it('handles zero option grant gracefully with 0% vested and $0 payout', () => {
    const res = simulateEsopVesting({
      optionGrantShares: 0,
      strikePriceUsd: 1.0,
      current409AFmvUsd: 2.5,
      exitMultiple: 5,
    });
    expect(res.schedule[48].cumulativeVestedShares).toBe(0);
    expect(res.schedule[48].vestedPercent).toBe(0);
    expect(res.totalVnNetExitPayoutUsd).toBe(0);
  });
});
