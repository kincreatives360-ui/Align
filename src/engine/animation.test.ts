import { describe, expect, it } from 'vitest';
import { newProject } from '../state/defaults';
import { migrate } from '../state/migrate';
import { clipLength } from './timing';
import { animationLoopDuration, animationPhaseAt, isPreviewFrameDue } from './animation';

describe('shared animation timing', () => {
  it('keeps legacy template timing when the shared duration follows the template', () => {
    const state = newProject();
    expect(state.animation.duration).toBe(0);
    expect(animationLoopDuration(12, state.animation)).toBe(12);
    expect(animationLoopDuration(12, { ...state.animation, alternate: true })).toBe(24);
  });

  it('uses a project duration override and wraps a forward phase', () => {
    const animation = { ...newProject().animation, duration: 8 };
    expect(animationLoopDuration(12, animation)).toBe(8);
    expect(animationPhaseAt(2, 8, animation, 8)).toBeCloseTo(0.25);
  });

  it('uses shared duration and alternate settings for the editor timeline', () => {
    const state = newProject();
    state.animation.duration = 8;
    expect(clipLength(state)).toBe(8);
    state.animation.alternate = true;
    expect(clipLength(state)).toBe(16);
  });

  it('reverses an alternate loop continuously and supports reverse direction', () => {
    const base = newProject().animation;
    expect(animationPhaseAt(1.5, 1, { ...base, alternate: true }, 4)).toBeCloseTo(0.5);
    expect(animationPhaseAt(0.25, 1, { ...base, direction: 'reverse' }, 4)).toBeCloseTo(0.75);
  });

  it('holds the phase on configured step boundaries', () => {
    const animation = { ...newProject().animation, movement: 'steps' as const };
    expect(animationPhaseAt(0.49, 1, animation, 4)).toBeCloseTo(0.25);
  });

  it('throttles preview playback while allowing urgent redraws immediately', () => {
    expect(isPreviewFrameDue(1000, 1020, 30, false)).toBe(false);
    expect(isPreviewFrameDue(1000, 1034, 30, false)).toBe(true);
    expect(isPreviewFrameDue(1000, 1001, 30, true)).toBe(true);
  });

  it('scales loop duration inversely with animation speed', () => {
    const base = newProject().animation;
    expect(animationLoopDuration(10, { ...base, speed: 2 })).toBe(5);
    expect(animationLoopDuration(10, { ...base, speed: 0.5 })).toBe(20);
  });

  it('fills shared animation and composition defaults when migrating existing projects', () => {
    const oldProject = { ...newProject(), animation: undefined, composition: undefined };
    const migrated = migrate(oldProject);

    expect(migrated.animation).toEqual(newProject().animation);
    expect(migrated.composition).toEqual(newProject().composition);
  });
});
