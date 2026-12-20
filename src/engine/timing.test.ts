import { describe, expect, it } from 'vitest';
import {
  formatTime,
  wrapTime,
  numOr,
  durationRef,
  sequenceTimeline,
  resolveAtTime,
  clipLength,
  easeTransition,
} from './timing';
import { createShot, newProject } from '../state/defaults';

describe('numOr', () => {
  it('falls back for missing or non-numeric values (Number(undefined) ?? x is NaN, not x)', () => {
    expect(numOr(undefined, 1)).toBe(1);
    expect(numOr(null, 1)).toBe(1);
    expect(numOr('', 1)).toBe(1);
    expect(numOr('abc', 1)).toBe(1);
  });
  it('keeps real numbers, including zero', () => {
    expect(numOr(0, 1)).toBe(0);
    expect(numOr('0.5', 1)).toBe(0.5);
  });
});

describe('durationRef', () => {
  it('uses dur for continuous templates', () => {
    expect(durationRef({ dur: 12, n: 6 }, {})).toBe(12);
    expect(durationRef({ n: 6 }, {})).toBe(10);
  });
  it('never returns NaN for stepped templates with no count param', () => {
    const d = durationRef({ step: true, perCard: 2, n: 5 }, {});
    expect(d).toBe(10);
    expect(Number.isNaN(d)).toBe(false);
  });
  it('uses the template count when a stepped count is zero', () => {
    expect(durationRef({ step: true, perCard: 2, n: 5 }, { count: 0 })).toBe(10);
  });
});

describe('wrapTime / formatTime', () => {
  it('wraps into the clip', () => {
    expect(wrapTime(12, 10)).toBe(2);
    expect(wrapTime(-1, 10)).toBe(9);
    expect(wrapTime(5, 0)).toBe(0);
  });
  it('pads seconds and never prints 60', () => {
    expect(formatTime(5.3, 10)).toBe('0:05.3');
    expect(formatTime(59.96, 60)).toBe('1:00.0');
    expect(formatTime(65, 100)).toBe('1:05.0');
  });
});

describe('multishot sequenceTimeline & resolveAtTime', () => {
  it('computes overlapping transitions and loop-seam total duration', () => {
    const s1 = createShot({
      id: 's1',
      name: 'Shot 1',
      animation: { ...newProject().animation, duration: 10 },
      transitionIn: { kind: 'crossfade', duration: 0.6, easing: 'power2.inOut' },
    });
    const s2 = createShot({
      id: 's2',
      name: 'Shot 2',
      animation: { ...newProject().animation, duration: 8 },
      transitionIn: { kind: 'wipe', duration: 0.6, easing: 'power2.inOut' },
    });

    const seq = sequenceTimeline([s1, s2]);
    // 10 + 8 - 0.6 (s2 join) - 0.6 (s1 loop seam) = 16.8
    expect(seq.totalDuration).toBeCloseTo(16.8, 5);
    expect(seq.shots[0].start).toBe(0);
    expect(seq.shots[0].end).toBe(10);
    expect(seq.shots[1].start).toBeCloseTo(9.4, 5);
    expect(seq.shots[1].end).toBeCloseTo(17.4, 5);
    expect(seq.joins).toHaveLength(1);
    expect(seq.seam?.isSeam).toBe(true);
    expect(seq.seam?.start).toBeCloseTo(16.2, 5);
  });

  it('resolves primary, incoming, and trimmed localTime at any timestamp', () => {
    const s1 = createShot({
      id: 's1',
      animation: { ...newProject().animation, duration: 10 },
      timing: { trimIn: 1, trimOut: 1 }, // effective 8s
    });
    const s2 = createShot({
      id: 's2',
      animation: { ...newProject().animation, duration: 6 },
      transitionIn: { kind: 'crossfade', duration: 1, easing: 'power2.inOut' },
    });

    // Mid-shot 1 at t = 2 -> localTime = trimIn(1) + 2 = 3
    const mid1 = resolveAtTime([s1, s2], 2);
    expect(mid1?.primary.shot.id).toBe('s1');
    expect(mid1?.primary.localTime).toBeCloseTo(3, 5);
    expect(mid1?.incoming).toBeUndefined();

    // Inside s1 -> s2 join [7, 8) at t = 7.5 -> progress 0.5
    const joinSample = resolveAtTime([s1, s2], 7.5);
    expect(joinSample?.primary.shot.id).toBe('s1');
    expect(joinSample?.primary.localTime).toBeCloseTo(8.5, 5);
    expect(joinSample?.incoming?.shot.id).toBe('s2');
    expect(joinSample?.incoming?.localTime).toBeCloseTo(0.5, 5);
    expect(joinSample?.transition?.progress).toBeCloseTo(0.5, 5);
  });

  it('updates clipLength for multishot and trimmed single-shot projects', () => {
    const proj = newProject();
    const s2 = createShot({
      id: 's2',
      animation: { ...proj.animation, duration: 5 },
      transitionIn: { kind: 'cut', duration: 0, easing: 'power2.inOut' },
    });
    proj.shots = [
      { ...proj.shots[0], animation: { ...proj.animation, duration: 10 } },
      s2,
    ];
    expect(clipLength(proj)).toBeCloseTo(15, 5);
  });

  it('evaluates transition easing curves cleanly', () => {
    expect(easeTransition('linear', 0.25)).toBe(0.25);
    expect(easeTransition('power2.inOut', 0)).toBe(0);
    expect(easeTransition('power2.inOut', 0.5)).toBe(0.5);
    expect(easeTransition('power2.inOut', 1)).toBe(1);
    expect(easeTransition('power3.inOut', 0.25)).toBeLessThan(0.25);
  });
});
