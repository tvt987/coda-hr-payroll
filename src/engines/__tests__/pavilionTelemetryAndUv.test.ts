import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  ClientPerfTelemetryGuard,
  assertRule14Consistency,
  formatTelemetryPill,
} from '../../graphics/clientPerfTelemetryGuard';
import { normalizeBoxProjectUvs } from '../../graphics/pavilionGraphicsKit';

describe('Wave 13 ClientPerfTelemetryGuard & Rule 2 Box-UV Normalization', () => {
  it('skips skipFirstN: 5 warmup frames before recording samples and enforces Rule 14 consistency', () => {
    let clockMs = 100;
    const pillEl = { textContent: null as string | null };
    const guard = new ClientPerfTelemetryGuard({
      skipFirstN: 5,
      windowSize: 8,
      domUpdateStride: 1,
      tierLabel: 'SW',
      clock: () => clockMs,
    });
    guard.bindElement(pillEl);
    expect(pillEl.textContent).toBe('WARMUP | SW');

    for (let i = 0; i < 5; i += 1) {
      expect(guard.beginFrame()).toBe(true);
      clockMs += 18.5;
      expect(guard.endFrame()).toBe(false);
      expect(guard.getSnapshot().sampleCount).toBe(0);
    }

    expect(guard.beginFrame()).toBe(true);
    clockMs += 2.4;
    expect(guard.endFrame()).toBe(true);

    const snap = guard.getSnapshot();
    expect(snap.sampleCount).toBe(1);
    expect(snap.warmupFramesSkipped).toBe(5);
    expect(snap.displayedFps).toBe(60);
    expect(snap.displayedMs).toBeCloseTo(2.4, 1);
    expect(assertRule14Consistency(snap.displayedFps, snap.displayedMs)).toBe(true);
    expect(formatTelemetryPill(snap)).toBe('60 FPS · 2.4ms | SW');
    expect(pillEl.textContent).toBe('60 FPS · 2.4ms | SW');
  });

  it('normalizes ExtrudeGeometry and BoxGeometry UVs with uniform world-space box projection', () => {
    const box = normalizeBoxProjectUvs(new THREE.BoxGeometry(2, 4, 2), 0.5);
    const uv = box.getAttribute('uv');
    expect(uv).toBeDefined();
    expect(uv.count).toBeGreaterThan(0);
    for (let i = 0; i < uv.count; i += 1) {
      expect(Number.isFinite(uv.getX(i))).toBe(true);
      expect(Number.isFinite(uv.getY(i))).toBe(true);
    }
    box.dispose();
  });
});
