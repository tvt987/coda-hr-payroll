import { describe, expect, it } from 'vitest';
import {
  DEFAULT_GLOBE_RADIUS,
  EOR_FX_COMPLIANCE_BUFFER_RATE,
  EOR_SEAT_ANNUAL_USD,
  GLOBAL_ENGINEERING_HUBS,
  HUB_ORDER,
  MAX_ESOP_PILLAR_HEIGHT_3D,
  US_ONSHORE_BENCHMARK_ANNUAL_USD,
  applyGlobeRotationXYZ,
  buildAllHqCorridors,
  buildGreatCircleCorridor,
  calculateHubStatutoryEmployerTaxUsd,
  computeCorridorEconomics,
  computeEsop3dPillars,
  computeGlobeTargetRotation,
  computeGreatCircleDistanceKm,
  getGlobalHubNodes,
  latLonToSphere3D,
  sampleCorridorPoint,
  type GlobalHubId,
} from '../globalPayroll3dEngine';

describe('globalPayroll3dEngine — 3D Spherical Projection & Great-Circle Corridors', () => {
  it('defines all 6 global engineering hubs with US San Francisco marked as sole HQ', () => {
    expect(HUB_ORDER).toEqual(['VN', 'SG', 'US', 'DE', 'UK', 'JP']);
    const nodes = getGlobalHubNodes();
    expect(nodes).toHaveLength(6);
    const hqs = nodes.filter((n) => n.isHq);
    expect(hqs).toHaveLength(1);
    expect(hqs[0].id).toBe('US');
    expect(GLOBAL_ENGINEERING_HUBS.VN.labelEn).toContain('Law 109/2025');
  });

  it('maps North Pole (90, 0) and South Pole (-90, 0) accurately onto +/-Y axis', () => {
    const north = latLonToSphere3D(90, 0, 2);
    const south = latLonToSphere3D(-90, 0, 2);
    expect(north.x).toBeCloseTo(0, 6);
    expect(north.y).toBeCloseTo(2, 6);
    expect(north.z).toBeCloseTo(0, 6);

    expect(south.x).toBeCloseTo(0, 6);
    expect(south.y).toBeCloseTo(-2, 6);
    expect(south.z).toBeCloseTo(0, 6);
  });

  it('places every hub strictly on the globe surface radius with unit surface normals', () => {
    const radius = 1.75;
    const nodes = getGlobalHubNodes(radius);
    for (const node of nodes) {
      const mag = Math.hypot(node.position3D.x, node.position3D.y, node.position3D.z);
      const normMag = Math.hypot(node.normal3D.x, node.normal3D.y, node.normal3D.z);
      expect(mag).toBeCloseTo(radius, 6);
      expect(normMag).toBeCloseTo(1, 6);
    }
  });

  it('clamps extreme out-of-bounds latitudes cleanly without producing NaN', () => {
    const extreme = latLonToSphere3D(145, 540, DEFAULT_GLOBE_RADIUS);
    expect(Number.isFinite(extreme.x)).toBe(true);
    expect(Number.isFinite(extreme.y)).toBe(true);
    expect(Number.isFinite(extreme.z)).toBe(true);
    expect(extreme.y).toBeCloseTo(DEFAULT_GLOBE_RADIUS, 6);
  });

  it('rotates every single hub dead-center to +Z camera axis via computeGlobeTargetRotation', () => {
    for (const hubId of HUB_ORDER) {
      const hub = GLOBAL_ENGINEERING_HUBS[hubId];
      const unitPos = latLonToSphere3D(hub.lat, hub.lon, 1);
      const { rotX, rotY } = computeGlobeTargetRotation(hub.lat, hub.lon);
      const rotated = applyGlobeRotationXYZ(unitPos, rotX, rotY);
      expect(rotated.x).toBeCloseTo(0, 5);
      expect(rotated.y).toBeCloseTo(0, 5);
      expect(rotated.z).toBeCloseTo(1, 5);
    }
  });

  it('computes accurate great-circle distance from US San Francisco HQ to VN Ho Chi Minh City', () => {
    const us = GLOBAL_ENGINEERING_HUBS.US;
    const vn = GLOBAL_ENGINEERING_HUBS.VN;
    const km = computeGreatCircleDistanceKm(us.lat, us.lon, vn.lat, vn.lon);
    // Real-world SF -> HCMC great-circle distance is ~12,600 km
    expect(km).toBeGreaterThan(12_300);
    expect(km).toBeLessThan(12_900);
  });

  it('computes accurate great-circle distance from US SF HQ to UK London (~8,600 km)', () => {
    const us = GLOBAL_ENGINEERING_HUBS.US;
    const uk = GLOBAL_ENGINEERING_HUBS.UK;
    const km = computeGreatCircleDistanceKm(us.lat, us.lon, uk.lat, uk.lon);
    expect(km).toBeGreaterThan(8_400);
    expect(km).toBeLessThan(8_900);
  });

  it('builds 5 cross-border HQ corridors strictly clearing the globe surface along every segment', () => {
    const corridors = buildAllHqCorridors(DEFAULT_GLOBE_RADIUS, 40);
    expect(corridors).toHaveLength(5);
    expect(corridors.map((c) => c.id)).toEqual(['US-VN', 'US-SG', 'US-DE', 'US-UK', 'US-JP']);

    for (const corridor of corridors) {
      expect(corridor.points).toHaveLength(41);
      expect(corridor.apexAltitude).toBeGreaterThan(0.2);
      // Every interior point strictly lifts above globe surface
      for (let i = 1; i < corridor.points.length - 1; i += 1) {
        const p = corridor.points[i];
        const r = Math.hypot(p.x, p.y, p.z);
        expect(r).toBeGreaterThan(DEFAULT_GLOBE_RADIUS);
      }
      // Midpoint achieves peak altitude
      const mid = corridor.points[20];
      const midR = Math.hypot(mid.x, mid.y, mid.z);
      expect(midR).toBeCloseTo(DEFAULT_GLOBE_RADIUS + corridor.apexAltitude, 3);
    }
  });

  it('anchors great-circle corridor start and end points directly on US HQ and target hub', () => {
    const corridor = buildGreatCircleCorridor('US', 'VN', DEFAULT_GLOBE_RADIUS, 32);
    const usPos = latLonToSphere3D(GLOBAL_ENGINEERING_HUBS.US.lat, GLOBAL_ENGINEERING_HUBS.US.lon);
    const vnPos = latLonToSphere3D(GLOBAL_ENGINEERING_HUBS.VN.lat, GLOBAL_ENGINEERING_HUBS.VN.lon);
    const first = corridor.points[0];
    const last = corridor.points[corridor.points.length - 1];

    expect(first.x).toBeCloseTo(usPos.x, 5);
    expect(first.y).toBeCloseTo(usPos.y, 5);
    expect(first.z).toBeCloseTo(usPos.z, 5);
    expect(last.x).toBeCloseTo(vnPos.x, 5);
    expect(last.y).toBeCloseTo(vnPos.y, 5);
    expect(last.z).toBeCloseTo(vnPos.z, 5);
  });

  it('samples corridor positions smoothly with clamped t in [0, 1]', () => {
    const corridor = buildGreatCircleCorridor('US', 'JP', DEFAULT_GLOBE_RADIUS, 24);
    const start = sampleCorridorPoint(corridor.points, -0.5);
    const end = sampleCorridorPoint(corridor.points, 1.5);
    const mid = sampleCorridorPoint(corridor.points, 0.5);

    expect(start).toEqual(corridor.points[0]);
    expect(end).toEqual(corridor.points[corridor.points.length - 1]);
    expect(Math.hypot(mid.x, mid.y, mid.z)).toBeGreaterThan(DEFAULT_GLOBE_RADIUS + 0.25);
  });
});

describe('globalPayroll3dEngine — EOR vs Direct B2B Employer Cost & Vietnam Law 109/2025 Math', () => {
  it('computes exact US Onshore benchmark ($205,808 = $180k gross + $25,808 statutory + healthcare)', () => {
    expect(US_ONSHORE_BENCHMARK_ANNUAL_USD).toBe(205_808);
    expect(calculateHubStatutoryEmployerTaxUsd('US', 180_000)).toBe(25_808);
  });

  it('delivers -62.1% savings vs US Onshore and -24.1% savings vs EOR for VN Direct B2B ($78k)', () => {
    const vnB2b = computeCorridorEconomics('VN', 'direct_b2b', 1, 78_000);
    expect(vnB2b.totalAnnualEmployerCostUsd).toBe(78_000);
    expect(vnB2b.statutoryEmployerTaxAnnualUsd).toBe(0);
    expect(vnB2b.eorPlatformFeeAnnualUsd).toBe(0);
    expect(vnB2b.savingsVsUsOnshorePerSeatUsd).toBe(127_808);
    expect(vnB2b.savingsVsUsOnshorePct).toBeCloseTo(62.1, 1);
    expect(vnB2b.savingsVsSameHubEorPct).toBeCloseTo(24.1, 1);
  });

  it('calculates VN EOR platform fee strictly as $599/mo ($7,188/yr) + 14% FX/compliance buffer', () => {
    const vnEor = computeCorridorEconomics('VN', 'eor', 1, 78_000);
    expect(vnEor.eorSeatFeeAnnualUsd).toBe(EOR_SEAT_ANNUAL_USD);
    const expectedBuffer = Math.round(
      (78_000 + vnEor.statutoryEmployerTaxAnnualUsd) * EOR_FX_COMPLIANCE_BUFFER_RATE
    );
    expect(vnEor.eorFxComplianceBufferAnnualUsd).toBe(expectedBuffer);
    expect(vnEor.eorPlatformFeeAnnualUsd).toBe(EOR_SEAT_ANNUAL_USD + expectedBuffer);
    expect(vnEor.totalAnnualEmployerCostUsd).toBe(
      78_000 + vnEor.statutoryEmployerTaxAnnualUsd + vnEor.eorPlatformFeeAnnualUsd
    );
  });

  it('enforces Vietnam Decree 293/2025 BHXH/BHYT/Union & BHTN statutory ceilings at high salaries', () => {
    const stat78k = calculateHubStatutoryEmployerTaxUsd('VN', 78_000);
    const stat150k = calculateHubStatutoryEmployerTaxUsd('VN', 150_000);
    // Above $50,075 annual ceiling, Vietnam employer statutory contributions are strictly capped
    expect(stat78k).toBe(5_869);
    expect(stat150k).toBe(stat78k);
  });

  it('computes authentic Vietnam 2026 Law 109/2025 5-tier PIT & Net savings vs Legacy 2025', () => {
    const vn = computeCorridorEconomics('VN', 'eor', 1, 78_000);
    expect(vn.vnLaw2026).not.toBeNull();
    const law = vn.vnLaw2026!;
    expect(law.rawResult.selfDeduction2026).toBe(15_500_000);
    expect(law.rawResult.dependentDeduction2026).toBe(6_200_000);
    expect(law.rawResult.pit2026Breakdown).toHaveLength(5);
    expect(law.monthlyPit2026Vnd).toBeLessThan(law.monthlyPit2025Vnd);
    expect(law.annualTaxSavingVs2025Vnd).toBeGreaterThan(0);
    expect(vn.employeeNetAnnualUsd).toBeGreaterThan(45_000);
    expect(vn.employeeNetAnnualUsd).toBeLessThan(78_000);
  });

  it('returns null vnLaw2026 metadata for non-Vietnam hubs while still computing valid Net Take-Home', () => {
    const nonVn: GlobalHubId[] = ['SG', 'US', 'DE', 'UK', 'JP'];
    for (const hubId of nonVn) {
      const res = computeCorridorEconomics(hubId, 'eor', 1);
      expect(res.vnLaw2026).toBeNull();
      expect(res.employeeNetAnnualUsd).toBeGreaterThan(0);
      expect(res.employeeNetAnnualUsd).toBeLessThan(res.grossAnnualUsd);
      expect(res.statutoryEmployerTaxAnnualUsd).toBeGreaterThan(0);
    }
  });

  it('guarantees Direct B2B Employer Cost is strictly lower than Global EOR across all 6 hubs', () => {
    for (const hubId of HUB_ORDER) {
      const eor = computeCorridorEconomics(hubId, 'eor', 1);
      const b2b = computeCorridorEconomics(hubId, 'direct_b2b', 1);
      expect(b2b.totalAnnualEmployerCostUsd).toBeLessThan(eor.totalAnnualEmployerCostUsd);
      expect(b2b.savingsVsSameHubEorPerSeatUsd).toBeGreaterThan(0);
      expect(b2b.savingsVsSameHubEorPct).toBeGreaterThan(15);
    }
  });

  it('scales team total employer cost, gross, and savings linearly with headcount', () => {
    const one = computeCorridorEconomics('VN', 'direct_b2b', 1, 78_000);
    const five = computeCorridorEconomics('VN', 'direct_b2b', 5, 78_000);
    const twelve = computeCorridorEconomics('VN', 'eor', 12, 78_000);
    const oneEor = computeCorridorEconomics('VN', 'eor', 1, 78_000);

    expect(five.teamTotalAnnualEmployerCostUsd).toBe(one.totalAnnualEmployerCostUsd * 5);
    expect(five.savingsVsUsOnshoreTeamUsd).toBe(one.savingsVsUsOnshorePerSeatUsd * 5);
    expect(twelve.teamTotalAnnualEmployerCostUsd).toBe(oneEor.totalAnnualEmployerCostUsd * 12);
    expect(twelve.teamEorPlatformFeeAnnualUsd).toBe(oneEor.eorPlatformFeeAnnualUsd * 12);
  });

  it('conserves 3D packet stream flow ratios (net + tax + eorOverhead ~= 1.0) and zeroes crimson EOR sheath in B2B', () => {
    const eor = computeCorridorEconomics('VN', 'eor', 1, 78_000);
    const b2b = computeCorridorEconomics('VN', 'direct_b2b', 1, 78_000);

    const eorSum =
      eor.visuals.netPayRatio + eor.visuals.statutoryTaxRatio + eor.visuals.eorOverheadRatio;
    const b2bSum =
      b2b.visuals.netPayRatio + b2b.visuals.statutoryTaxRatio + b2b.visuals.eorOverheadRatio;

    expect(eorSum).toBeCloseTo(1, 1);
    expect(b2bSum).toBeCloseTo(1, 1);
    expect(eor.visuals.eorOverheadRatio).toBeGreaterThan(0.15);
    expect(eor.visuals.eorSheathOpacity).toBeGreaterThan(0.4);
    expect(b2b.visuals.eorOverheadRatio).toBe(0);
    expect(b2b.visuals.eorSheathOpacity).toBe(0);
    expect(b2b.visuals.tubeRadiusMultiplier).toBeLessThan(eor.visuals.tubeRadiusMultiplier);
    expect(b2b.visuals.packetVelocity).toBeGreaterThan(eor.visuals.packetVelocity);
  });

  it('computes Singapore CPF cap cleanly above SGD 8k/mo ($72k USD annual cap)', () => {
    const sg72k = calculateHubStatutoryEmployerTaxUsd('SG', 72_000);
    const sg140k = calculateHubStatutoryEmployerTaxUsd('SG', 140_000);
    // Both hit the $72k CPF cap (17% * 72k = $12,240) and $102 SDL cap -> $12,342
    expect(sg72k).toBe(12_342);
    expect(sg140k).toBe(12_342);
  });

  it('computes UK Employer National Insurance (15% above threshold + 3% pension)', () => {
    const uk = calculateHubStatutoryEmployerTaxUsd('UK', 125_000);
    const expected = Math.round((125_000 - 6_400) * 0.15) + Math.round(125_000 * 0.03);
    expect(uk).toBe(expected);
  });

  it('computes Japan Shakai Hoken statutory employer contribution caps accurately', () => {
    const jp = calculateHubStatutoryEmployerTaxUsd('JP', 98_000);
    const expected =
      Math.round(60_000 * 0.0915) + Math.round(98_000 * 0.05) + Math.round(98_000 * 0.0165);
    expect(jp).toBe(expected);
  });

  it('handles zero gross salary and out-of-range headcount safely without NaN or negative values', () => {
    const zero = computeCorridorEconomics('DE', 'eor', 0, -5_000);
    expect(zero.headcount).toBe(1);
    expect(zero.grossAnnualUsd).toBe(0);
    expect(zero.totalAnnualEmployerCostUsd).toBe(0);
    expect(zero.employeeNetAnnualUsd).toBe(0);
    expect(zero.eorPlatformFeeAnnualUsd).toBe(0);
  });
});

describe('globalPayroll3dEngine — 3D 48-Month ESOP Cliff & Exit Waterfall Pillars', () => {
  it('generates exactly 4 annual pillars with 25% / 50% / 75% / 100% vesting & Year-1 Cliff flag', () => {
    const res = computeEsop3dPillars(60_000, 1.0, 5);
    expect(res.pillars).toHaveLength(4);
    expect(res.pillars.map((p) => p.year)).toEqual([1, 2, 3, 4]);
    expect(res.pillars.map((p) => p.month)).toEqual([12, 24, 36, 48]);
    expect(res.pillars.map((p) => p.vestedPercent)).toEqual([25, 50, 75, 100]);
    expect(res.pillars.map((p) => p.isCliff)).toEqual([true, false, false, false]);
    expect(res.cliffUnlockOptions).toBe(15_000);
  });

  it('calculates exact strike cost, spread gain, 20% capital gains tax & net payout at 3x / 5x / 10x', () => {
    const sim3 = computeEsop3dPillars(60_000, 1.0, 3);
    const sim5 = computeEsop3dPillars(60_000, 1.0, 5);
    const sim10 = computeEsop3dPillars(60_000, 1.0, 10);

    // 3x: 60k * $3 = $180k gross, $60k strike, $120k spread, $24k LTCG (20%), $96k net
    expect(sim3.totalGrossProceedsUsd).toBe(180_000);
    expect(sim3.totalStrikeCostUsd).toBe(60_000);
    expect(sim3.totalSpreadGainUsd).toBe(120_000);
    expect(sim3.totalCapitalGainsTaxUsd).toBe(24_000);
    expect(sim3.totalNetExercisedPayoutUsd).toBe(96_000);

    // 5x: 60k * $5 = $300k gross, $60k strike, $240k spread, $48k LTCG, $192k net
    expect(sim5.totalGrossProceedsUsd).toBe(300_000);
    expect(sim5.totalCapitalGainsTaxUsd).toBe(48_000);
    expect(sim5.totalNetExercisedPayoutUsd).toBe(192_000);

    // 10x: 60k * $10 = $600k gross, $60k strike, $540k spread, $108k LTCG, $432k net
    expect(sim10.totalGrossProceedsUsd).toBe(600_000);
    expect(sim10.totalCapitalGainsTaxUsd).toBe(108_000);
    expect(sim10.totalNetExercisedPayoutUsd).toBe(432_000);
  });

  it('computes Vietnam 0.1% Securities Transfer Tax advantage vs 20% US LTCG', () => {
    const sim10 = computeEsop3dPillars(60_000, 1.0, 10);
    // 0.1% of $600k = $600 -> VN Net = $540k - $600 = $539,400; Tax savings = $108k - $600 = $107,400
    expect(sim10.totalVnSecuritiesTaxUsd).toBe(600);
    expect(sim10.totalVnNetExercisedPayoutUsd).toBe(539_400);
    expect(sim10.totalVnTaxAdvantageUsd).toBe(107_400);
  });

  it('scales 3D crystalline pillar heights strictly monotonically across Year 1 -> Year 4', () => {
    for (const mult of [3, 5, 10] as const) {
      const res = computeEsop3dPillars(60_000, 1.0, mult);
      for (let i = 1; i < res.pillars.length; i += 1) {
        expect(res.pillars[i].pillarHeight3D).toBeGreaterThan(res.pillars[i - 1].pillarHeight3D);
      }
    }
  });

  it('physically elevates 3D monolith pillar heights as Exit Multiple rises from 3x -> 5x -> 10x', () => {
    const p3 = computeEsop3dPillars(60_000, 1.0, 3);
    const p5 = computeEsop3dPillars(60_000, 1.0, 5);
    const p10 = computeEsop3dPillars(60_000, 1.0, 10);

    expect(p3.pillars[3].pillarHeight3D).toBeLessThan(p5.pillars[3].pillarHeight3D);
    expect(p5.pillars[3].pillarHeight3D).toBeLessThan(p10.pillars[3].pillarHeight3D);
    expect(p10.pillars[3].pillarHeight3D).toBeCloseTo(MAX_ESOP_PILLAR_HEIGHT_3D, 2);
  });

  it('partitions each 3D pillar height cleanly into Strike + Tax + Net segments summing to pillarHeight3D', () => {
    const sim = computeEsop3dPillars(80_000, 1.25, 10);
    for (const pillar of sim.pillars) {
      const segmentSum =
        pillar.strikeSegmentHeight3D + pillar.taxSegmentHeight3D + pillar.netSegmentHeight3D;
      expect(segmentSum).toBeCloseTo(pillar.pillarHeight3D, 2);
      expect(pillar.strikeSegmentHeight3D).toBeGreaterThan(0);
      expect(pillar.taxSegmentHeight3D).toBeGreaterThan(0);
      expect(pillar.netSegmentHeight3D).toBeGreaterThan(pillar.taxSegmentHeight3D);
    }
  });

  it('maintains exact Month-12 Cliff proportion (25% of Year-4 totals)', () => {
    const sim = computeEsop3dPillars(100_000, 2.0, 5);
    expect(sim.cliffUnlockOptions).toBe(25_000);
    expect(sim.cliffNetPayoutUsd).toBeCloseTo(sim.totalNetExercisedPayoutUsd * 0.25, 2);
    expect(sim.cliffVnNetPayoutUsd).toBeCloseTo(sim.totalVnNetExercisedPayoutUsd * 0.25, 2);
  });

  it('handles zero option grant gracefully with minimum non-crashing base pillar heights', () => {
    const zero = computeEsop3dPillars(0, 1.0, 5);
    expect(zero.totalNetExercisedPayoutUsd).toBe(0);
    expect(zero.totalCapitalGainsTaxUsd).toBe(0);
    expect(zero.pillars.every((p) => p.pillarHeight3D > 0)).toBe(true);
  });
});
