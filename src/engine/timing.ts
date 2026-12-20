/** Timing utilities for the timeline and export panel.
 * These are pure functions derived from the reference `main.js` / `ui.js` logic.
 * No WebGL, no project state mutation.
 */
import type { ProjectState, ShotState, ShotTransition } from '../state/types';
import { byId } from '../templates/registry';
import { animationLoopDuration } from './animation';

const MIN_SHOT_DURATION = 0.2;

/** A finite number, or `fallback`. `Number(undefined) ?? x` is NaN, never x, so we check explicitly. */
export function numOr(v: unknown, fallback: number): number {
  if (v === undefined || v === null || v === '') return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

type TimedTemplate = { dur?: number; step?: boolean; perCard?: number; fixedN?: boolean; n: number };

/** The template's base duration in seconds (one full loop). Shared by the timeline and the frame builder. */
export function durationRef(t: TimedTemplate, P: Record<string, unknown>): number {
  if (t.step) {
    const n = t.fixedN ? t.n : numOr(P.count, t.n) || t.n;
    const per = t.perCard ?? 1.4;
    return per * n;
  }
  return t.dur ?? 10;
}

/** Base (untrimmed) loop duration for a single shot. */
export function shotBaseDuration(shot: Pick<ShotState, 'templateId' | 'params' | 'animation'>): number {
  const t = byId(shot.templateId);
  if (!t) return 10;
  return animationLoopDuration(durationRef(t, shot.params), shot.animation);
}

/** Effective (trimmed) duration of a single shot, clamped to at least 0.2s. */
export function shotEffectiveDuration(shot: Pick<ShotState, 'templateId' | 'params' | 'animation' | 'timing'>): number {
  const base = shotBaseDuration(shot);
  const trimIn = Math.max(0, shot.timing?.trimIn ?? 0);
  const trimOut = Math.max(0, shot.timing?.trimOut ?? 0);
  return Math.max(MIN_SHOT_DURATION, base - trimIn - trimOut);
}

function clampJoinDuration(transition: ShotTransition | undefined, prevDur: number, nextDur: number): number {
  if (!transition || transition.kind === 'cut' || transition.duration <= 0) return 0;
  const maxAllowed = Math.max(0, Math.min(prevDur, nextDur) * 0.5);
  return Math.min(transition.duration, maxAllowed);
}

export interface ShotSpan {
  shot: ShotState;
  index: number;
  baseDuration: number;
  duration: number;
  start: number;
  end: number;
}

export interface TransitionSpan {
  fromIndex: number;
  toIndex: number;
  start: number;
  end: number;
  duration: number;
  transition: ShotTransition;
  isSeam: boolean;
}

export interface SequenceTimeline {
  shots: ShotSpan[];
  joins: TransitionSpan[];
  seam: TransitionSpan | null;
  totalDuration: number;
}

/**
 * Compute sequence layout for an ordered list of shots.
 * Each non-`cut` transition overlaps the outgoing and incoming shots, pulling
 * subsequent shots earlier by `join.duration`. `shots[0].transitionIn` wraps
 * across the end-to-start loop seam when there are 2+ shots.
 */
export function sequenceTimeline(shots: ShotState[]): SequenceTimeline {
  if (!shots.length) {
    return { shots: [], joins: [], seam: null, totalDuration: 10 };
  }

  const durations = shots.map(s => ({
    base: shotBaseDuration(s),
    eff: shotEffectiveDuration(s),
  }));

  const spans: ShotSpan[] = [];
  const joins: TransitionSpan[] = [];
  let cursor = 0;

  for (let i = 0; i < shots.length; i++) {
    const { base, eff } = durations[i];
    if (i > 0) {
      const joinDur = clampJoinDuration(shots[i].transitionIn, durations[i - 1].eff, eff);
      cursor -= joinDur;
      if (joinDur > 0) {
        joins.push({
          fromIndex: i - 1,
          toIndex: i,
          start: cursor,
          end: cursor + joinDur,
          duration: joinDur,
          transition: shots[i].transitionIn,
          isSeam: false,
        });
      }
    }
    const start = cursor;
    const end = start + eff;
    spans.push({
      shot: shots[i],
      index: i,
      baseDuration: base,
      duration: eff,
      start,
      end,
    });
    cursor = end;
  }

  let seam: TransitionSpan | null = null;
  if (shots.length > 1) {
    const seamDur = clampJoinDuration(shots[0].transitionIn, durations[shots.length - 1].eff, durations[0].eff);
    if (seamDur > 0) {
      cursor = Math.max(MIN_SHOT_DURATION, cursor - seamDur);
      seam = {
        fromIndex: shots.length - 1,
        toIndex: 0,
        start: Math.max(0, cursor - seamDur),
        end: cursor,
        duration: seamDur,
        transition: shots[0].transitionIn,
        isSeam: true,
      };
    }
  }

  return {
    shots: spans,
    joins,
    seam,
    totalDuration: Math.max(MIN_SHOT_DURATION, cursor),
  };
}

export interface ResolvedSample {
  shot: ShotState;
  index: number;
  /** Local time inside the shot's untrimmed template timeline (accounts for trimIn). */
  localTime: number;
}

export interface ResolvedFrameTime {
  primary: ResolvedSample;
  incoming?: ResolvedSample;
  transition?: TransitionSpan & { progress: number };
}

/** Resolve a global sequence timestamp `t` into active shot(s) and transition progress. */
export function resolveAtTime(shots: ShotState[], t: number): ResolvedFrameTime | null {
  const seq = sequenceTimeline(shots);
  if (!seq.shots.length) return null;

  const wrapped = wrapTime(t, seq.totalDuration);

  // Check loop seam at the tail of the sequence
  if (seq.seam && wrapped >= seq.seam.start) {
    const fromSpan = seq.shots[seq.seam.fromIndex];
    const toSpan = seq.shots[seq.seam.toIndex];
    const offset = wrapped - seq.seam.start;
    const progress = Math.min(1, Math.max(0, offset / seq.seam.duration));
    return {
      primary: {
        shot: fromSpan.shot,
        index: fromSpan.index,
        localTime: (fromSpan.shot.timing?.trimIn ?? 0) + (wrapped - fromSpan.start),
      },
      incoming: {
        shot: toSpan.shot,
        index: toSpan.index,
        localTime: (toSpan.shot.timing?.trimIn ?? 0) + offset,
      },
      transition: { ...seq.seam, progress },
    };
  }

  // Check in-sequence joins
  for (const join of seq.joins) {
    if (wrapped >= join.start && wrapped < join.end) {
      const fromSpan = seq.shots[join.fromIndex];
      const toSpan = seq.shots[join.toIndex];
      const progress = Math.min(1, Math.max(0, (wrapped - join.start) / join.duration));
      return {
        primary: {
          shot: fromSpan.shot,
          index: fromSpan.index,
          localTime: (fromSpan.shot.timing?.trimIn ?? 0) + (wrapped - fromSpan.start),
        },
        incoming: {
          shot: toSpan.shot,
          index: toSpan.index,
          localTime: (toSpan.shot.timing?.trimIn ?? 0) + (wrapped - toSpan.start),
        },
        transition: { ...join, progress },
      };
    }
  }

  // Single active shot
  for (let i = seq.shots.length - 1; i >= 0; i--) {
    const span = seq.shots[i];
    if (wrapped >= span.start) {
      return {
        primary: {
          shot: span.shot,
          index: span.index,
          localTime: (span.shot.timing?.trimIn ?? 0) + (wrapped - span.start),
        },
      };
    }
  }

  const first = seq.shots[0];
  return {
    primary: {
      shot: first.shot,
      index: 0,
      localTime: first.shot.timing?.trimIn ?? 0,
    },
  };
}

/** Get the clip duration in seconds. */
export function clipLength(state: ProjectState): number {
  if (state.shots && state.shots.length > 0) {
    const first = state.shots[0];
    if (state.shots.length > 1 || (first.timing?.trimIn ?? 0) > 0 || (first.timing?.trimOut ?? 0) > 0) {
      return sequenceTimeline(state.shots).totalDuration;
    }
  }
  const t = byId(state.templateId);
  if (!t) return 10;
  const d = durationRef(t, state.params);
  return animationLoopDuration(d, state.animation);
}

/** Get clip info: { loop, clip, rate, loops } — same shape as the reference. */
export function clipInfo(state: ProjectState): { loop: number; clip: number; rate: number; loops: number } {
  const loop = clipLength(state);
  const ex = state.export;
  const clip = Math.max(0.5, ex?.duration || loop);
  if (!ex?.seamless) {
    return { loop, clip, rate: 1, loops: clip / loop };
  }
  const loops = Math.max(1, Math.round(clip / loop));
  return { loop, clip, rate: (loops * loop) / clip, loops };
}

/** Wrap `t` into [0, clipLength). */
export function wrapTime(t: number, len: number): number {
  if (!(len > 0)) return 0;
  return ((t % len) + len) % len;
}

/** Evaluate GSAP-style easing curve names used by shot transitions. */
export function easeTransition(easing: string, progress: number): number {
  const p = Math.min(1, Math.max(0, progress));
  switch (easing) {
    case 'linear':
      return p;
    case 'power1.inOut':
      return p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
    case 'power2.in':
      return p * p;
    case 'power2.out':
      return 1 - (1 - p) * (1 - p);
    case 'power3.inOut':
      return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
    case 'power2.inOut':
    default:
      return p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
  }
}

/** Format `t` as m:ss.t, e.g. 0:05.3. Rounds first so 59.96 reads 1:00.0, never 0:60.0. */
export function formatTime(t: number, _len: number): string {
  const tenths = Math.max(0, Math.round(t * 10));
  const minutes = Math.floor(tenths / 600);
  const seconds = (tenths % 600) / 10;
  return `${minutes}:${seconds.toFixed(1).padStart(4, '0')}`;
}
