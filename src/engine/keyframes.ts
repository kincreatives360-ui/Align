import type { Keyframe, ProjectState, ShotState } from '../state/types';
import { setPath } from '../state/path';

/** Solve cubic-bezier(x1, y1, x2, y2) for y at progress x in [0, 1]. */
export function evalCubicBezier(curve: [number, number, number, number], x: number): number {
  const [x1, y1, x2, y2] = curve;
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  if (Math.abs(x1 - y1) < 1e-4 && Math.abs(x2 - y2) < 1e-4) return x;

  const sampleX = (t: number) => ((3 * (1 - t) * (1 - t) * t * x1) + (3 * (1 - t) * t * t * x2) + t * t * t);
  const sampleY = (t: number) => ((3 * (1 - t) * (1 - t) * t * y1) + (3 * (1 - t) * t * t * y2) + t * t * t);

  let lo = 0;
  let hi = 1;
  let t = x;
  for (let i = 0; i < 14; i++) {
    const xt = sampleX(t);
    if (Math.abs(xt - x) < 1e-4) break;
    if (xt < x) lo = t;
    else hi = t;
    t = (lo + hi) * 0.5;
  }
  return sampleY(t);
}

/** Interpolate a sorted list of keyframes at normalized time `u` in [0, 1]. */
export function sampleKeyframes(
  frames: Keyframe[],
  u: number,
  curve: [number, number, number, number] = [0.25, 0.1, 0.25, 1],
): number | null {
  if (!frames.length) return null;
  const sorted = frames.length > 1 ? frames.slice().sort((a, b) => a.time - b.time) : frames;
  if (u <= sorted[0].time) return sorted[0].value;
  if (u >= sorted[sorted.length - 1].time) return sorted[sorted.length - 1].value;

  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (u >= a.time && u <= b.time) {
      const span = Math.max(1e-5, b.time - a.time);
      const local = (u - a.time) / span;
      const e = evalCubicBezier(a.curve ?? curve, local);
      return a.value + (b.value - a.value) * e;
    }
  }
  return sorted[sorted.length - 1].value;
}

/** Apply all active shot keyframes at `localTime` onto a projected `ProjectState`. */
export function applyShotKeyframes(
  state: ProjectState,
  shot: ShotState,
  localTime: number,
  shotDuration: number,
): ProjectState {
  const kfMap = shot.keyframes;
  if (!kfMap) return state;
  const entries = Object.entries(kfMap);
  if (!entries.length) return state;

  const dur = Math.max(0.01, shotDuration);
  const u = Math.max(0, Math.min(1, localTime / dur));
  const curve = shot.easingCurve ?? [0.25, 0.1, 0.25, 1];
  let next = state;
  for (const [path, frames] of entries) {
    if (!frames?.length) continue;
    const val = sampleKeyframes(frames, u, curve);
    if (val !== null) next = setPath(next, path, val);
  }
  return next;
}
