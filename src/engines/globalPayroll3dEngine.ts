import { calculateGrossToNet, type PayrollResult } from './payroll2026';
import { USD_EXCHANGE_RATE } from './pricing';

export type GlobalHubId = 'VN' | 'SG' | 'US' | 'DE' | 'UK' | 'JP';
export type PayrollEngagementMode = 'eor' | 'direct_b2b';
export type EsopExitMultiple = 3 | 5 | 10;
export type GlobeCameraMode = 'global_corridors' | 'vietnam_law_2026' | 'esop_48m_monolith';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface GlobalHubMetadata {
  id: GlobalHubId;
  code: GlobalHubId;
  city: string;
  countryEn: string;
  countryVi: string;
  labelEn: string;
  labelVi: string;
  shortTag: string;
  lat: number;
  lon: number;
  isHq: boolean;
  defaultGrossUsd: number;
  currencyCode: string;
  timezoneLabel: string;
  accentHex: string;
  statutorySummaryEn: string;
  statutorySummaryVi: string;
}

export interface GlobalHubNode extends GlobalHubMetadata {
  position3D: Vec3;
  normal3D: Vec3;
}

export interface CorridorGeometryData {
  id: string;
  fromHubId: GlobalHubId;
  toHubId: GlobalHubId;
  distanceKm: number;
  angularSpanRad: number;
  apexAltitude: number;
  controlPoints: [Vec3, Vec3, Vec3, Vec3];
  points: Vec3[];
}

export interface VnLaw2026CorridorSummary {
  monthlyGrossVnd: number;
  monthlyNet2026Vnd: number;
  monthlyPit2026Vnd: number;
  monthlyPit2025Vnd: number;
  monthlyEmpInsuranceVnd: number;
  monthlyTaxSavingVs2025Vnd: number;
  annualTaxSavingVs2025Vnd: number;
  annualTaxSavingVs2025Usd: number;
  effectivePitRate2026Pct: number;
  rawResult: PayrollResult;
}

export interface CorridorFlowVisuals {
  netPayRatio: number;
  statutoryTaxRatio: number;
  eorOverheadRatio: number;
  tubeRadiusMultiplier: number;
  packetVelocity: number;
  eorSheathOpacity: number;
}

export interface CorridorEconomicsResult {
  hubId: GlobalHubId;
  hub: GlobalHubMetadata;
  mode: PayrollEngagementMode;
  headcount: number;

  // Per-seat annual figures (USD)
  grossAnnualUsd: number;
  employeeNetAnnualUsd: number;
  employeeTaxAndInsAnnualUsd: number;
  statutoryEmployerTaxAnnualUsd: number;
  eorSeatFeeAnnualUsd: number;
  eorFxComplianceBufferAnnualUsd: number;
  eorPlatformFeeAnnualUsd: number;
  totalAnnualEmployerCostUsd: number;
  employerBurdenPct: number;

  // Team-scaled annual figures (USD)
  teamGrossAnnualUsd: number;
  teamEmployeeNetAnnualUsd: number;
  teamStatutoryTaxAnnualUsd: number;
  teamEorPlatformFeeAnnualUsd: number;
  teamTotalAnnualEmployerCostUsd: number;

  // Benchmarks & Direct B2B Savings
  usOnshoreBaselineAnnualUsd: number;
  sameHubEorAnnualUsd: number;
  sameHubB2bAnnualUsd: number;
  savingsVsUsOnshorePerSeatUsd: number;
  savingsVsUsOnshoreTeamUsd: number;
  savingsVsUsOnshorePct: number;
  savingsVsSameHubEorPerSeatUsd: number;
  savingsVsSameHubEorTeamUsd: number;
  savingsVsSameHubEorPct: number;

  // VND equivalents
  totalAnnualEmployerCostVnd: number;
  employeeNetAnnualVnd: number;
  savingsVsUsOnshoreTeamVnd: number;

  // 3D Packet Stream & Corridor Rendering telemetry
  visuals: CorridorFlowVisuals;

  // Vietnam 2026 Law 109/2025 exact breakdown when hubId === 'VN'
  vnLaw2026: VnLaw2026CorridorSummary | null;
}

export interface Esop3dPillar {
  year: 1 | 2 | 3 | 4;
  month: 12 | 24 | 36 | 48;
  labelEn: string;
  labelVi: string;
  shortLabel: string;
  isCliff: boolean;
  vestedPercent: 25 | 50 | 75 | 100;
  vestedOptions: number;
  grossProceedsUsd: number;
  strikeCostUsd: number;
  spreadGainUsd: number;
  capitalGainsTaxUsd: number;
  vnSecuritiesTaxUsd: number;
  netExercisedPayoutUsd: number;
  vnNetExercisedPayoutUsd: number;
  vnTaxAdvantageUsd: number;
  pillarHeight3D: number;
  strikeSegmentHeight3D: number;
  taxSegmentHeight3D: number;
  netSegmentHeight3D: number;
}

export interface Esop3dWaterfallResult {
  grantOptions: number;
  strikeUsd: number;
  exitMultiple: EsopExitMultiple;
  exitSharePriceUsd: number;
  cliffUnlockOptions: number;
  cliffNetPayoutUsd: number;
  cliffVnNetPayoutUsd: number;
  totalStrikeCostUsd: number;
  totalGrossProceedsUsd: number;
  totalSpreadGainUsd: number;
  totalCapitalGainsTaxUsd: number;
  totalVnSecuritiesTaxUsd: number;
  totalNetExercisedPayoutUsd: number;
  totalVnNetExercisedPayoutUsd: number;
  totalVnTaxAdvantageUsd: number;
  pillars: [Esop3dPillar, Esop3dPillar, Esop3dPillar, Esop3dPillar];
}

// ============================================================================
// STATUTORY & 3D ARCHITECTURAL CONSTANTS
// ============================================================================

export const DEFAULT_GLOBE_RADIUS = 1.48;
export const EARTH_RADIUS_KM = 6_371;

export const EOR_SEAT_MONTHLY_USD = 599;
export const EOR_SEAT_ANNUAL_USD = EOR_SEAT_MONTHLY_USD * 12; // $7,188/yr
export const EOR_FX_COMPLIANCE_BUFFER_RATE = 0.14; // 14% FX & statutory compliance buffer

export const US_ONSHORE_BENCHMARK_GROSS_USD = 180_000;
export const US_ONSHORE_HEALTHCARE_ANNUAL_USD = 12_000;

export const VN_BHXH_BHYT_ANNUAL_CAP_USD = Math.round((50_600_000 * 12) / USD_EXCHANGE_RATE); // $23,859
export const VN_BHTN_ANNUAL_CAP_USD = Math.round((106_200_000 * 12) / USD_EXCHANGE_RATE); // $50,075

export const ESOP_CAPITAL_GAINS_TAX_RATE = 0.2; // 20% LTCG
export const ESOP_VN_SECURITIES_TAX_RATE = 0.001; // 0.1% VN securities transfer tax
export const MAX_ESOP_PILLAR_HEIGHT_3D = 2.45;

export const HUB_ORDER: readonly GlobalHubId[] = ['VN', 'SG', 'US', 'DE', 'UK', 'JP'] as const;

export const GLOBAL_ENGINEERING_HUBS: Record<GlobalHubId, GlobalHubMetadata> = {
  VN: {
    id: 'VN',
    code: 'VN',
    city: 'Ho Chi Minh City',
    countryEn: 'Vietnam',
    countryVi: 'Việt Nam',
    labelEn: 'VN Ho Chi Minh — Law 109/2025',
    labelVi: 'VN TP.HCM — Luật 109/2025',
    shortTag: 'VN · HCMC',
    lat: 10.8231,
    lon: 106.6297,
    isHq: false,
    defaultGrossUsd: 78_000,
    currencyCode: 'VND',
    timezoneLabel: 'UTC+7 · 4–6h US/EU Overlap',
    accentHex: '#059669',
    statutorySummaryEn: 'Law 109/2025 5-Tier PIT (15.5M/6.2M) + 23.5% Capped BHXH/BHYT/BHTN/Union',
    statutorySummaryVi: 'Luật 109/2025 5 bậc (15.5tr/6.2tr) + 23.5% BHXH/BHYT/BHTN/KPCĐ có trần',
  },
  SG: {
    id: 'SG',
    code: 'SG',
    city: 'Singapore',
    countryEn: 'Singapore',
    countryVi: 'Singapore',
    labelEn: 'SG Singapore',
    labelVi: 'SG Singapore',
    shortTag: 'SG · CBD',
    lat: 1.3521,
    lon: 103.8198,
    isHq: false,
    defaultGrossUsd: 115_000,
    currencyCode: 'SGD',
    timezoneLabel: 'UTC+8 · APAC Hub',
    accentHex: '#2563eb',
    statutorySummaryEn: '17.0% Employer CPF (SGD 8k/mo OW cap) + 0.25% SDL',
    statutorySummaryVi: '17.0% CPF Chủ DN (trần SGD 8k/th) + 0.25% SDL',
  },
  US: {
    id: 'US',
    code: 'US',
    city: 'San Francisco',
    countryEn: 'United States',
    countryVi: 'Hoa Kỳ',
    labelEn: 'US San Francisco HQ',
    labelVi: 'US San Francisco HQ',
    shortTag: 'US · SF HQ',
    lat: 37.7749,
    lon: -122.4194,
    isHq: true,
    defaultGrossUsd: 180_000,
    currencyCode: 'USD',
    timezoneLabel: 'UTC-8 · Global HQ',
    accentHex: '#4f46e5',
    statutorySummaryEn: 'FICA (6.2% OASDI + 1.45% Medicare) + FUTA/SUTA + $12k Healthcare',
    statutorySummaryVi: 'FICA (6.2% OASDI + 1.45% Medicare) + FUTA/SUTA + Bảo hiểm $12k',
  },
  DE: {
    id: 'DE',
    code: 'DE',
    city: 'Berlin',
    countryEn: 'Germany',
    countryVi: 'Đức',
    labelEn: 'DE Berlin',
    labelVi: 'DE Berlin',
    shortTag: 'DE · BER',
    lat: 52.52,
    lon: 13.405,
    isHq: false,
    defaultGrossUsd: 105_000,
    currencyCode: 'EUR',
    timezoneLabel: 'UTC+1 · EU Core',
    accentHex: '#0284c7',
    statutorySummaryEn: '20.5% Employer Social Security (Pension, Health, Care, Unemp)',
    statutorySummaryVi: '20.5% An sinh XH Chủ DN (Hưu trí, Y tế, Chăm sóc, Thất nghiệp)',
  },
  UK: {
    id: 'UK',
    code: 'UK',
    city: 'London',
    countryEn: 'United Kingdom',
    countryVi: 'Vương quốc Anh',
    labelEn: 'UK London',
    labelVi: 'UK London',
    shortTag: 'UK · LON',
    lat: 51.5074,
    lon: -0.1278,
    isHq: false,
    defaultGrossUsd: 125_000,
    currencyCode: 'GBP',
    timezoneLabel: 'UTC+0 · EMEA Hub',
    accentHex: '#6366f1',
    statutorySummaryEn: '15.0% Employer National Insurance + 3.0% Auto-Enrolment Pension',
    statutorySummaryVi: '15.0% Bảo hiểm Quốc gia NI + 3.0% Hưu trí bắt buộc',
  },
  JP: {
    id: 'JP',
    code: 'JP',
    city: 'Tokyo',
    countryEn: 'Japan',
    countryVi: 'Nhật Bản',
    labelEn: 'JP Tokyo',
    labelVi: 'JP Tokyo',
    shortTag: 'JP · TYO',
    lat: 35.6762,
    lon: 139.6503,
    isHq: false,
    defaultGrossUsd: 98_000,
    currencyCode: 'JPY',
    timezoneLabel: 'UTC+9 · East Asia',
    accentHex: '#0d9488',
    statutorySummaryEn: '15.8% Shakai Hoken (Welfare Pension, Health & Employment Ins.)',
    statutorySummaryVi: '15.8% Shakai Hoken (Hưu trí, Y tế & Bảo hiểm Lao động)',
  },
};

const DEG2RAD = Math.PI / 180;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

// ============================================================================
// 1. DETERMINISTIC 3D SPHERICAL GEOMETRY & GREAT-CIRCLE CORRIDOR MATH
// ============================================================================

/**
 * Converts geographic (latitude, longitude) degrees into right-handed 3D Cartesian
 * coordinates on a Three.js sphere of radius `radius`.
 */
export function latLonToSphere3D(
  latDeg: number,
  lonDeg: number,
  radius = DEFAULT_GLOBE_RADIUS
): Vec3 {
  const safeLat = clamp(latDeg, -90, 90);
  const safeRadius = Math.max(0.01, radius);
  const phi = (90 - safeLat) * DEG2RAD;
  const theta = (lonDeg + 180) * DEG2RAD;

  return {
    x: -safeRadius * Math.sin(phi) * Math.cos(theta),
    y: safeRadius * Math.cos(phi),
    z: safeRadius * Math.sin(phi) * Math.sin(theta),
  };
}

/**
 * Computes exact Euler (rotX, rotY) in 'XYZ' order so rotating the globe brings
 * the given (lat, lon) directly onto the +Z front-facing axis toward the viewer.
 */
export function computeGlobeTargetRotation(
  latDeg: number,
  lonDeg: number
): { rotX: number; rotY: number } {
  const unit = latLonToSphere3D(latDeg, lonDeg, 1);
  const rotY = Math.atan2(-unit.x, unit.z);
  const horizDist = Math.hypot(unit.x, unit.z);
  const rotX = Math.atan2(unit.y, horizDist);
  return { rotX, rotY };
}

/**
 * Applies Three.js 'XYZ' Euler rotation (Ry first, then Rx) to a 3D vector.
 */
export function applyGlobeRotationXYZ(point: Vec3, rotX: number, rotY: number): Vec3 {
  const cosY = Math.cos(rotY);
  const sinY = Math.sin(rotY);
  const x1 = point.x * cosY + point.z * sinY;
  const y1 = point.y;
  const z1 = -point.x * sinY + point.z * cosY;

  const cosX = Math.cos(rotX);
  const sinX = Math.sin(rotX);
  return {
    x: x1,
    y: y1 * cosX - z1 * sinX,
    z: y1 * sinX + z1 * cosX,
  };
}

export function getGlobalHubNodes(radius = DEFAULT_GLOBE_RADIUS): GlobalHubNode[] {
  return HUB_ORDER.map((id) => {
    const meta = GLOBAL_ENGINEERING_HUBS[id];
    const normal3D = latLonToSphere3D(meta.lat, meta.lon, 1);
    const position3D = {
      x: normal3D.x * radius,
      y: normal3D.y * radius,
      z: normal3D.z * radius,
    };
    return {
      ...meta,
      position3D,
      normal3D,
    };
  });
}

export function computeGreatCircleDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const dLat = (lat2 - lat1) * DEG2RAD;
  const dLon = (lon2 - lon1) * DEG2RAD;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * DEG2RAD) *
      Math.cos(lat2 * DEG2RAD) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
  return Math.round(EARTH_RADIUS_KM * c);
}

function slerpUnitVec3(u: Vec3, v: Vec3, t: number, omega: number): Vec3 {
  if (omega < 1e-5) {
    return {
      x: u.x + (v.x - u.x) * t,
      y: u.y + (v.y - u.y) * t,
      z: u.z + (v.z - u.z) * t,
    };
  }
  const sinOmega = Math.sin(omega);
  const w1 = Math.sin((1 - t) * omega) / sinOmega;
  const w2 = Math.sin(t * omega) / sinOmega;
  return {
    x: u.x * w1 + v.x * w2,
    y: u.y * w1 + v.y * w2,
    z: u.z * w1 + v.z * w2,
  };
}

/**
 * Generates a raised great-circle cross-border payroll corridor arc between two hubs
 * using spherical SLERP + sinusoidal elevation so arcs gracefully clear the globe surface.
 */
export function buildGreatCircleCorridor(
  fromHubId: GlobalHubId,
  toHubId: GlobalHubId,
  radius = DEFAULT_GLOBE_RADIUS,
  segments = 48
): CorridorGeometryData {
  const fromMeta = GLOBAL_ENGINEERING_HUBS[fromHubId];
  const toMeta = GLOBAL_ENGINEERING_HUBS[toHubId];
  const safeSegments = Math.max(8, Math.min(128, Math.round(segments)));

  const u = latLonToSphere3D(fromMeta.lat, fromMeta.lon, 1);
  const v = latLonToSphere3D(toMeta.lat, toMeta.lon, 1);
  const dot = clamp(u.x * v.x + u.y * v.y + u.z * v.z, -1, 1);
  const angularSpanRad = Math.acos(dot);
  const distanceKm = computeGreatCircleDistanceKm(
    fromMeta.lat,
    fromMeta.lon,
    toMeta.lat,
    toMeta.lon
  );

  // Scale altitude smoothly with angular distance so trans-Pacific corridors soar elegantly
  const apexAltitude = radius * (0.14 + 0.34 * Math.sin(angularSpanRad / 2));

  const points: Vec3[] = [];
  for (let i = 0; i <= safeSegments; i += 1) {
    const t = i / safeSegments;
    const dir = slerpUnitVec3(u, v, t, angularSpanRad);
    const lift = Math.sin(Math.PI * t) * apexAltitude;
    const r = radius + lift;
    points.push({
      x: dir.x * r,
      y: dir.y * r,
      z: dir.z * r,
    });
  }

  const p0 = points[0];
  const p3 = points[points.length - 1];
  const cp1Dir = slerpUnitVec3(u, v, 0.33, angularSpanRad);
  const cp2Dir = slerpUnitVec3(u, v, 0.67, angularSpanRad);
  const cpRadius = radius + apexAltitude * 1.15;

  const cp1: Vec3 = {
    x: cp1Dir.x * cpRadius,
    y: cp1Dir.y * cpRadius,
    z: cp1Dir.z * cpRadius,
  };
  const cp2: Vec3 = {
    x: cp2Dir.x * cpRadius,
    y: cp2Dir.y * cpRadius,
    z: cp2Dir.z * cpRadius,
  };

  return {
    id: `${fromHubId}-${toHubId}`,
    fromHubId,
    toHubId,
    distanceKm,
    angularSpanRad,
    apexAltitude,
    controlPoints: [p0, cp1, cp2, p3],
    points,
  };
}

export function buildAllHqCorridors(
  radius = DEFAULT_GLOBE_RADIUS,
  segments = 48
): CorridorGeometryData[] {
  const targets: GlobalHubId[] = ['VN', 'SG', 'DE', 'UK', 'JP'];
  return targets.map((hubId) => buildGreatCircleCorridor('US', hubId, radius, segments));
}

export function sampleCorridorPoint(points: readonly Vec3[], t: number): Vec3 {
  if (points.length === 0) return { x: 0, y: 0, z: 0 };
  if (points.length === 1) return points[0];
  const clamped = clamp(t, 0, 1);
  const scaled = clamped * (points.length - 1);
  const idx = Math.min(points.length - 2, Math.floor(scaled));
  const frac = scaled - idx;
  const a = points[idx];
  const b = points[idx + 1];
  return {
    x: a.x + (b.x - a.x) * frac,
    y: a.y + (b.y - a.y) * frac,
    z: a.z + (b.z - a.z) * frac,
  };
}

// ============================================================================
// 2. EOR VS DIRECT B2B CROSS-BORDER PAYROLL ECONOMICS ENGINE
// ============================================================================

export function calculateHubStatutoryEmployerTaxUsd(
  hubId: GlobalHubId,
  annualGrossUsd: number
): number {
  const safeGross = Math.max(0, Math.round(annualGrossUsd));
  if (safeGross === 0) return 0;

  switch (hubId) {
    case 'VN': {
      // Vietnam Decree 293/2025: 17.5% BHXH + 3% BHYT + 2% Trade Union (cap 50.6M/mo) + 1% BHTN (cap 106.2M/mo)
      const bhxhBase = Math.min(safeGross, VN_BHXH_BHYT_ANNUAL_CAP_USD);
      const bhtnBase = Math.min(safeGross, VN_BHTN_ANNUAL_CAP_USD);
      return (
        Math.round(bhxhBase * 0.175) +
        Math.round(bhxhBase * 0.03) +
        Math.round(bhxhBase * 0.02) +
        Math.round(bhtnBase * 0.01)
      );
    }
    case 'SG': {
      const cpfBase = Math.min(safeGross, 72_000);
      const sdl = Math.min(102, Math.round(safeGross * 0.0025));
      return Math.round(cpfBase * 0.17) + sdl;
    }
    case 'US': {
      const oasdiBase = Math.min(safeGross, 176_100);
      const futaBase = Math.min(safeGross, 7_000);
      return (
        Math.round(oasdiBase * 0.062) +
        Math.round(safeGross * 0.0145) +
        Math.round(futaBase * 0.04) +
        US_ONSHORE_HEALTHCARE_ANNUAL_USD
      );
    }
    case 'DE': {
      const pensionBase = Math.min(safeGross, 104_000);
      const healthBase = Math.min(safeGross, 71_600);
      return (
        Math.round(pensionBase * 0.093) +
        Math.round(pensionBase * 0.013) +
        Math.round(healthBase * 0.081) +
        Math.round(healthBase * 0.018)
      );
    }
    case 'UK': {
      const niTaxable = Math.max(0, safeGross - 6_400);
      return Math.round(niTaxable * 0.15) + Math.round(safeGross * 0.03);
    }
    case 'JP': {
      const pensionBase = Math.min(safeGross, 60_000);
      const healthBase = Math.min(safeGross, 105_000);
      return (
        Math.round(pensionBase * 0.0915) +
        Math.round(healthBase * 0.05) +
        Math.round(safeGross * 0.0165)
      );
    }
  }
}

export const US_ONSHORE_BENCHMARK_ANNUAL_USD =
  US_ONSHORE_BENCHMARK_GROSS_USD +
  calculateHubStatutoryEmployerTaxUsd('US', US_ONSHORE_BENCHMARK_GROSS_USD); // $205,808

function calculateNonVnEmployeeTaxAndInsUsd(hubId: Exclude<GlobalHubId, 'VN'>, grossUsd: number): number {
  const g = Math.max(0, Math.round(grossUsd));
  if (g === 0) return 0;

  switch (hubId) {
    case 'SG': {
      const empCpf = Math.round(Math.min(g, 72_000) * 0.2);
      const taxable = Math.max(0, g - empCpf - 14_000);
      const irasPit = Math.round(taxable * 0.115);
      return Math.min(g, empCpf + irasPit);
    }
    case 'US': {
      const empFica = Math.round(Math.min(g, 176_100) * 0.062) + Math.round(g * 0.0145);
      const fedAndState = Math.round(Math.max(0, g - 14_600) * 0.275);
      return Math.min(g, empFica + fedAndState);
    }
    case 'DE': {
      const empSocial =
        Math.round(Math.min(g, 104_000) * 0.106) + Math.round(Math.min(g, 71_600) * 0.099);
      const incomeTax = Math.round(Math.max(0, g - empSocial - 12_000) * 0.28);
      return Math.min(g, empSocial + incomeTax);
    }
    case 'UK': {
      const empNi = Math.round(Math.max(0, Math.min(g, 64_000) - 16_000) * 0.08) +
        Math.round(Math.max(0, g - 64_000) * 0.02);
      const paye =
        Math.round(Math.max(0, Math.min(g, 64_000) - 16_000) * 0.2) +
        Math.round(Math.max(0, g - 64_000) * 0.4);
      return Math.min(g, empNi + paye);
    }
    case 'JP': {
      const empShakai =
        Math.round(Math.min(g, 60_000) * 0.0915) + Math.round(Math.min(g, 105_000) * 0.056);
      const incomeAndResident = Math.round(Math.max(0, g - empShakai - 9_500) * 0.21);
      return Math.min(g, empShakai + incomeAndResident);
    }
  }
}

/**
 * Deterministic EOR vs Direct B2B Employer Cost & Employee Net Take-Home Engine.
 * For Vietnam (`VN`), directly invokes Vietnam 2026 Law 109/2025 5-tier PIT & Decree 293/2025 BHXH caps.
 */
export function computeCorridorEconomics(
  hubId: GlobalHubId,
  mode: PayrollEngagementMode,
  headcount = 1,
  grossUsd?: number
): CorridorEconomicsResult {
  const hub = GLOBAL_ENGINEERING_HUBS[hubId];
  const safeHeadcount = Math.max(1, Math.min(1_000, Math.round(headcount)));
  const grossAnnualUsd = Math.max(0, Math.round(grossUsd ?? hub.defaultGrossUsd));

  // Employee Net Take-Home calculation
  let employeeNetAnnualUsd: number;
  let employeeTaxAndInsAnnualUsd: number;
  let vnLaw2026: VnLaw2026CorridorSummary | null = null;

  if (hubId === 'VN') {
    const monthlyGrossVnd = Math.round((grossAnnualUsd / 12) * USD_EXCHANGE_RATE);
    const vnPayroll = calculateGrossToNet({
      grossSalary: monthlyGrossVnd,
      dependents: 1,
      region: 'I',
      insuranceMode: 'full',
    });

    const annualNetUsd = Math.round((vnPayroll.net2026 * 12) / USD_EXCHANGE_RATE);
    employeeNetAnnualUsd = Math.min(grossAnnualUsd, Math.max(0, annualNetUsd));
    employeeTaxAndInsAnnualUsd = Math.max(0, grossAnnualUsd - employeeNetAnnualUsd);

    vnLaw2026 = {
      monthlyGrossVnd: vnPayroll.grossSalary,
      monthlyNet2026Vnd: vnPayroll.net2026,
      monthlyPit2026Vnd: vnPayroll.pit2026,
      monthlyPit2025Vnd: vnPayroll.pit2025,
      monthlyEmpInsuranceVnd: vnPayroll.employeeInsurance.total,
      monthlyTaxSavingVs2025Vnd: vnPayroll.monthlyTaxSaving,
      annualTaxSavingVs2025Vnd: vnPayroll.annualTaxSaving,
      annualTaxSavingVs2025Usd: Math.round(vnPayroll.annualTaxSaving / USD_EXCHANGE_RATE),
      effectivePitRate2026Pct: round2(vnPayroll.effectiveTaxRate2026),
      rawResult: vnPayroll,
    };
  } else {
    employeeTaxAndInsAnnualUsd = calculateNonVnEmployeeTaxAndInsUsd(hubId, grossAnnualUsd);
    employeeNetAnnualUsd = Math.max(0, grossAnnualUsd - employeeTaxAndInsAnnualUsd);
  }

  // Statutory & EOR cost stack
  const fullStatutoryEmployerTaxUsd = calculateHubStatutoryEmployerTaxUsd(hubId, grossAnnualUsd);
  const fullEorSeatFeeAnnualUsd = grossAnnualUsd > 0 ? EOR_SEAT_ANNUAL_USD : 0;
  const fullEorFxComplianceBufferUsd =
    grossAnnualUsd > 0
      ? Math.round((grossAnnualUsd + fullStatutoryEmployerTaxUsd) * EOR_FX_COMPLIANCE_BUFFER_RATE)
      : 0;
  const fullEorPlatformFeeUsd = fullEorSeatFeeAnnualUsd + fullEorFxComplianceBufferUsd;

  const sameHubEorAnnualUsd = grossAnnualUsd + fullStatutoryEmployerTaxUsd + fullEorPlatformFeeUsd;
  const sameHubB2bAnnualUsd = grossAnnualUsd;

  const isEor = mode === 'eor';
  const statutoryEmployerTaxAnnualUsd = isEor ? fullStatutoryEmployerTaxUsd : 0;
  const eorSeatFeeAnnualUsd = isEor ? fullEorSeatFeeAnnualUsd : 0;
  const eorFxComplianceBufferAnnualUsd = isEor ? fullEorFxComplianceBufferUsd : 0;
  const eorPlatformFeeAnnualUsd = isEor ? fullEorPlatformFeeUsd : 0;
  const totalAnnualEmployerCostUsd =
    grossAnnualUsd + statutoryEmployerTaxAnnualUsd + eorPlatformFeeAnnualUsd;

  const employerBurdenPct =
    grossAnnualUsd > 0
      ? round2(((totalAnnualEmployerCostUsd - grossAnnualUsd) / grossAnnualUsd) * 100)
      : 0;

  // Savings comparisons
  const usOnshoreBaselineAnnualUsd = US_ONSHORE_BENCHMARK_ANNUAL_USD;
  const savingsVsUsOnshorePerSeatUsd = usOnshoreBaselineAnnualUsd - totalAnnualEmployerCostUsd;
  const savingsVsUsOnshorePct =
    usOnshoreBaselineAnnualUsd > 0
      ? round2((savingsVsUsOnshorePerSeatUsd / usOnshoreBaselineAnnualUsd) * 100)
      : 0;

  const savingsVsSameHubEorPerSeatUsd = sameHubEorAnnualUsd - totalAnnualEmployerCostUsd;
  const savingsVsSameHubEorPct =
    sameHubEorAnnualUsd > 0
      ? round2((savingsVsSameHubEorPerSeatUsd / sameHubEorAnnualUsd) * 100)
      : 0;

  // 3D Corridor stream allocation (normalized to sum to 1.0)
  const denom = Math.max(1, totalAnnualEmployerCostUsd);
  const netPayRatio = clamp(employeeNetAnnualUsd / denom, 0, 1);
  const eorOverheadRatio = clamp(eorPlatformFeeAnnualUsd / denom, 0, 1);
  const statutoryTaxRatio = clamp(1 - netPayRatio - eorOverheadRatio, 0, 1);

  const visuals: CorridorFlowVisuals = {
    netPayRatio: round2(netPayRatio),
    statutoryTaxRatio: round2(statutoryTaxRatio),
    eorOverheadRatio: round2(eorOverheadRatio),
    tubeRadiusMultiplier: isEor ? 1.58 : 0.84,
    packetVelocity: isEor ? 0.88 : 1.38,
    eorSheathOpacity: isEor ? 0.52 : 0,
  };

  return {
    hubId,
    hub,
    mode,
    headcount: safeHeadcount,
    grossAnnualUsd,
    employeeNetAnnualUsd,
    employeeTaxAndInsAnnualUsd,
    statutoryEmployerTaxAnnualUsd,
    eorSeatFeeAnnualUsd,
    eorFxComplianceBufferAnnualUsd,
    eorPlatformFeeAnnualUsd,
    totalAnnualEmployerCostUsd,
    employerBurdenPct,
    teamGrossAnnualUsd: grossAnnualUsd * safeHeadcount,
    teamEmployeeNetAnnualUsd: employeeNetAnnualUsd * safeHeadcount,
    teamStatutoryTaxAnnualUsd: statutoryEmployerTaxAnnualUsd * safeHeadcount,
    teamEorPlatformFeeAnnualUsd: eorPlatformFeeAnnualUsd * safeHeadcount,
    teamTotalAnnualEmployerCostUsd: totalAnnualEmployerCostUsd * safeHeadcount,
    usOnshoreBaselineAnnualUsd,
    sameHubEorAnnualUsd,
    sameHubB2bAnnualUsd,
    savingsVsUsOnshorePerSeatUsd,
    savingsVsUsOnshoreTeamUsd: savingsVsUsOnshorePerSeatUsd * safeHeadcount,
    savingsVsUsOnshorePct,
    savingsVsSameHubEorPerSeatUsd,
    savingsVsSameHubEorTeamUsd: savingsVsSameHubEorPerSeatUsd * safeHeadcount,
    savingsVsSameHubEorPct,
    totalAnnualEmployerCostVnd: totalAnnualEmployerCostUsd * USD_EXCHANGE_RATE,
    employeeNetAnnualVnd: employeeNetAnnualUsd * USD_EXCHANGE_RATE,
    savingsVsUsOnshoreTeamVnd: savingsVsUsOnshorePerSeatUsd * safeHeadcount * USD_EXCHANGE_RATE,
    visuals,
    vnLaw2026,
  };
}

// ============================================================================
// 3. 3D 48-MONTH ESOP CLIFF & EXIT WATERFALL PILLARS ENGINE
// ============================================================================

/**
 * Computes 4 annual crystalline 3D ESOP vesting & exit waterfall pillars
 * (Year 1 25% Month-12 Cliff -> Year 4 100% Vested) with Strike Cost,
 * 20% Capital Gains Tax (and Vietnam 0.1% Securities Tax advantage), and Net Exercised Payout.
 */
export function computeEsop3dPillars(
  grantOptions: number,
  strikeUsd: number,
  exitMultiple: EsopExitMultiple
): Esop3dWaterfallResult {
  const safeGrant = Math.max(0, Math.round(grantOptions));
  const safeStrike = Math.max(0.05, round2(strikeUsd));
  const exitSharePriceUsd = round2(safeStrike * exitMultiple);

  // Reference ceiling anchored to 10x Full Vest so switching 3x -> 5x -> 10x physically shoots pillars upward
  const maxReferenceProceedsUsd = Math.max(1, safeGrant * safeStrike * 10);

  const years: readonly (1 | 2 | 3 | 4)[] = [1, 2, 3, 4];

  const pillars = years.map((year): Esop3dPillar => {
    const month = (year * 12) as 12 | 24 | 36 | 48;
    const vestedPercent = (year * 25) as 25 | 50 | 75 | 100;
    const isCliff = year === 1;
    const vestedOptions = year === 4 ? safeGrant : Math.round((safeGrant * year) / 4);

    const strikeCostUsd = round2(vestedOptions * safeStrike);
    const grossProceedsUsd = round2(vestedOptions * exitSharePriceUsd);
    const spreadGainUsd = Math.max(0, round2(grossProceedsUsd - strikeCostUsd));
    const capitalGainsTaxUsd = round2(spreadGainUsd * ESOP_CAPITAL_GAINS_TAX_RATE);
    const vnSecuritiesTaxUsd = round2(grossProceedsUsd * ESOP_VN_SECURITIES_TAX_RATE);
    const netExercisedPayoutUsd = Math.max(0, round2(spreadGainUsd - capitalGainsTaxUsd));
    const vnNetExercisedPayoutUsd = Math.max(0, round2(spreadGainUsd - vnSecuritiesTaxUsd));
    const vnTaxAdvantageUsd = round2(capitalGainsTaxUsd - vnSecuritiesTaxUsd);

    const rawHeight = (grossProceedsUsd / maxReferenceProceedsUsd) * MAX_ESOP_PILLAR_HEIGHT_3D;
    const pillarHeight3D =
      safeGrant === 0 ? 0.12 : round2(clamp(rawHeight, 0.18, MAX_ESOP_PILLAR_HEIGHT_3D));

    const grossDenom = Math.max(1, grossProceedsUsd);
    const strikeShare = clamp(strikeCostUsd / grossDenom, 0.08, 0.6);
    const taxShare = clamp(capitalGainsTaxUsd / grossDenom, 0.04, 0.35);
    const netShare = Math.max(0.05, 1 - strikeShare - taxShare);
    const shareSum = strikeShare + taxShare + netShare;

    const strikeSegmentHeight3D = round2((strikeShare / shareSum) * pillarHeight3D);
    const taxSegmentHeight3D = round2((taxShare / shareSum) * pillarHeight3D);
    const netSegmentHeight3D = round2(
      Math.max(0.04, pillarHeight3D - strikeSegmentHeight3D - taxSegmentHeight3D)
    );

    return {
      year,
      month,
      labelEn: isCliff
        ? 'Year 1 · M12 Cliff (25%)'
        : year === 4
          ? 'Year 4 · Full Vest (100%)'
          : `Year ${year} · M${month} (${vestedPercent}%)`,
      labelVi: isCliff
        ? 'Năm 1 · Cliff T12 (25%)'
        : year === 4
          ? 'Năm 4 · Vest 100% (T48)'
          : `Năm ${year} · T${month} (${vestedPercent}%)`,
      shortLabel: isCliff ? 'Y1 CLIFF' : `Y${year} · ${vestedPercent}%`,
      isCliff,
      vestedPercent,
      vestedOptions,
      grossProceedsUsd,
      strikeCostUsd,
      spreadGainUsd,
      capitalGainsTaxUsd,
      vnSecuritiesTaxUsd,
      netExercisedPayoutUsd,
      vnNetExercisedPayoutUsd,
      vnTaxAdvantageUsd,
      pillarHeight3D,
      strikeSegmentHeight3D,
      taxSegmentHeight3D,
      netSegmentHeight3D,
    };
  }) as [Esop3dPillar, Esop3dPillar, Esop3dPillar, Esop3dPillar];

  const y1 = pillars[0];
  const y4 = pillars[3];

  return {
    grantOptions: safeGrant,
    strikeUsd: safeStrike,
    exitMultiple,
    exitSharePriceUsd,
    cliffUnlockOptions: y1.vestedOptions,
    cliffNetPayoutUsd: y1.netExercisedPayoutUsd,
    cliffVnNetPayoutUsd: y1.vnNetExercisedPayoutUsd,
    totalStrikeCostUsd: y4.strikeCostUsd,
    totalGrossProceedsUsd: y4.grossProceedsUsd,
    totalSpreadGainUsd: y4.spreadGainUsd,
    totalCapitalGainsTaxUsd: y4.capitalGainsTaxUsd,
    totalVnSecuritiesTaxUsd: y4.vnSecuritiesTaxUsd,
    totalNetExercisedPayoutUsd: y4.netExercisedPayoutUsd,
    totalVnNetExercisedPayoutUsd: y4.vnNetExercisedPayoutUsd,
    totalVnTaxAdvantageUsd: y4.vnTaxAdvantageUsd,
    pillars,
  };
}
