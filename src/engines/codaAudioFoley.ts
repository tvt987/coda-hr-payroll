/**
 * Wave 19C Procedural Web Audio Executive Atelier Foley Engine
 * - Muted by default (enabled = false); AudioContext is NEVER instantiated until user opt-in.
 * - Zero external audio assets (100% Web Audio harmonic glass-chime synthesis).
 * - Auto-silences smoothly on tvt:pause-bg-webgl, document.hidden, Docs drawer open, or stage pause.
 * - Graceful no-op fallback when Web Audio API is unavailable (headless/SSR/restricted runtimes).
 */

import type { PavilionActivityPhaseId } from './pavilionActivityDirector';

export type CodaFoleyCue =
  | 'payroll_run'
  | 'vesting_cliff'
  | 'phase_transition'
  | 'tour_waypoint'
  | 'ui_enable';

export interface CodaAudioFoleySnapshot {
  readonly supported: boolean;
  readonly enabled: boolean;
  readonly silenced: boolean;
  readonly effectiveActive: boolean;
  readonly cuesPlayed: number;
  readonly lastCue: CodaFoleyCue | null;
  readonly disposed: boolean;
}

interface AudioParamLike {
  value: number;
  setValueAtTime(value: number, startTime: number): void;
  linearRampToValueAtTime?(value: number, endTime: number): void;
  exponentialRampToValueAtTime(value: number, endTime: number): void;
  setTargetAtTime?(target: number, startTime: number, timeConstant: number): void;
  cancelScheduledValues?(cancelTime: number): void;
}

interface AudioNodeLike {
  connect(destination: AudioNodeLike): void;
  disconnect?(): void;
}

interface GainNodeLike extends AudioNodeLike {
  readonly gain: AudioParamLike;
}

interface OscillatorNodeLike extends AudioNodeLike {
  type: OscillatorType;
  readonly frequency: AudioParamLike;
  start(when?: number): void;
  stop(when?: number): void;
  onended?: (() => void) | null;
}

interface BiquadFilterNodeLike extends AudioNodeLike {
  type: BiquadFilterType;
  readonly frequency: AudioParamLike;
  readonly Q: AudioParamLike;
}

export interface AudioContextLike {
  readonly currentTime: number;
  readonly state: AudioContextState;
  readonly destination: AudioNodeLike;
  createGain(): GainNodeLike;
  createOscillator(): OscillatorNodeLike;
  createBiquadFilter?(): BiquadFilterNodeLike;
  resume(): Promise<void>;
  suspend(): Promise<void>;
  close(): Promise<void>;
}

export interface CodaAudioFoleyOptions {
  readonly audioContextFactory?: () => AudioContextLike | null;
  readonly masterGain?: number;
}

interface GlassNoteSpec {
  readonly freqHz: number;
  readonly delaySec: number;
  readonly durationSec: number;
  readonly peakGain: number;
  readonly type: OscillatorType;
}

const DEFAULT_MASTER_GAIN = 0.24;

function defaultAudioContextFactory(): AudioContextLike | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    AudioContext?: new () => AudioContextLike;
    webkitAudioContext?: new () => AudioContextLike;
  };
  const Ctor = win.AudioContext ?? win.webkitAudioContext;
  if (typeof Ctor !== 'function') return null;
  try {
    return new Ctor();
  } catch {
    return null;
  }
}

export function isWebAudioSupported(factory?: () => AudioContextLike | null): boolean {
  if (factory) return true;
  if (typeof window === 'undefined') return false;
  const win = window as unknown as {
    AudioContext?: unknown;
    webkitAudioContext?: unknown;
  };
  return typeof win.AudioContext === 'function' || typeof win.webkitAudioContext === 'function';
}

export function resolveFoleyNotes(
  cue: CodaFoleyCue,
  phase?: PavilionActivityPhaseId
): readonly GlassNoteSpec[] {
  switch (cue) {
    case 'ui_enable':
      return [
        { freqHz: 587.33, delaySec: 0, durationSec: 0.24, peakGain: 0.16, type: 'sine' },
        { freqHz: 880.0, delaySec: 0.055, durationSec: 0.36, peakGain: 0.12, type: 'triangle' },
      ];
    case 'payroll_run':
      return [
        { freqHz: 523.25, delaySec: 0, durationSec: 0.34, peakGain: 0.18, type: 'sine' },
        { freqHz: 783.99, delaySec: 0.05, durationSec: 0.42, peakGain: 0.15, type: 'sine' },
        { freqHz: 1174.66, delaySec: 0.105, durationSec: 0.52, peakGain: 0.11, type: 'triangle' },
      ];
    case 'vesting_cliff':
      return [
        { freqHz: 659.25, delaySec: 0, durationSec: 0.38, peakGain: 0.17, type: 'sine' },
        { freqHz: 987.77, delaySec: 0.06, durationSec: 0.46, peakGain: 0.14, type: 'sine' },
        { freqHz: 1479.98, delaySec: 0.12, durationSec: 0.58, peakGain: 0.1, type: 'triangle' },
      ];
    case 'tour_waypoint':
      return [
        { freqHz: 698.46, delaySec: 0, durationSec: 0.3, peakGain: 0.12, type: 'sine' },
        { freqHz: 1046.5, delaySec: 0.065, durationSec: 0.42, peakGain: 0.09, type: 'triangle' },
      ];
    case 'phase_transition': {
      if (phase === 'equity_grant') {
        return [
          { freqHz: 659.25, delaySec: 0, durationSec: 0.34, peakGain: 0.15, type: 'sine' },
          { freqHz: 987.77, delaySec: 0.055, durationSec: 0.46, peakGain: 0.11, type: 'triangle' },
        ];
      }
      if (phase === 'disbursement') {
        return [
          { freqHz: 739.99, delaySec: 0, durationSec: 0.32, peakGain: 0.15, type: 'sine' },
          { freqHz: 1108.73, delaySec: 0.05, durationSec: 0.44, peakGain: 0.12, type: 'triangle' },
        ];
      }
      if (phase === 'board_signoff') {
        return [
          { freqHz: 587.33, delaySec: 0, durationSec: 0.38, peakGain: 0.15, type: 'sine' },
          { freqHz: 783.99, delaySec: 0.055, durationSec: 0.45, peakGain: 0.14, type: 'sine' },
          { freqHz: 1174.66, delaySec: 0.115, durationSec: 0.62, peakGain: 0.11, type: 'triangle' },
        ];
      }
      return [
        { freqHz: 587.33, delaySec: 0, durationSec: 0.3, peakGain: 0.14, type: 'sine' },
        { freqHz: 880.0, delaySec: 0.055, durationSec: 0.4, peakGain: 0.11, type: 'triangle' },
      ];
    }
  }
}

export class CodaAudioFoleyEngine {
  private readonly factory: () => AudioContextLike | null;
  private readonly targetMasterGain: number;
  private readonly supported: boolean;

  private ctx: AudioContextLike | null = null;
  private masterGainNode: GainNodeLike | null = null;
  private warmthFilter: BiquadFilterNodeLike | null = null;

  private enabled = false;
  private bgPaused = false;
  private docHidden = false;
  private stagePaused = false;
  private disposed = false;
  private cuesPlayed = 0;
  private lastCue: CodaFoleyCue | null = null;

  public constructor(options: CodaAudioFoleyOptions = {}) {
    this.factory = options.audioContextFactory ?? defaultAudioContextFactory;
    this.supported = isWebAudioSupported(options.audioContextFactory);
    const g = options.masterGain;
    this.targetMasterGain =
      typeof g === 'number' && Number.isFinite(g) && g > 0 && g <= 0.6 ? g : DEFAULT_MASTER_GAIN;
  }

  public isSilenced(): boolean {
    return this.bgPaused || this.docHidden || this.stagePaused;
  }

  public getSnapshot(): CodaAudioFoleySnapshot {
    const silenced = this.isSilenced();
    return {
      supported: this.supported,
      enabled: this.enabled,
      silenced,
      effectiveActive: !this.disposed && this.supported && this.enabled && !silenced,
      cuesPlayed: this.cuesPlayed,
      lastCue: this.lastCue,
      disposed: this.disposed,
    };
  }

  private ensureContext(): AudioContextLike | null {
    if (this.disposed || !this.supported) return null;
    if (this.ctx) return this.ctx;

    let created: AudioContextLike | null = null;
    try {
      created = this.factory();
    } catch {
      return null;
    }
    if (!created) return null;

    this.ctx = created;
    const master = created.createGain();
    master.gain.value = 0.0001;

    if (typeof created.createBiquadFilter === 'function') {
      const lp = created.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 3400;
      lp.Q.value = 0.7;
      master.connect(lp);
      lp.connect(created.destination);
      this.warmthFilter = lp;
    } else {
      master.connect(created.destination);
    }

    this.masterGainNode = master;
    return created;
  }

  private syncGainAndTransport(): void {
    if (this.disposed || !this.ctx || !this.masterGainNode) return;
    const now = this.ctx.currentTime;
    const shouldPlay = this.enabled && !this.isSilenced();

    try {
      this.masterGainNode.gain.cancelScheduledValues?.(now);
      if (shouldPlay) {
        if (this.ctx.state === 'suspended') {
          void this.ctx.resume().catch(() => {});
        }
        if (this.masterGainNode.gain.setTargetAtTime) {
          this.masterGainNode.gain.setTargetAtTime(this.targetMasterGain, now, 0.025);
        } else {
          this.masterGainNode.gain.setValueAtTime(this.targetMasterGain, now);
        }
      } else {
        if (this.masterGainNode.gain.setTargetAtTime) {
          this.masterGainNode.gain.setTargetAtTime(0.0001, now, 0.015);
        } else {
          this.masterGainNode.gain.setValueAtTime(0.0001, now);
        }
        if (this.ctx.state === 'running') {
          void this.ctx.suspend().catch(() => {});
        }
      }
    } catch {
      // Ignore Web Audio state errors in restricted browsers
    }
  }

  public setEnabled(nextEnabled: boolean): boolean {
    if (this.disposed) return false;
    const desired = Boolean(nextEnabled);
    if (!desired) {
      this.enabled = false;
      this.syncGainAndTransport();
      return false;
    }
    const ctx = this.ensureContext();
    if (!ctx) {
      this.enabled = false;
      return false;
    }
    this.enabled = true;
    this.syncGainAndTransport();
    if (!this.isSilenced()) {
      this.triggerCue('ui_enable');
    }
    return true;
  }

  public setBackgroundPaused(paused: boolean): void {
    this.bgPaused = Boolean(paused);
    this.syncGainAndTransport();
  }

  public setDocumentHidden(hidden: boolean): void {
    this.docHidden = Boolean(hidden);
    this.syncGainAndTransport();
  }

  public setStagePaused(paused: boolean): void {
    this.stagePaused = Boolean(paused);
    this.syncGainAndTransport();
  }

  public triggerCue(cue: CodaFoleyCue, phase?: PavilionActivityPhaseId): boolean {
    if (this.disposed || !this.enabled || this.isSilenced()) return false;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGainNode) return false;

    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    const notes = resolveFoleyNotes(cue, phase);
    const t0 = ctx.currentTime + 0.008;

    try {
      for (const note of notes) {
        const osc = ctx.createOscillator();
        const env = ctx.createGain();
        osc.type = note.type;
        osc.frequency.setValueAtTime(note.freqHz, t0 + note.delaySec);

        const attackEnd = t0 + note.delaySec + 0.014;
        const stopAt = t0 + note.delaySec + note.durationSec;

        env.gain.setValueAtTime(0.0001, t0 + note.delaySec);
        env.gain.exponentialRampToValueAtTime(note.peakGain, attackEnd);
        env.gain.exponentialRampToValueAtTime(0.0001, stopAt);

        osc.connect(env);
        env.connect(this.masterGainNode);

        osc.onended = () => {
          osc.disconnect?.();
          env.disconnect?.();
        };

        osc.start(t0 + note.delaySec);
        osc.stop(stopAt + 0.02);
      }

      this.cuesPlayed += 1;
      this.lastCue = cue;
      return true;
    } catch {
      return false;
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.enabled = false;

    try {
      this.masterGainNode?.disconnect?.();
      this.warmthFilter?.disconnect?.();
      if (this.ctx && this.ctx.state !== 'closed') {
        void this.ctx.close().catch(() => {});
      }
    } catch {
      // Ignore cleanup errors
    }

    this.masterGainNode = null;
    this.warmthFilter = null;
    this.ctx = null;
  }
}
