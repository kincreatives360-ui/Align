import { describe, it, expect } from 'vitest';
import { getBeatMarkers, getSnapTargets, snapTime } from './timelineSnap';
import { sequenceTimeline } from './timing';
import { createShot } from '../state/defaults';

describe('timelineSnap (beat markers & magnetic grid)', () => {
  it('computes beat markers from BPM and offset', () => {
    const beats = getBeatMarkers(
      {
        id: 'a1',
        name: 'beat.mp3',
        duration: 10,
        peaks: [0.5],
        volume: 1,
        offset: 0.25,
        beatBpm: 120,
        reactBand: 'full',
        beatReact: 0.4,
      },
      2.0,
    );
    expect(beats).toEqual([0.25, 0.75, 1.25, 1.75]);
  });

  it('collects shot boundaries, transition midpoints, ruler grid, and beats and snaps within threshold', () => {
    const s1 = createShot({ id: 's1', name: 'S1' });
    const s2 = createShot({
      id: 's2',
      name: 'S2',
      transitionIn: { kind: 'crossfade', duration: 1.0, easing: 'power2.inOut' },
    });
    const seq = sequenceTimeline([s1, s2]);
    const targets = getSnapTargets(seq, seq.totalDuration, {
      id: 'a1',
      name: 'beat.mp3',
      duration: 10,
      peaks: [0.5],
      volume: 1,
      offset: 0.1,
      beatBpm: 120,
      reactBand: 'full',
      beatReact: 0.4,
    });

    // Shot 1 end (10s) and beat at 1.1s should be in targets
    expect(targets).toContain(10);
    expect(targets).toContain(1.1);
    expect(snapTime(1.13, targets, 0.08)).toBe(1.1);
    expect(snapTime(1.31, targets, 0.05)).toBe(1.31);
  });
});
