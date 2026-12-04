import { describe, expect, it } from 'vitest';
import { applyDisplacement } from './layout';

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
