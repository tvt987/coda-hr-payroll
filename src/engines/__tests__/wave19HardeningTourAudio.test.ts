import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { filterModulePreloadDeps } from '../../../vite.config';
import { resolvePavilionShadowProfile } from '../../graphics/pavilionGraphicsKit';
import {
  CodaAudioFoleyEngine,
  isWebAudioSupported,
  resolveFoleyNotes,
  type AudioContextLike,
} from '../codaAudioFoley';
import {
  GUIDED_TOUR_STOPS,
  clampTourDt,
  createGuidedTourState,
  getGuidedTourStop,
  jumpToGuidedTourStop,
  sampleGuidedTourPose,
  smootherstep01,
  stepGuidedTour,
  stopGuidedTour,
  toggleGuidedTour,
} from '../pavilionGuidedTour';

function createMockAudioContext() {
  let state: AudioContextState = 'running';
  const startedOscs: Array<{ type: OscillatorType; freq: number; start: number; stop: number }> = [];
  const resume = vi.fn(async () => {
    state = 'running';
  });
  const suspend = vi.fn(async () => {
    state = 'suspended';
  });
  const close = vi.fn(async () => {
    state = 'closed';
  });

  const makeParam = (initial = 0) => ({
    value: initial,
    setValueAtTime: vi.fn((v: number) => {
      param.value = v;
    }),
    exponentialRampToValueAtTime: vi.fn((v: number) => {
      param.value = v;
    }),
    setTargetAtTime: vi.fn((v: number) => {
      param.value = v;
    }),
    cancelScheduledValues: vi.fn(),
  });
  let param = makeParam(0);

  const ctx: AudioContextLike = {
    currentTime: 1.0,
    get state() {
      return state;
    },
    destination: { connect: vi.fn() },
    createGain: vi.fn(() => {
      const gainParam = makeParam(0);
      param = gainParam;
      return {
        gain: gainParam,
        connect: vi.fn(),
        disconnect: vi.fn(),
      };
    }),
    createOscillator: vi.fn(() => {
      const freqParam = makeParam(440);
      const record = { type: 'sine' as OscillatorType, freq: 440, start: 0, stop: 0 };
      const osc = {
        get type() {
          return record.type;
        },
        set type(next: OscillatorType) {
          record.type = next;
        },
        frequency: {
          ...freqParam,
          setValueAtTime: vi.fn((v: number) => {
            record.freq = v;
            freqParam.value = v;
          }),
        },
        connect: vi.fn(),
        disconnect: vi.fn(),
        start: vi.fn((w = 0) => {
          record.start = w;
          startedOscs.push(record);
        }),
        stop: vi.fn((w = 0) => {
          record.stop = w;
        }),
        onended: null as (() => void) | null,
      };
      return osc;
    }),
    createBiquadFilter: vi.fn(() => ({
      type: 'lowpass' as BiquadFilterType,
      frequency: makeParam(3400),
      Q: makeParam(0.7),
      connect: vi.fn(),
      disconnect: vi.fn(),
    })),
    resume,
    suspend,
    close,
  };

  return { ctx, startedOscs, resume, suspend, close };
}

describe('Wave 19A Bundle/Preload Hygiene & Shadow Map Hardening', () => {
  it('excludes 3D, Three.js, Docs, QR, and secondary workbenches from T=0 HTML modulePreload', () => {
    const sampleDeps = [
      'assets/react-abc123.js',
      'assets/index-def456.css',
      'assets/three-core-111.js',
      'assets/pavilion-stage-222.js',
      'assets/project-docs-333.js',
      'assets/qrcode-vendor-444.js',
      'assets/coda-engines-555.js',
      'assets/WorkbenchDeep-666.js',
      'assets/PayslipPrintModal-777.js',
      'assets/PricingVietQrView-888.js',
      'assets/GlobalEorLab-999.js',
      'assets/BatchPayrollView-aaa.js',
    ];

    const htmlPreloads = filterModulePreloadDeps(sampleDeps, 'html');
    expect(htmlPreloads).toEqual(['assets/react-abc123.js', 'assets/index-def456.css']);

    // Even in JS-context dynamic preload hints, never eagerly preload docs/QR/payslip modals
    const jsPreloads = filterModulePreloadDeps(sampleDeps, 'js');
    expect(jsPreloads.some((d) => d.includes('project-docs'))).toBe(false);
    expect(jsPreloads.some((d) => d.includes('qrcode-vendor'))).toBe(false);
    expect(jsPreloads.some((d) => d.includes('Payslip'))).toBe(false);
    expect(jsPreloads.some((d) => d.includes('three-core'))).toBe(true);
  });

  it('enforces React.lazy code splitting across App.tsx and WorkbenchDeep.tsx with startTransition/useDeferredValue', () => {
    const appSrc = readFileSync(resolve(__dirname, '../../App.tsx'), 'utf-8');
    const deepSrc = readFileSync(resolve(__dirname, '../../components/WorkbenchDeep.tsx'), 'utf-8');
    const stageSrc = readFileSync(
      resolve(__dirname, '../../components/CompensationPavilion3DStage.tsx'),
      'utf-8'
    );

    expect(appSrc).toContain("lazy(\n  () => import('./components/CompensationPavilion3DStage')");
    expect(appSrc).toContain("lazy(() => import('./components/WorkbenchDeep'))");
    expect(appSrc).toContain("lazy(() => import('./components/ProjectDocsDrawer'))");
    expect(appSrc).toContain('startTransition');

    for (const mod of [
      './PayrollCalculatorView',
      './PitFinalizationView',
      './BatchPayrollView',
      './SalaryBandHeatmap',
      './GlobalEorLab',
      './AtsKanbanBoard',
      './AttendanceOtView',
      './PricingVietQrView',
      './PayslipPrintModal',
      './StudioShortcutLegend',
    ]) {
      expect(deepSrc, `Expected dynamic lazy import for ${mod}`).toContain(`import('${mod}')`);
    }

    expect(stageSrc).toContain('resolvePavilionShadowProfile');
    expect(stageSrc).toContain('useDeferredValue');
    expect(stageSrc).toContain('startTransition');
    expect(stageSrc).not.toContain('2048');
  });

  it('downscales SwiftShader shadow maps to 512 BasicShadowMap (autoUpdate=false) and caps GPU to 1024', () => {
    const sw = resolvePavilionShadowProfile('balanced-swiftshader');
    expect(sw.mapSize).toBe(512);
    expect(sw.shadowMapType).toBe(THREE.BasicShadowMap);
    expect(sw.autoUpdate).toBe(false);
    expect(sw.maxDpr).toBe(1.0);
    expect(sw.textureAnisotropy).toBe(1);

    const gpu = resolvePavilionShadowProfile('high-gpu');
    expect(gpu.mapSize).toBe(1024);
    expect(gpu.shadowMapType).toBe(THREE.PCFSoftShadowMap);
    expect(gpu.autoUpdate).toBe(false);
    expect(gpu.maxDpr).toBe(2.0);
  });
});

describe('Wave 19C Guided Cinematic Camera Tour Kinematics', () => {
  it('defines all 4 executive pavilion landmarks in exact architectural sequence', () => {
    expect(GUIDED_TOUR_STOPS).toHaveLength(4);
    expect(GUIDED_TOUR_STOPS.map((s) => s.labelEn)).toEqual([
      'Compensation Pavilion',
      'Chief People Officer & Equity Architect',
      'Vesting Crystal Towers',
      'Payroll Audit Desk',
    ]);
    expect(GUIDED_TOUR_STOPS.map((s) => s.stepCode)).toEqual(['01', '02', '03', '04']);
    expect(getGuidedTourStop(4).id).toBe('pavilion_overview');
    expect(getGuidedTourStop(-1).id).toBe('payroll_audit_desk');
  });

  it('clamps dt spikes, smoothly glides with parabolic jib arc, and loops across all 4 landmarks', () => {
    expect(clampTourDt(3.5)).toBe(0.05);
    expect(clampTourDt(-0.2)).toBe(0);
    expect(clampTourDt(Number.NaN)).toBe(0);

    expect(smootherstep01(-0.5)).toBe(0);
    expect(smootherstep01(0)).toBe(0);
    expect(smootherstep01(0.5)).toBeCloseTo(0.5, 6);
    expect(smootherstep01(1)).toBe(1);
    expect(smootherstep01(1.5)).toBe(1);

    const idle = createGuidedTourState(false);
    expect(idle.active).toBe(false);

    // Toggling ON starts immediately gliding from Stop 0 -> Stop 1
    let tour = toggleGuidedTour(idle);
    expect(tour.active).toBe(true);
    expect(tour.fromStopIndex).toBe(0);
    expect(tour.stopIndex).toBe(1);
    expect(tour.segmentPhase).toBe('glide');

    // Mid-glide sampling adds gentle upward parabolic cinema arc lift
    const pos: [number, number, number] = [0, 0, 0];
    const target: [number, number, number] = [0, 0, 0];
    const midGlide = { ...tour, segmentElapsedSec: getGuidedTourStop(1).glideSec * 0.5 };
    sampleGuidedTourPose(midGlide, pos, target);
    const linearMidY = (GUIDED_TOUR_STOPS[0].pos[1] + GUIDED_TOUR_STOPS[1].pos[1]) * 0.5;
    expect(pos[1]).toBeCloseTo(linearMidY + GUIDED_TOUR_STOPS[1].arcLiftY, 4);

    // Step across all 4 stops and verify loop wrap
    const visitedStops: number[] = [tour.stopIndex];
    for (let i = 0; i < 600; i += 1) {
      const stepped = stepGuidedTour(tour, 0.05);
      tour = stepped.state;
      sampleGuidedTourPose(tour, pos, target);
      expect(pos.every(Number.isFinite)).toBe(true);
      expect(target.every(Number.isFinite)).toBe(true);
      if (stepped.stopChanged) {
        visitedStops.push(tour.stopIndex);
      }
      if (tour.loopCount >= 1 && visitedStops.length >= 5) break;
    }

    expect(visitedStops.slice(0, 5)).toEqual([1, 2, 3, 0, 1]);
    expect(tour.loopCount).toBeGreaterThanOrEqual(1);

    const jumped = jumpToGuidedTourStop(tour, 2);
    expect(jumped.stopIndex).toBe(2);
    expect(jumped.segmentPhase).toBe('glide');

    const stopped = stopGuidedTour(jumped);
    expect(stopped.active).toBe(false);
    expect(stepGuidedTour(stopped, 0.05).stopChanged).toBe(false);
  });
});

describe('Wave 19C Procedural Web Audio Executive Atelier Foley', () => {
  it('stays muted by default and degrades safely when Web Audio API is unavailable', () => {
    expect(isWebAudioSupported()).toBe(false);

    const fallbackEngine = new CodaAudioFoleyEngine({ audioContextFactory: () => null });
    expect(fallbackEngine.getSnapshot().enabled).toBe(false);
    expect(fallbackEngine.getSnapshot().effectiveActive).toBe(false);
    expect(fallbackEngine.setEnabled(true)).toBe(false);
    expect(fallbackEngine.triggerCue('payroll_run')).toBe(false);
    expect(fallbackEngine.getSnapshot().cuesPlayed).toBe(0);
    fallbackEngine.dispose();
    expect(fallbackEngine.getSnapshot().disposed).toBe(true);
  });

  it('lazily creates AudioContext on opt-in, synthesizes glass chimes, and auto-silences on pause/hidden/Docs', () => {
    const mock = createMockAudioContext();
    const factory = vi.fn(() => mock.ctx);
    const engine = new CodaAudioFoleyEngine({ audioContextFactory: factory });

    // Muted by default: factory NOT invoked on construction
    expect(factory).not.toHaveBeenCalled();
    expect(engine.triggerCue('payroll_run')).toBe(false);

    // User opts in -> AudioContext created lazily + ui_enable confirmation plays
    expect(engine.setEnabled(true)).toBe(true);
    expect(factory).toHaveBeenCalledTimes(1);
    expect(engine.getSnapshot().effectiveActive).toBe(true);
    expect(engine.getSnapshot().cuesPlayed).toBe(1);

    // Synthesizes payroll run, vesting cliff, phase transitions, and tour waypoint chimes
    expect(engine.triggerCue('payroll_run')).toBe(true);
    expect(engine.triggerCue('vesting_cliff')).toBe(true);
    expect(engine.triggerCue('phase_transition', 'board_signoff')).toBe(true);
    expect(engine.triggerCue('tour_waypoint')).toBe(true);
    expect(engine.getSnapshot().cuesPlayed).toBe(5);
    expect(mock.startedOscs.length).toBeGreaterThanOrEqual(10);
    expect(resolveFoleyNotes('phase_transition', 'board_signoff')).toHaveLength(3);

    // Auto-silence on tvt:pause-bg-webgl (Docs open)
    engine.setBackgroundPaused(true);
    expect(engine.isSilenced()).toBe(true);
    expect(engine.getSnapshot().effectiveActive).toBe(false);
    expect(mock.suspend).toHaveBeenCalled();
    expect(engine.triggerCue('payroll_run')).toBe(false);

    // Clearing Docs pause resumes cleanly because user opted in
    engine.setBackgroundPaused(false);
    expect(engine.isSilenced()).toBe(false);
    expect(mock.resume).toHaveBeenCalled();
    expect(engine.triggerCue('payroll_run')).toBe(true);

    // Auto-silence on document.hidden & stage pause
    engine.setDocumentHidden(true);
    expect(engine.triggerCue('vesting_cliff')).toBe(false);
    engine.setDocumentHidden(false);
    engine.setStagePaused(true);
    expect(engine.triggerCue('tour_waypoint')).toBe(false);
    engine.setStagePaused(false);

    // Clean disposal closes context and blocks further cues
    engine.dispose();
    expect(mock.close).toHaveBeenCalledTimes(1);
    expect(engine.triggerCue('payroll_run')).toBe(false);
    expect(engine.setEnabled(true)).toBe(false);
  });
});
