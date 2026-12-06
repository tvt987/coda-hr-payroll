export type PavilionActivityPhaseId =
  | 'cycle_audit'
  | 'equity_grant'
  | 'disbursement'
  | 'board_signoff';

export interface PavilionActivityPhaseSpec {
  readonly id: PavilionActivityPhaseId;
  readonly stepCode: '01' | '02' | '03' | '04';
  readonly labelEn: string;
  readonly labelVi: string;
  readonly badgeEn: string;
  readonly badgeVi: string;
  readonly summaryEn: string;
  readonly summaryVi: string;
  readonly accentHex: string;
  readonly durationSec: number;
}

export interface PavilionActivityDirectorState {
  readonly activePhase: PavilionActivityPhaseId;
  readonly autoCycle: boolean;
  readonly elapsedSec: number;
  readonly cycleCount: number;
}

export interface PavilionActivityRigTargets {
  readonly phase: PavilionActivityPhaseId;
  readonly equityPillarLift: number;
  readonly liquidityPillarLift: number;
  readonly disbursementPulseSpeed: number;
  readonly disbursementArcIntensity: number;
  readonly equityArcIntensity: number;
  readonly approvalHaloIntensity: number;
  readonly approvalHaloElevation: number;
  readonly vaultColumnGlow: number;
  readonly cfoGestureEnergy: number;
  readonly cfoSignOffFocus: number;
  readonly directorNodEnergy: number;
  readonly auditorTypingSpeed: number;
  readonly esopBoostFactor: number;
  readonly archFlowMultiplier: number;
  readonly accentHex: string;
}

export const PAVILION_ACTIVITY_PHASES: readonly PavilionActivityPhaseSpec[] = [
  {
    id: 'cycle_audit',
    stepCode: '01',
    labelEn: 'Cycle Audit',
    labelVi: 'Kiểm Tra Bảng Lương',
    badgeEn: 'LIVE AUDIT · PIT & BHXH',
    badgeVi: 'KIỂM TRA · TNCN & BHXH',
    summaryEn: 'CFO & People-Ops review tiers · Auditor checks PIT & BHXH',
    summaryVi: 'CFO & Nhân sự rà soát bậc lương · Kiểm toán đối chiếu TNCN & BHXH',
    accentHex: '#2563eb',
    durationSec: 8.0,
  },
  {
    id: 'equity_grant',
    stepCode: '02',
    labelEn: 'Equity Grant',
    labelVi: 'Phân Bổ Cổ Phần ESOP',
    badgeEn: 'ESOP VESTING · GOLD ALLOCATION',
    badgeVi: 'PHÂN BỔ ESOP · LỘ TRÌNH 48 THÁNG',
    summaryEn: 'Gold ESOP pillars elevate with radiant vesting arcs',
    summaryVi: 'Cột ESOP ánh kim vươn cao cùng luồng phân bổ cổ phần',
    accentHex: '#d97706',
    durationSec: 8.0,
  },
  {
    id: 'disbursement',
    stepCode: '03',
    labelEn: 'Disbursement',
    labelVi: 'Giải Ngân Tự Động',
    badgeEn: 'TREASURY STREAM · NET-PAY BATCH',
    badgeVi: 'GIẢI NGÂN · LUỒNG KHO BẠC TỰ ĐỘNG',
    summaryEn: 'Emerald banking pulses stream from treasury to all tiers',
    summaryVi: 'Luồng ngân hàng ngọc lục bảo giải ngân tới mọi bậc lương',
    accentHex: '#059669',
    durationSec: 8.0,
  },
  {
    id: 'board_signoff',
    stepCode: '04',
    labelEn: 'Board Sign-Off',
    labelVi: 'Chốt Báo Cáo Hội Đồng',
    badgeEn: 'COMPLIANCE SEAL · BOARD APPROVED',
    badgeVi: 'XÁC THỰC TUÂN THỦ · HỘI ĐỒNG CHỐT',
    summaryEn: 'Compliance halo crowns pavilion table as CFO signs off',
    summaryVi: 'Vòng xác thực tuân thủ tỏa sáng khi CFO ký chốt hội đồng',
    accentHex: '#10b981',
    durationSec: 8.0,
  },
] as const;

const PHASE_MAP: Readonly<Record<PavilionActivityPhaseId, PavilionActivityPhaseSpec>> = {
  cycle_audit: PAVILION_ACTIVITY_PHASES[0],
  equity_grant: PAVILION_ACTIVITY_PHASES[1],
  disbursement: PAVILION_ACTIVITY_PHASES[2],
  board_signoff: PAVILION_ACTIVITY_PHASES[3],
};

const PHASE_ORDER: readonly PavilionActivityPhaseId[] = [
  'cycle_audit',
  'equity_grant',
  'disbursement',
  'board_signoff',
];

export function getActivityPhaseSpec(
  phaseId: PavilionActivityPhaseId
): PavilionActivityPhaseSpec {
  return PHASE_MAP[phaseId];
}

export function getNextActivityPhase(
  phaseId: PavilionActivityPhaseId
): PavilionActivityPhaseId {
  const idx = PHASE_ORDER.indexOf(phaseId);
  if (idx < 0) return 'cycle_audit';
  return PHASE_ORDER[(idx + 1) % PHASE_ORDER.length];
}

export function createActivityDirectorState(
  initialPhase: PavilionActivityPhaseId = 'cycle_audit',
  autoCycle = true
): PavilionActivityDirectorState {
  return {
    activePhase: initialPhase,
    autoCycle,
    elapsedSec: 0,
    cycleCount: 0,
  };
}

export function selectActivityPhase(
  state: PavilionActivityDirectorState,
  phaseId: PavilionActivityPhaseId,
  preserveAutoCycle = false
): PavilionActivityDirectorState {
  return {
    activePhase: phaseId,
    autoCycle: preserveAutoCycle ? state.autoCycle : false,
    elapsedSec: 0,
    cycleCount: state.cycleCount,
  };
}

export function toggleActivityAutoCycle(
  state: PavilionActivityDirectorState
): PavilionActivityDirectorState {
  return {
    ...state,
    autoCycle: !state.autoCycle,
  };
}

export function clampDirectorDt(rawDtSec: number, maxDtSec = 0.05): number {
  if (!Number.isFinite(rawDtSec) || rawDtSec <= 0) return 0;
  return Math.min(rawDtSec, maxDtSec);
}

export function stepActivityDirector(
  state: PavilionActivityDirectorState,
  rawDtSec: number
): PavilionActivityDirectorState {
  const dt = clampDirectorDt(rawDtSec, 0.05);
  if (dt <= 0) return state;

  const spec = getActivityPhaseSpec(state.activePhase);
  const nextElapsed = state.elapsedSec + dt;

  if (!state.autoCycle) {
    return {
      ...state,
      elapsedSec: Math.min(spec.durationSec, nextElapsed),
    };
  }

  if (nextElapsed < spec.durationSec) {
    return {
      ...state,
      elapsedSec: nextElapsed,
    };
  }

  const nextPhase = getNextActivityPhase(state.activePhase);
  const wrapped = nextPhase === 'cycle_audit';
  return {
    activePhase: nextPhase,
    autoCycle: true,
    elapsedSec: nextElapsed - spec.durationSec,
    cycleCount: wrapped ? state.cycleCount + 1 : state.cycleCount,
  };
}

export function computeActivityRigTargets(
  phaseId: PavilionActivityPhaseId,
  simTimeSec: number
): PavilionActivityRigTargets {
  const safeT = Number.isFinite(simTimeSec) ? simTimeSec : 0;
  const breath = 0.5 + 0.5 * Math.sin(safeT * 2.2);

  switch (phaseId) {
    case 'cycle_audit':
      return {
        phase: 'cycle_audit',
        equityPillarLift: 0.34 + breath * 0.06,
        liquidityPillarLift: 0.78 + breath * 0.1,
        disbursementPulseSpeed: 0.24,
        disbursementArcIntensity: 0.48,
        equityArcIntensity: 0.32,
        approvalHaloIntensity: 0.28,
        approvalHaloElevation: 0.04,
        vaultColumnGlow: 0.65,
        cfoGestureEnergy: 0.78,
        cfoSignOffFocus: 0.1,
        directorNodEnergy: 0.62,
        auditorTypingSpeed: 1.0,
        esopBoostFactor: 1.0,
        archFlowMultiplier: 1.05,
        accentHex: PHASE_MAP.cycle_audit.accentHex,
      };
    case 'equity_grant':
      return {
        phase: 'equity_grant',
        equityPillarLift: 0.96 + breath * 0.04,
        liquidityPillarLift: 0.56 + breath * 0.05,
        disbursementPulseSpeed: 0.36,
        disbursementArcIntensity: 0.54,
        equityArcIntensity: 1.0,
        approvalHaloIntensity: 0.48,
        approvalHaloElevation: 0.14,
        vaultColumnGlow: 0.88,
        cfoGestureEnergy: 0.85,
        cfoSignOffFocus: 0.25,
        directorNodEnergy: 1.0,
        auditorTypingSpeed: 0.68,
        esopBoostFactor: 1.24,
        archFlowMultiplier: 1.35,
        accentHex: PHASE_MAP.equity_grant.accentHex,
      };
    case 'disbursement':
      return {
        phase: 'disbursement',
        equityPillarLift: 0.58 + breath * 0.08,
        liquidityPillarLift: 0.94 + breath * 0.06,
        disbursementPulseSpeed: 0.68,
        disbursementArcIntensity: 1.0,
        equityArcIntensity: 0.52,
        approvalHaloIntensity: 0.62,
        approvalHaloElevation: 0.22,
        vaultColumnGlow: 1.0,
        cfoGestureEnergy: 0.66,
        cfoSignOffFocus: 0.35,
        directorNodEnergy: 0.74,
        auditorTypingSpeed: 0.95,
        esopBoostFactor: 1.08,
        archFlowMultiplier: 2.2,
        accentHex: PHASE_MAP.disbursement.accentHex,
      };
    case 'board_signoff':
      return {
        phase: 'board_signoff',
        equityPillarLift: 0.76 + breath * 0.05,
        liquidityPillarLift: 0.82 + breath * 0.05,
        disbursementPulseSpeed: 0.32,
        disbursementArcIntensity: 0.68,
        equityArcIntensity: 0.72,
        approvalHaloIntensity: 1.0,
        approvalHaloElevation: 0.44,
        vaultColumnGlow: 0.96,
        cfoGestureEnergy: 0.52,
        cfoSignOffFocus: 1.0,
        directorNodEnergy: 0.92,
        auditorTypingSpeed: 0.42,
        esopBoostFactor: 1.14,
        archFlowMultiplier: 1.25,
        accentHex: PHASE_MAP.board_signoff.accentHex,
      };
  }
}
