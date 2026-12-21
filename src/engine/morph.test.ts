import { describe, expect, it } from 'vitest';
import { createShot, newProject } from '../state/defaults';
import { buildFrame } from './buildFrame';
import { cardMorphProgress, morphFrame } from './morph';

describe('morph engine', () => {
  it('computes sequenced stagger progress across cards', () => {
    // Cascade: card 0 leads card 3 at midpoint
    const c0 = cardMorphProgress(0.5, 0, 4, 'cascade', 0.5);
    const c3 = cardMorphProgress(0.5, 3, 4, 'cascade', 0.5);
    expect(c0).toBeGreaterThan(c3);

    // Reverse: card 3 leads card 0
    const r0 = cardMorphProgress(0.5, 0, 4, 'reverse', 0.5);
    const r3 = cardMorphProgress(0.5, 3, 4, 'reverse', 0.5);
    expect(r3).toBeGreaterThan(r0);

    // Center-out: middle card leads outer card
    const mid = cardMorphProgress(0.4, 2, 5, 'center-out', 0.5);
    const edge = cardMorphProgress(0.4, 0, 5, 'center-out', 0.5);
    expect(mid).toBeGreaterThan(edge);

    // Simultaneous: all cards match global progress
    expect(cardMorphProgress(0.35, 0, 5, 'simultaneous', 0.6)).toBeCloseTo(0.35, 5);
    expect(cardMorphProgress(0.35, 4, 5, 'simultaneous', 0.6)).toBeCloseTo(0.35, 5);
  });

  it('morphs card poses, camera, and unequal card counts smoothly', () => {
    const base = newProject();
    const s1 = createShot({ id: 's1', templateId: 'flare-duo', params: { count: 4 } });
    const s2 = createShot({
      id: 's2',
      templateId: 'flare-duo',
      params: { count: 6 },
      style: { ...base.style, camera: { ...base.style.camera, fov: 45, zoom: 1.4 } },
    });

    const d1 = buildFrame({ ...base, ...s1 }, 1, 640, 480);
    const d2 = buildFrame({ ...base, ...s2 }, 1, 640, 480);

    const mid = morphFrame(d1, d2, 0.5, {
      easing: 'linear',
      morphSequence: 'cascade',
      morphSpread: 0.4,
    });

    expect(mid.cards).toHaveLength(Math.max(d1.cards.length, d2.cards.length));
    expect(mid.camera.fov).toBeGreaterThan(Math.min(d1.camera.fov, d2.camera.fov) - 1e-4);
    expect(mid.camera.fov).toBeLessThan(Math.max(d1.camera.fov, d2.camera.fov) + 1e-4);
    for (const card of mid.cards) {
      expect(Number.isFinite(card.x)).toBe(true);
      expect(Number.isFinite(card.y)).toBe(true);
      expect(Number.isFinite(card.z)).toBe(true);
      expect(Number.isFinite(card.opacity)).toBe(true);
    }
  });
});
