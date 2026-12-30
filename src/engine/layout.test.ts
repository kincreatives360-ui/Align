import { describe, expect, it, vi } from 'vitest';
import { applyDisplacement, syncLabels } from './layout';
import { newProject } from '../state/defaults';
import type { Renderer } from '../render/Renderer';

describe('applyDisplacement modes', () => {
  it('adds deterministic organic motion without changing the Normal mode', () => {
    const params = { dispZ: 0.8, dispY: 0.4, dispSpeed: 1.5, dispOffset: 0.2 };
    const normal = applyDisplacement(params, 0.23, 3, 'normal');
    const organic = applyDisplacement(params, 0.23, 3, 'organic');

    expect(applyDisplacement(params, 0.23, 3)).toEqual(normal);
    expect(organic).not.toEqual(normal);
    const nextLoop = applyDisplacement(params, 1.23, 3, 'organic');
    expect(nextLoop.dz).toBeCloseTo(organic.dz, 12);
    expect(nextLoop.ay).toBeCloseTo(organic.ay, 12);
  });
});

describe('syncLabels canvas reuse', () => {
  it('reuses a single offscreen canvas per renderer across frames', () => {
    const fakeCtx = {
      clearRect: vi.fn(),
      drawImage: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
      translate: vi.fn(),
      scale: vi.fn(),
      fillText: vi.fn(),
      measureText: vi.fn(() => ({ width: 50 })),
      beginPath: vi.fn(),
      roundRect: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      fillRect: vi.fn(),
    } as unknown as CanvasRenderingContext2D;
    const spy = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(fakeCtx);
    try {
      const state = newProject();
      state.style.title.on = true;
      state.style.title.text = 'ALIGN';
      const setLabels = vi.fn();
      const renderer = { setLabels } as unknown as Renderer;

      syncLabels({ state, logos: new Map(), renderer }, 640, 480, 0.1);
      state.style.title.text = 'ALIGN UPDATED';
      syncLabels({ state, logos: new Map(), renderer }, 640, 480, 0.2);

      expect(setLabels).toHaveBeenCalledTimes(2);
      expect(setLabels.mock.calls[0][0]).toBeInstanceOf(HTMLCanvasElement);
      expect(setLabels.mock.calls[1][0]).toBe(setLabels.mock.calls[0][0]);
    } finally {
      spy.mockRestore();
    }
  });
});
