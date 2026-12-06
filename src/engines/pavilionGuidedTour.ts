/**
 * Wave 19C Guided Cinematic Camera Tour Kinematics Engine
 * Smoothly glides across 4 architectural executive landmarks:
 *   01 Compensation Pavilion
 *   02 Chief People Officer & Equity Architect
 *   03 Vesting Crystal Towers
 *   04 Payroll Audit Desk
 * Pure, deterministic, dt-clamped (<= 0.05s), zero-allocation sampling in hot render loops.
 */

export type GuidedTourStopId =
  | 'pavilion_overview'
  | 'executive_briefing'
  | 'vesting_towers'
  | 'payroll_audit_desk';

export interface GuidedTourStopSpec {
  readonly id: GuidedTourStopId;
  readonly index: number;
  readonly stepCode: '01' | '02' | '03' | '04';
  readonly labelEn: string;
  readonly labelVi: string;
  readonly captionEn: string;
  readonly captionVi: string;
  readonly pos: readonly [number, number, number];
  readonly target: readonly [number, number, number];
  readonly glideSec: number;
  readonly dwellSec: number;
  readonly arcLiftY: number;
  readonly swayAmpX: number;
}

export interface GuidedTourState {
  readonly active: boolean;
  readonly fromStopIndex: number;
  readonly stopIndex: number;
  readonly segmentPhase: 'glide' | 'dwell';
  readonly segmentElapsedSec: number;
  readonly loopCount: number;
}

export const GUIDED_TOUR_STOPS: readonly GuidedTourStopSpec[] = [
  {
    id: 'pavilion_overview',
    index: 0,
    stepCode: '01',
    labelEn: 'Compensation Pavilion',
    labelVi: 'Đài Kiến Trúc Lương 2026',
    captionEn: 'Law 109/2025 5-tier waterfall, EOR arch & executive plaza',
    captionVi: 'Tháp thuế 5 bậc Luật 109/2025, vòm EOR & quảng trường điều hành',
    pos: [0.38, 3.82, 9.48],
    target: [0.28, 1.16, 0.34],
    glideSec: 1.45,
    dwellSec: 3.4,
    arcLiftY: 0.24,
    swayAmpX: 0.16,
  },
  {
    id: 'executive_briefing',
    index: 1,
    stepCode: '02',
    labelEn: 'Chief People Officer & Equity Architect',
    labelVi: 'Giám Đốc Nhân Sự & Kiến Trúc Cổ Phần',
    captionEn: 'Executive glass briefing table, liquidity pillars & board sign-off halo',
    captionVi: 'Bàn kính điều hành, cột thanh khoản & vòng xác thực hội đồng',
    pos: [-0.42, 2.18, 5.42],
    target: [-0.42, 1.22, 1.78],
    glideSec: 1.15,
    dwellSec: 3.4,
    arcLiftY: 0.2,
    swayAmpX: 0.12,
  },
  {
    id: 'vesting_towers',
    index: 2,
    stepCode: '03',
    labelEn: 'Vesting Crystal Towers',
    labelVi: 'Tháp Tinh Thể ESOP 48 Tháng',
    captionEn: '12-month cliff & 36-month vesting prisms (VN 0.1% vs US 20%)',
    captionVi: 'Ngưỡng cliff 12 tháng & 36 tinh thể cổ phần (Thuế VN 0.1%)',
    pos: [4.05, 2.48, 4.95],
    target: [2.05, 1.04, 0.18],
    glideSec: 1.45,
    dwellSec: 3.4,
    arcLiftY: 0.22,
    swayAmpX: 0.14,
  },
  {
    id: 'payroll_audit_desk',
    index: 3,
    stepCode: '04',
    labelEn: 'Payroll Audit Desk',
    labelVi: 'Bàn Kiểm Toán & Kho Bạc',
    captionEn: 'Dual-OLED PIT & BHXH verification terminal & treasury signing token',
    captionVi: 'Trạm kiểm toán 2 màn hình OLED đối chiếu TNCN, BHXH & giải ngân',
    pos: [0.74, 1.92, 4.78],
    target: [2.14, 1.1, 1.98],
    glideSec: 1.45,
    dwellSec: 3.4,
    arcLiftY: 0.18,
    swayAmpX: 0.11,
  },
] as const;

export function clampTourDt(rawDtSec: number, maxDtSec = 0.05): number {
  if (!Number.isFinite(rawDtSec) || rawDtSec <= 0) return 0;
  return Math.min(rawDtSec, maxDtSec);
}

/** Quintic C2-continuous smootherstep for silk-smooth architectural dolly acceleration/deceleration. */
export function smootherstep01(t: number): number {
  const x = t <= 0 ? 0 : t >= 1 ? 1 : t;
  return x * x * x * (x * (x * 6 - 15) + 10);
}

export function getGuidedTourStop(index: number): GuidedTourStopSpec {
  const len = GUIDED_TOUR_STOPS.length;
  const norm = ((Math.trunc(index) % len) + len) % len;
  return GUIDED_TOUR_STOPS[norm];
}

export function createGuidedTourState(active = false): GuidedTourState {
  return {
    active,
    fromStopIndex: 0,
    stopIndex: active ? 1 : 0,
    segmentPhase: 'glide',
    segmentElapsedSec: 0,
    loopCount: 0,
  };
}

export function toggleGuidedTour(state: GuidedTourState): GuidedTourState {
  if (state.active) {
    return {
      ...state,
      active: false,
    };
  }
  const nextIdx = (state.stopIndex + 1) % GUIDED_TOUR_STOPS.length;
  return {
    active: true,
    fromStopIndex: state.stopIndex,
    stopIndex: nextIdx,
    segmentPhase: 'glide',
    segmentElapsedSec: 0,
    loopCount: state.loopCount,
  };
}

export function stopGuidedTour(state: GuidedTourState): GuidedTourState {
  if (!state.active) return state;
  return {
    ...state,
    active: false,
  };
}

export function jumpToGuidedTourStop(
  state: GuidedTourState,
  stopIndex: number
): GuidedTourState {
  const target = getGuidedTourStop(stopIndex).index;
  return {
    active: true,
    fromStopIndex: state.stopIndex,
    stopIndex: target,
    segmentPhase: 'glide',
    segmentElapsedSec: 0,
    loopCount: state.loopCount,
  };
}

export function stepGuidedTour(
  state: GuidedTourState,
  rawDtSec: number
): { readonly state: GuidedTourState; readonly stopChanged: boolean } {
  if (!state.active) {
    return { state, stopChanged: false };
  }
  const dt = clampTourDt(rawDtSec, 0.05);
  if (dt <= 0) {
    return { state, stopChanged: false };
  }

  const currentStop = getGuidedTourStop(state.stopIndex);
  const nextElapsed = state.segmentElapsedSec + dt;

  if (state.segmentPhase === 'glide') {
    if (nextElapsed < currentStop.glideSec) {
      return {
        state: {
          ...state,
          segmentElapsedSec: nextElapsed,
        },
        stopChanged: false,
      };
    }
    return {
      state: {
        ...state,
        segmentPhase: 'dwell',
        segmentElapsedSec: nextElapsed - currentStop.glideSec,
      },
      stopChanged: false,
    };
  }

  // Dwell phase -> advance smoothly to next landmark
  if (nextElapsed < currentStop.dwellSec) {
    return {
      state: {
        ...state,
        segmentElapsedSec: nextElapsed,
      },
      stopChanged: false,
    };
  }

  const nextStopIdx = (state.stopIndex + 1) % GUIDED_TOUR_STOPS.length;
  const wrapped = nextStopIdx === 0;
  return {
    state: {
      active: true,
      fromStopIndex: state.stopIndex,
      stopIndex: nextStopIdx,
      segmentPhase: 'glide',
      segmentElapsedSec: nextElapsed - currentStop.dwellSec,
      loopCount: wrapped ? state.loopCount + 1 : state.loopCount,
    },
    stopChanged: true,
  };
}

/**
 * Zero-allocation world camera pose sampler for the active Guided Tour.
 * Writes directly into pre-allocated [x, y, z] tuples.
 */
export function sampleGuidedTourPose(
  state: GuidedTourState,
  outPos: [number, number, number],
  outTarget: [number, number, number]
): void {
  const fromStop = getGuidedTourStop(state.fromStopIndex);
  const toStop = getGuidedTourStop(state.stopIndex);

  if (state.segmentPhase === 'glide') {
    const rawT = toStop.glideSec > 0 ? state.segmentElapsedSec / toStop.glideSec : 1;
    const u = smootherstep01(rawT);
    // Gentle parabolic cinema jib lift peaking mid-glide
    const jibArc = Math.sin(u * Math.PI) * toStop.arcLiftY;

    outPos[0] = fromStop.pos[0] + (toStop.pos[0] - fromStop.pos[0]) * u;
    outPos[1] = fromStop.pos[1] + (toStop.pos[1] - fromStop.pos[1]) * u + jibArc;
    outPos[2] = fromStop.pos[2] + (toStop.pos[2] - fromStop.pos[2]) * u;

    outTarget[0] = fromStop.target[0] + (toStop.target[0] - fromStop.target[0]) * u;
    outTarget[1] = fromStop.target[1] + (toStop.target[1] - fromStop.target[1]) * u;
    outTarget[2] = fromStop.target[2] + (toStop.target[2] - fromStop.target[2]) * u;
    return;
  }

  // Dwell phase: subtle architectural breathing parallax around landmark
  const dwellFrac = toStop.dwellSec > 0 ? Math.min(1, state.segmentElapsedSec / toStop.dwellSec) : 0;
  const sway = Math.sin(dwellFrac * Math.PI * 2) * toStop.swayAmpX;
  const lift = Math.sin(dwellFrac * Math.PI) * 0.045;

  outPos[0] = toStop.pos[0] + sway;
  outPos[1] = toStop.pos[1] + lift;
  outPos[2] = toStop.pos[2];

  outTarget[0] = toStop.target[0];
  outTarget[1] = toStop.target[1];
  outTarget[2] = toStop.target[2];
}
