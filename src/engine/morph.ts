import type {
  CameraDesc,
  CardDesc,
  FrameBackground,
  FrameDescriptor,
  MorphSequence,
  PostDesc,
  ShadowDesc,
  ShotTransition,
} from '../state/types';
import { clamp01, mat4, sstep, TAU } from './math';
import { easeTransition } from './timing';

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpVec(a: number[], b: number[], t: number): number[] {
  const len = Math.max(a.length, b.length);
  const out: number[] = [];
  for (let i = 0; i < len; i++) {
    out.push(lerp(a[i] ?? 0, b[i] ?? 0, t));
  }
  return out;
}

function lerpAngle(a: number, b: number, t: number): number {
  const diff = ((((b - a) % TAU) + TAU + Math.PI) % TAU) - Math.PI;
  return a + diff * t;
}

/** Normalized [0, 1] rank for card `index` in a morph sequence. */
export function cardSequenceRank(index: number, count: number, sequence: MorphSequence): number {
  if (count <= 1 || sequence === 'simultaneous') return 0;
  const norm = index / (count - 1);
  switch (sequence) {
    case 'cascade':
      return norm;
    case 'reverse':
      return 1 - norm;
    case 'center-out': {
      const mid = (count - 1) / 2;
      return mid > 0 ? Math.abs(index - mid) / mid : 0;
    }
    case 'edges-in': {
      const mid = (count - 1) / 2;
      return mid > 0 ? 1 - Math.abs(index - mid) / mid : 0;
    }
    default:
      return 0;
  }
}

/**
 * Per-card morph progress `p_i ∈ [0, 1]` given global eased progress `p`,
 * card index, total card count, sequence choreography, and stagger spread.
 */
export function cardMorphProgress(
  p: number,
  index: number,
  count: number,
  sequence: MorphSequence = 'cascade',
  spread = 0.45,
): number {
  const clampedP = clamp01(p);
  if (sequence === 'simultaneous' || count <= 1 || spread <= 0.001) {
    return clampedP;
  }
  const s = Math.max(0, Math.min(0.85, spread));
  const rank = cardSequenceRank(index, count, sequence);
  const start = rank * s;
  const end = start + (1 - s);
  return sstep(start, end, clampedP);
}

function morphCamera(a: CameraDesc, b: CameraDesc, p: number): CameraDesc {
  const eye: [number, number, number] = [
    lerp(a.eye[0], b.eye[0], p),
    lerp(a.eye[1], b.eye[1], p),
    lerp(a.eye[2], b.eye[2], p),
  ];
  const target: [number, number, number] = [
    lerp(a.target[0], b.target[0], p),
    lerp(a.target[1], b.target[1], p),
    lerp(a.target[2], b.target[2], p),
  ];
  const upA = a.up ?? [0, 1, 0];
  const upB = b.up ?? [0, 1, 0];
  return {
    fov: lerp(a.fov, b.fov, p),
    eye,
    target,
    up: [lerp(upA[0], upB[0], p), lerp(upA[1], upB[1], p), lerp(upA[2], upB[2], p)],
  };
}

function morphBackground(
  a: FrameBackground | null,
  b: FrameBackground | null,
  p: number,
): FrameBackground | null {
  if (!a && !b) return null;
  if (!a) return b;
  if (!b) return a;
  const cCount = Math.max(a.c.length, b.c.length);
  const c: number[] = [];
  for (let i = 0; i < cCount; i++) {
    const ca = (a.c[i] as unknown as number[] | undefined) ?? [0, 0, 0];
    const cb = (b.c[i] as unknown as number[] | undefined) ?? [0, 0, 0];
    (c as unknown as number[][]).push(lerpVec(ca, cb, p));
  }
  const ref = p < 0.5 ? a : b;
  return {
    mode: ref.mode,
    c,
    stops: [
      lerp(a.stops[0], b.stops[0], p),
      lerp(a.stops[1], b.stops[1], p),
      lerp(a.stops[2], b.stops[2], p),
      lerp(a.stops[3], b.stops[3], p),
    ],
    stopCount: ref.stopCount,
    phase: lerp(a.phase, b.phase, p),
    cycles: ref.cycles,
    scale: lerp(a.scale, b.scale, p),
    angle: lerpAngle(a.angle, b.angle, p),
    amt: lerp(a.amt, b.amt, p),
    transparent: p < 0.5 ? a.transparent : b.transparent,
    image: ref.image,
  };
}

function morphShadow(a: ShadowDesc | null, b: ShadowDesc | null, p: number): ShadowDesc | null {
  if (!a && !b) return null;
  const sa = a ?? { on: false, alpha: 0, soft: b!.soft, offset: b!.offset, color: b!.color };
  const sb = b ?? { on: false, alpha: 0, soft: a!.soft, offset: a!.offset, color: a!.color };
  return {
    on: sa.on || sb.on,
    alpha: lerp(sa.on ? sa.alpha : 0, sb.on ? sb.alpha : 0, p),
    soft: lerp(sa.soft, sb.soft, p),
    offset: lerp(sa.offset, sb.offset, p),
    color: lerpVec(sa.color, sb.color, p),
  };
}

function morphPost(a: PostDesc, b: PostDesc, p: number): PostDesc {
  const ref = p < 0.5 ? a : b;
  const u: PostDesc['u'] = { ...ref.u };
  const numericKeys = [
    'uEW', 'uER', 'uED', 'uES', 'uEF', 'uEH', 'uEB', 'uEX',
    'uLensR', 'uLensRef', 'uLensFrost', 'uLensDisp', 'uLensBevel',
    'uLensHi', 'uLensMag', 'uLensShadow', 'uLensTintA',
    'uGrain', 'uVig', 'uBloom', 'uChroma', 'uContrast', 'uSat',
    'uEdgeBlur', 'uExposure',
  ];
  for (const k of numericKeys) {
    const va = a.u[k];
    const vb = b.u[k];
    if (typeof va === 'number' && typeof vb === 'number') {
      u[k] = lerp(va, vb, p);
    }
  }
  if (Array.isArray(a.u.uEdge) && Array.isArray(b.u.uEdge)) {
    u.uEdge = lerpVec(a.u.uEdge, b.u.uEdge, p);
  }
  if (Array.isArray(a.u.uEdgeTint) && Array.isArray(b.u.uEdgeTint)) {
    u.uEdgeTint = lerpVec(a.u.uEdgeTint, b.u.uEdgeTint, p);
  }
  return {
    labels: ref.labels,
    seed: ref.seed,
    u,
  };
}

function morphCardPair(a: CardDesc, b: CardDesc, p: number): CardDesc {
  const x = lerp(a.x, b.x, p);
  const y = lerp(a.y, b.y, p);
  const z = lerp(a.z, b.z, p);
  const rx = lerpAngle(a.rx, b.rx, p);
  const ry = lerpAngle(a.ry, b.ry, p);
  const rz = lerpAngle(a.rz, b.rz, p);
  const sx = lerp(a.sx, b.sx, p);
  const sy = lerp(a.sy, b.sy, p);
  const faceChanged = a.face.key !== b.face.key;
  const swapDip = faceChanged ? 1 - Math.sin(p * Math.PI) * 0.25 : 1;

  return {
    m: mat4.model(x, y, z, rx, ry, rz, sx, sy),
    x,
    y,
    z,
    rx,
    ry,
    rz,
    sx,
    sy,
    w: lerp(a.w, b.w, p),
    h: lerp(a.h, b.h, p),
    face: p < 0.5 ? a.face : b.face,
    radius: lerp(a.radius, b.radius, p),
    opacity: lerp(a.opacity, b.opacity, p) * swapDip,
    blur: lerp(a.blur, b.blur, p),
    shade: lerp(a.shade, b.shade, p),
    border: lerp(a.border, b.border, p),
    glare: lerp(a.glare, b.glare, p),
    glareP: lerp(a.glareP, b.glareP, p),
    backMix: lerp(a.backMix, b.backMix, p),
    backCol: lerpVec(a.backCol, b.backCol, p),
    bright: lerp(a.bright, b.bright, p),
    tint: lerpVec(a.tint, b.tint, p),
    tintA: lerp(a.tintA, b.tintA, p),
    glassW: lerp(a.glassW, b.glassW, p),
    glassR: lerp(a.glassR, b.glassR, p),
    glassD: lerp(a.glassD, b.glassD, p),
    crumple: lerp(a.crumple, b.crumple, p),
    crSeed: p < 0.5 ? a.crSeed : b.crSeed,
    cloth: lerp(a.cloth, b.cloth, p),
    flutter: lerp(a.flutter, b.flutter, p),
    fabricPhase: lerp(a.fabricPhase, b.fabricPhase, p),
    weave: lerp(a.weave, b.weave, p),
    fabricSheen: lerp(a.fabricSheen, b.fabricSheen, p),
    bend: lerp(a.bend, b.bend, p),
    bendY: lerp(a.bendY, b.bendY, p),
    zBias: lerp(a.zBias, b.zBias, p),
    thick: lerp(a.thick, b.thick, p),
    edgeCol: lerpVec(a.edgeCol, b.edgeCol, p),
  };
}

/**
 * Morph two 3D `FrameDescriptor` scenes into a single interpolated `FrameDescriptor`
 * using sequenced per-card choreography (`cascade`, `reverse`, `center-out`, `edges-in`, `simultaneous`).
 */
export function morphFrame(
  fromDesc: FrameDescriptor,
  toDesc: FrameDescriptor,
  rawProgress: number,
  transition: Pick<ShotTransition, 'easing' | 'morphSequence' | 'morphSpread'>,
): FrameDescriptor {
  const p = easeTransition(transition.easing, rawProgress);
  const sequence: MorphSequence = transition.morphSequence ?? 'cascade';
  const spread = transition.morphSpread ?? 0.45;

  const fromCards = fromDesc.cards;
  const toCards = toDesc.cards;
  const count = Math.max(fromCards.length, toCards.length);
  const cards: CardDesc[] = [];

  for (let i = 0; i < count; i++) {
    const pi = cardMorphProgress(p, i, count, sequence, spread);
    const a = fromCards[i];
    const b = toCards[i];
    if (a && b) {
      cards.push(morphCardPair(a, b, pi));
    } else if (a) {
      const s = 1 - pi * 0.25;
      const sx = a.sx * s;
      const sy = a.sy * s;
      cards.push({
        ...a,
        sx,
        sy,
        m: mat4.model(a.x, a.y, a.z, a.rx, a.ry, a.rz, sx, sy),
        opacity: a.opacity * (1 - pi),
      });
    } else if (b) {
      const s = 0.75 + pi * 0.25;
      const sx = b.sx * s;
      const sy = b.sy * s;
      cards.push({
        ...b,
        sx,
        sy,
        m: mat4.model(b.x, b.y, b.z, b.rx, b.ry, b.rz, sx, sy),
        opacity: b.opacity * pi,
      });
    }
  }

  return {
    W: toDesc.W || fromDesc.W,
    H: toDesc.H || fromDesc.H,
    bg: morphBackground(fromDesc.bg, toDesc.bg, p),
    camera: morphCamera(fromDesc.camera, toDesc.camera, p),
    cards,
    shadow: morphShadow(fromDesc.shadow, toDesc.shadow, p),
    flare: p < 0.5 ? fromDesc.flare : toDesc.flare,
    post: morphPost(fromDesc.post, toDesc.post, p),
  };
}
