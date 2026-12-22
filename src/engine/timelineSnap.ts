import type { AudioTrackState } from '../state/types';
import type { sequenceTimeline } from './timing';

type SequenceLayout = ReturnType<typeof sequenceTimeline>;

/** Compute detected audio beat timestamps (in seconds) within [0, totalDuration]. */
export function getBeatMarkers(
  audio: AudioTrackState | null | undefined,
  totalDuration: number,
): number[] {
  if (!audio || !(audio.beatBpm > 0) || totalDuration <= 0) return [];
  const interval = 60 / Math.max(30, Math.min(240, audio.beatBpm));
  const offset = ((audio.offset ?? 0) % interval + interval) % interval;
  const beats: number[] = [];
  for (let t = offset; t <= totalDuration + 1e-4; t += interval) {
    if (t >= 0) beats.push(Number(t.toFixed(4)));
    if (beats.length >= 400) break;
  }
  return beats;
}

/**
 * Collect all magnetic snap targets (in sequence seconds) across:
 * 1. Shot boundaries & transition midpoints
 * 2. Ruler seconds / half-seconds
 * 3. Detected audio beat markers
 */
export function getSnapTargets(
  seq: SequenceLayout,
  totalDuration: number,
  audio: AudioTrackState | null | undefined,
  zoom = 1,
): number[] {
  const targets = new Set<number>();
  if (totalDuration <= 0) return [0];

  // 1. Shot boundaries & transition midpoints
  for (const span of seq.shots) {
    targets.add(Number(span.start.toFixed(4)));
    targets.add(Number(span.end.toFixed(4)));
  }
  for (const join of seq.joins) {
    targets.add(Number((join.start + join.duration * 0.5).toFixed(4)));
  }
  if (seq.seam) {
    targets.add(Number((seq.seam.start + seq.seam.duration * 0.5).toFixed(4)));
  }

  // 2. Ruler seconds / half-seconds
  const gridStep = totalDuration / Math.max(1, zoom) <= 20 ? 0.5 : 1;
  for (let t = 0; t <= totalDuration + 1e-4; t += gridStep) {
    targets.add(Number(t.toFixed(4)));
  }

  // 3. Audio beat markers
  for (const beat of getBeatMarkers(audio, totalDuration)) {
    targets.add(beat);
  }

  return [...targets].sort((a, b) => a - b);
}

/** Magnetic threshold in seconds (~10px on the current track width). */
export function snapThresholdSec(totalDuration: number, trackWidthPx: number): number {
  if (totalDuration <= 0) return 0.08;
  const pxPerSec = Math.max(200, trackWidthPx) / totalDuration;
  return Math.max(0.05, Math.min(0.35, 10 / pxPerSec));
}

/** Snap `rawTime` to the nearest target within `thresholdSec`, or return `rawTime`. */
export function snapTime(rawTime: number, targets: number[], thresholdSec: number): number {
  if (!targets.length || thresholdSec <= 0) return rawTime;
  let best = rawTime;
  let bestDist = thresholdSec;
  for (const t of targets) {
    const d = Math.abs(rawTime - t);
    if (d <= bestDist) {
      bestDist = d;
      best = t;
    }
  }
  return best;
}
