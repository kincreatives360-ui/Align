import { describe, it, expect } from 'vitest';
import {
  ANIMATOR_CATALOG,
  evalAnimatorEasing,
  evalCameraStops,
  evalMovementPath,
  evalRepeaterInstances,
  evalUnitAnimators,
} from './layerAnimators';
import { createDefaultAnimator } from '../state/layerDefaults';
import { MATERIAL_CATALOG } from './kineticLayerRenderer';

describe('modular layer animators, repeater, movement, and camera path', () => {
  it('exposes all 7 animator categories and 32 materials', () => {
    const categories = new Set(ANIMATOR_CATALOG.map(a => a.category));
    expect(categories.size).toBe(7);
    expect(MATERIAL_CATALOG.length).toBeGreaterThanOrEqual(32);
  });

  it('evaluates unit animators, stop-motion quantization, repeater, movement, and camera stops', () => {
    const a = createDefaultAnimator({ type: 'move', selector: 'wave', stopMotionFps: 12, amount: 1 });
    const r = evalUnitAnimators([a], 0, 5, 0.5, 4, 0.6);
    expect(Number.isFinite(r.dx)).toBe(true);
    expect(Number.isFinite(r.dy)).toBe(true);

    expect(evalAnimatorEasing(0, 'cubic-out')).toBe(0);
    expect(evalAnimatorEasing(1, 'cubic-out')).toBe(1);

    const copies = evalRepeaterInstances({
      on: true,
      copies: 4,
      distribution: 'centered',
      offsetX: 0.05,
      offsetY: 0.02,
      scaleStep: -0.05,
      rotateStep: 10,
      skewStep: 0,
      fadeStep: 0.1,
      delaySpread: 0.05,
      mirror: 'alternate',
    });
    expect(copies).toHaveLength(4);
    expect(copies[1].rot).toBe(-10);

    const mov = evalMovementPath({ path: 'circle', turnsPerSec: 1, radius: 0.2, phase: 0, turnAlongPath: true }, 0.25);
    expect(Math.abs(mov.dx)).toBeLessThan(1e-5);
    expect(mov.dy).toBeCloseTo(0.2, 4);

    const cam = evalCameraStops(
      [
        { id: 'c1', time: 0, orbit: 0, tilt: 0, zoom: 1, fov: 30 },
        { id: 'c2', time: 1, orbit: 40, tilt: 10, zoom: 1.5, fov: 40 },
      ],
      'straight',
      0.5,
      { fov: 30, zoom: 1, orbit: 0, tilt: 0 },
    );
    expect(cam.orbit).toBeCloseTo(20, 4);
    expect(cam.zoom).toBeCloseTo(1.25, 4);
  });
});
