import { describe, expect, it } from 'vitest';
import {
  PAVILION_ACTIVITY_PHASES,
  clampDirectorDt,
  computeActivityRigTargets,
  createActivityDirectorState,
  getActivityPhaseSpec,
  getNextActivityPhase,
  selectActivityPhase,
  stepActivityDirector,
  toggleActivityAutoCycle,
} from '../pavilionActivityDirector';

describe('Wave 18 Pavilion Activity Director Choreography Engine', () => {
  it('defines all 4 bilingual executive pavilion phases with exact labels and step codes', () => {
    expect(PAVILION_ACTIVITY_PHASES).toHaveLength(4);
    expect(PAVILION_ACTIVITY_PHASES.map((p) => p.stepCode)).toEqual(['01', '02', '03', '04']);
    expect(PAVILION_ACTIVITY_PHASES.map((p) => p.labelEn)).toEqual([
      'Cycle Audit',
      'Equity Grant',
      'Disbursement',
      'Board Sign-Off',
    ]);
    expect(PAVILION_ACTIVITY_PHASES.map((p) => p.labelVi)).toEqual([
      'Kiểm Tra Bảng Lương',
      'Phân Bổ Cổ Phần ESOP',
      'Giải Ngân Tự Động',
      'Chốt Báo Cáo Hội Đồng',
    ]);
  });

  it('cycles deterministically across all 4 phases and increments cycleCount on full wrap', () => {
    expect(getNextActivityPhase('cycle_audit')).toBe('equity_grant');
    expect(getNextActivityPhase('equity_grant')).toBe('disbursement');
    expect(getNextActivityPhase('disbursement')).toBe('board_signoff');
    expect(getNextActivityPhase('board_signoff')).toBe('cycle_audit');

    let state = createActivityDirectorState('cycle_audit', true);
    const seenPhases: string[] = [state.activePhase];
    const phaseDur = getActivityPhaseSpec('cycle_audit').durationSec;

    // Step through 4 full phases using clamped 0.05s increments (4 * 8s / 0.05s = 640 ticks + 4 margin)
    const ticks = Math.ceil((phaseDur * 4) / 0.05) + 4;
    for (let i = 0; i < ticks; i += 1) {
      const prev = state.activePhase;
      state = stepActivityDirector(state, 0.05);
      if (state.activePhase !== prev) {
        seenPhases.push(state.activePhase);
      }
    }

    expect(seenPhases).toEqual([
      'cycle_audit',
      'equity_grant',
      'disbursement',
      'board_signoff',
      'cycle_audit',
    ]);
    expect(state.cycleCount).toBe(1);
  });

  it('clamps raw dt spikes to <= 0.05s and respects manual phase selection & auto-cycle toggle', () => {
    expect(clampDirectorDt(5.0)).toBe(0.05);
    expect(clampDirectorDt(-1.0)).toBe(0);
    expect(clampDirectorDt(Number.NaN)).toBe(0);

    const init = createActivityDirectorState('cycle_audit', true);
    const selected = selectActivityPhase(init, 'equity_grant');
    expect(selected.activePhase).toBe('equity_grant');
    expect(selected.autoCycle).toBe(false);
    expect(selected.elapsedSec).toBe(0);

    // Stepping while autoCycle is false never switches away from user-selected phase
    let locked = selected;
    for (let i = 0; i < 300; i += 1) {
      locked = stepActivityDirector(locked, 0.05);
    }
    expect(locked.activePhase).toBe('equity_grant');

    const resumed = toggleActivityAutoCycle(locked);
    expect(resumed.autoCycle).toBe(true);
    const advanced = stepActivityDirector(resumed, 0.05);
    expect(advanced.activePhase).toBe('disbursement');
  });

  it('produces distinct choreography rig targets per executive phase', () => {
    const audit = computeActivityRigTargets('cycle_audit', 1.2);
    const equity = computeActivityRigTargets('equity_grant', 1.2);
    const disburse = computeActivityRigTargets('disbursement', 1.2);
    const signoff = computeActivityRigTargets('board_signoff', 1.2);

    // Phase 1: Auditor verification intensity peaks
    expect(audit.auditorTypingSpeed).toBeGreaterThanOrEqual(equity.auditorTypingSpeed);
    expect(audit.auditorTypingSpeed).toBeGreaterThan(signoff.auditorTypingSpeed);

    // Phase 2: Equity Grant elevates gold pillars & boosts 48M ESOP escalator
    expect(equity.equityPillarLift).toBeGreaterThan(audit.equityPillarLift);
    expect(equity.equityArcIntensity).toBe(1.0);
    expect(equity.esopBoostFactor).toBeGreaterThan(1.15);

    // Phase 3: Disbursement drives maximum banking pulse speed & EOR arch flow
    expect(disburse.disbursementPulseSpeed).toBeGreaterThan(audit.disbursementPulseSpeed);
    expect(disburse.disbursementPulseSpeed).toBeGreaterThan(equity.disbursementPulseSpeed);
    expect(disburse.disbursementArcIntensity).toBe(1.0);
    expect(disburse.archFlowMultiplier).toBeGreaterThan(2.0);

    // Phase 4: Board Sign-Off elevates approval halo crown & CFO sign-off pose
    expect(signoff.approvalHaloIntensity).toBe(1.0);
    expect(signoff.approvalHaloElevation).toBeGreaterThan(disburse.approvalHaloElevation);
    expect(signoff.cfoSignOffFocus).toBe(1.0);
  });
});
