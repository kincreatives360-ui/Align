import { describe, expect, it } from 'vitest';
import { canvasContentBounds, composeDistributionPose, distributionCardCount } from './composition';

describe('shared card distribution', () => {
  it('keeps template poses untouched until distribution is enabled', () => {
    const pose = { x: 1, y: 2, z: 3, o: 0.8 };
    expect(composeDistributionPose(pose, 0, 4, {
      enabled: false, axis: 'horizontal', fill: true, gap: 0.25, columns: 2,
      symmetry: 1, fade: 0.5, x: 1, y: 1, z: 1,
    }, 2, 1)).toEqual(pose);
  });

  it('places cards on a centered grid and applies offsets and edge fade', () => {
    const pose = composeDistributionPose({ x: 0, y: 0, z: 0, o: 1 }, 0, 4, {
      enabled: true, axis: 'horizontal', fill: true, gap: 0.25, columns: 2,
      symmetry: 1, fade: 0.5, x: 0.1, y: -0.2, z: 0.3,
    }, 2, 1);

    expect(pose.x).toBeCloseTo(-1.025);
    expect(pose.y).toBeCloseTo(0.425);
    expect(pose.z).toBeCloseTo(0.3);
    expect(pose.o).toBeCloseTo(0.5);
  });

  it('uses a stable column-major sequence for the vertical axis', () => {
    const config = {
      enabled: true, axis: 'vertical' as const, fill: false, gap: 0, columns: 2,
      symmetry: 1, fade: 0, x: 0, y: 0, z: 0,
    };
    const second = composeDistributionPose({}, 1, 4, config, 1, 1);
    expect(second.x).toBeCloseTo(-0.5);
    expect(second.y).toBeCloseTo(-0.5);
  });

  it('fills only to a complete row when fill is enabled', () => {
    expect(distributionCardCount(5, { enabled: true, axis: 'horizontal', fill: true, gap: 0, columns: 3, symmetry: 1, fade: 0, x: 0, y: 0, z: 0 })).toBe(6);
    expect(distributionCardCount(5, { enabled: true, axis: 'horizontal', fill: false, gap: 0, columns: 3, symmetry: 1, fade: 0, x: 0, y: 0, z: 0 })).toBe(5);
  });

  it('keeps aspect ratio while padding the frame content', () => {
    expect(canvasContentBounds(200, 100, 0.1)).toEqual({ x: 20, y: 10, width: 160, height: 80, scale: 0.8 });
  });
});
