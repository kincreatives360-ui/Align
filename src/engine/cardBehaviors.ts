import type { AnimationState } from '../state/types';
import { clamp01, mat4 } from './math';

export const ENTRANCE_PRESETS = [
  { value: 'none', label: 'None' },
  { value: 'fade-up', label: 'Fade Up (Rise)' },
  { value: 'fade-down', label: 'Fade Down (Drop)' },
  { value: 'slide-in-left', label: 'Slide in Left' },
  { value: 'slide-in-right', label: 'Slide in Right' },
  { value: 'pop-scale', label: 'Pop & Scale (Elastic)' },
  { value: 'elastic-drop', label: 'Elastic Drop' },
  { value: 'fly-3d-front', label: '3D Fly-In (Camera)' },
  { value: 'fly-3d-back', label: '3D Fly-In (Deep Space)' },
  { value: 'flip-cascade', label: '3D Flip Cascade' },
  { value: 'spiral-in', label: '3D Spiral In' },
  { value: 'magazine-unfold', label: '3D Magazine Unfold' },
  { value: 'zoom-blur', label: 'Zoom Inflow' },
  { value: 'split-reveal', label: 'Split Reveal' },
  { value: 'stagger-stair', label: 'Staircase Cascade' },
] as const;

export const EXIT_PRESETS = [
  { value: 'none', label: 'None' },
  { value: 'fade-down', label: 'Fade Down (Drop)' },
  { value: 'fade-up', label: 'Fade Up (Rise)' },
  { value: 'slide-out-left', label: 'Slide out Left' },
  { value: 'slide-out-right', label: 'Slide out Right' },
  { value: 'pop-dissolve', label: 'Pop Dissolve' },
  { value: 'fly-3d-out', label: '3D Fly-Out' },
  { value: 'flip-out', label: '3D Flip Out' },
  { value: 'magazine-close', label: '3D Magazine Close' },
  { value: 'spiral-out', label: '3D Spiral Out' },
  { value: 'sink-collapse', label: 'Sink Collapse' },
] as const;

export type StaggerOrder = 'forward' | 'reverse' | 'center-out' | 'random';

const cubicOut = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);
const cubicIn = (t: number) => Math.pow(clamp01(t), 3);
const elasticOut = (t: number) => {
  const x = clamp01(t);
  if (x === 0 || x === 1) return x;
  return Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
};

export function getCardStaggerRank(index: number, count: number, order: StaggerOrder = 'forward'): number {
  if (count <= 1) return 0;
  switch (order) {
    case 'reverse':
      return count - 1 - index;
    case 'center-out':
      return Math.abs(index - (count - 1) / 2);
    case 'random': {
      const hash = ((index * 2654435761) ^ (count * 1013904223)) >>> 0;
      return hash % count;
    }
    case 'forward':
    default:
      return index;
  }
}

/**
 * Apply Kin-Morion's 15 3D entrance presets and 11 3D exit presets
 * onto a card's model matrix, opacity, and blur.
 */
export function applyCardBehaviors(
  M0: Float32Array,
  cardIndex: number,
  totalCards: number,
  T: number,
  clipDur: number,
  anim: AnimationState,
  o0: number,
  blur0: number,
): { m: Float32Array; o0: number; blur0: number } {
  const entPreset = anim.entrancePreset ?? 'none';
  const exitPreset = anim.exitPreset ?? 'none';
  if (entPreset === 'none' && exitPreset === 'none') {
    return { m: M0, o0, blur0 };
  }

  let m = M0;
  let alpha = o0;
  let blur = blur0;
  const totalSec = Math.max(0.2, clipDur);
  const localT = ((T % totalSec) + totalSec) % totalSec;
  const WORLD = 1 / 380;

  if (entPreset !== 'none') {
    const dur = Math.max(0.05, anim.entranceDuration ?? 0.8);
    const stag = Math.max(0, anim.entranceStagger ?? 0.05);
    const rank = getCardStaggerRank(cardIndex, totalCards, anim.entranceOrder ?? 'forward');
    const startSec = rank * stag;
    if (localT < startSec) {
      return { m: mat4.mul(m, mat4.scaling(0.0001, 0.0001, 1)), o0: 0, blur0: blur };
    }
    const raw = clamp01((localT - startSec) / dur);
    if (raw < 1) {
      const useElastic = entPreset === 'pop-scale' || entPreset === 'elastic-drop';
      const t = useElastic ? elasticOut(raw) : cubicOut(raw);
      const invT = 1 - t;

      let dx = 0;
      let dy = 0;
      let dz = 0;
      let rx = 0;
      let ry = 0;
      let rz = 0;
      let sc = 1;
      let pivotLeft = false;

      switch (entPreset) {
        case 'fade-up':
          dy = -invT * 140 * WORLD;
          break;
        case 'fade-down':
          dy = invT * 140 * WORLD;
          break;
        case 'slide-in-left':
          dx = -invT * 700 * WORLD;
          break;
        case 'slide-in-right':
          dx = invT * 700 * WORLD;
          break;
        case 'pop-scale':
          sc = Math.max(0.05, t);
          break;
        case 'elastic-drop':
          dy = invT * 450 * WORLD;
          rz = invT * 0.15;
          break;
        case 'fly-3d-front':
          dz = invT * 750 * WORLD;
          rx = -invT * 0.45;
          sc = 1 + invT * 0.4;
          break;
        case 'fly-3d-back':
          dz = -invT * 1100 * WORLD;
          ry = invT * 0.6;
          sc = Math.max(0.15, 1 - invT * 0.6);
          break;
        case 'flip-cascade':
          ry = invT * (Math.PI / 2);
          dz = -invT * 300 * WORLD;
          break;
        case 'spiral-in':
          dz = -invT * 600 * WORLD;
          rz = invT * Math.PI;
          ry = invT * (Math.PI / 2);
          sc = 0.1 + 0.9 * t;
          break;
        case 'magazine-unfold':
          pivotLeft = true;
          ry = (cardIndex % 2 === 0 ? -1 : 1) * invT * (Math.PI / 2);
          dz = invT * 60 * WORLD;
          break;
        case 'zoom-blur':
          sc = 2.4 - 1.4 * t;
          alpha *= Math.pow(clamp01(raw), 2);
          blur += invT * 0.45;
          break;
        case 'split-reveal':
          dx = (cardIndex % 2 === 0 ? -1 : 1) * invT * 500 * WORLD;
          break;
        case 'stagger-stair':
          dx = invT * 200 * WORLD;
          dy = -invT * 200 * WORLD;
          dz = -invT * 300 * WORLD;
          break;
      }

      if (entPreset !== 'zoom-blur') alpha *= clamp01(raw * 1.35);
      if (dx || dy || dz) m = mat4.mul(mat4.translation(dx, dy, dz), m);
      if (pivotLeft) {
        m = mat4.mul(m, mat4.translation(-0.5, 0, 0));
        m = mat4.mul(m, mat4.rotY(ry));
        m = mat4.mul(m, mat4.translation(0.5, 0, 0));
      } else if (rx || ry || rz) {
        m = mat4.mul(m, mat4.model(0, 0, 0, rx, ry, rz, 1, 1));
      }
      if (sc !== 1) m = mat4.mul(m, mat4.scaling(sc, sc, 1));
    }
  }

  if (exitPreset !== 'none') {
    const dur = Math.max(0.05, anim.exitDuration ?? 0.8);
    const stag = Math.max(0, anim.exitStagger ?? 0.05);
    const rank = getCardStaggerRank(cardIndex, totalCards, anim.exitOrder ?? 'forward');
    const startSec = Math.max(0, totalSec - dur - Math.max(0, totalCards - 1) * stag) + rank * stag;
    if (localT >= startSec) {
      const raw = clamp01((localT - startSec) / dur);
      if (raw >= 1) {
        return { m: mat4.mul(m, mat4.scaling(0.0001, 0.0001, 1)), o0: 0, blur0: blur };
      }
      const t = cubicIn(raw);
      let dx = 0;
      let dy = 0;
      let dz = 0;
      let rx = 0;
      let ry = 0;
      let rz = 0;
      let sc = 1;
      let pivotLeft = false;

      switch (exitPreset) {
        case 'fade-down':
          dy = -t * 140 * WORLD;
          break;
        case 'fade-up':
          dy = t * 140 * WORLD;
          break;
        case 'slide-out-left':
          dx = -t * 700 * WORLD;
          break;
        case 'slide-out-right':
          dx = t * 700 * WORLD;
          break;
        case 'pop-dissolve':
          sc = 1 + t * 0.4;
          alpha *= Math.max(0, 1 - t * 1.5);
          break;
        case 'fly-3d-out':
          dz = t * 850 * WORLD;
          rx = t * 0.4;
          sc = 1 + t * 0.5;
          break;
        case 'flip-out':
          ry = t * (Math.PI / 2);
          dz = -t * 300 * WORLD;
          break;
        case 'magazine-close':
          pivotLeft = true;
          ry = (cardIndex % 2 === 0 ? -1 : 1) * t * (Math.PI / 2);
          break;
        case 'spiral-out':
          dz = -t * 700 * WORLD;
          rz = -t * Math.PI;
          ry = -t * (Math.PI / 2);
          sc = Math.max(0.1, 1 - 0.9 * t);
          break;
        case 'sink-collapse':
          dy = -t * 400 * WORLD;
          sc = 1 - t * 0.5;
          break;
      }

      if (exitPreset !== 'pop-dissolve') alpha *= 1 - t;
      if (dx || dy || dz) m = mat4.mul(mat4.translation(dx, dy, dz), m);
      if (pivotLeft) {
        m = mat4.mul(m, mat4.translation(-0.5, 0, 0));
        m = mat4.mul(m, mat4.rotY(ry));
        m = mat4.mul(m, mat4.translation(0.5, 0, 0));
      } else if (rx || ry || rz) {
        m = mat4.mul(m, mat4.model(0, 0, 0, rx, ry, rz, 1, 1));
      }
      if (sc !== 1) m = mat4.mul(m, mat4.scaling(sc, sc, 1));
    }
  }

  return { m, o0: clamp01(alpha), blur0: blur };
}
