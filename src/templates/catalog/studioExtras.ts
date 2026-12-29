import type { CardPose, Env, P, Template } from '../types';
import { clamp01, ease, lerp, M, num, RX, RY, RZ, str, T, TAU, wrap } from '../kit';
import { mat4 } from '../../engine/math';
import { adaptReferenceControls } from '../referenceControls';
import type {
  ReferenceControl,
  ReferenceRangeControl,
  ReferenceSegmentControl,
  ReferenceSelectControl,
} from '../referenceControls';

const PI = Math.PI;
const D2R = PI / 180;

const range = (
  key: string,
  label: string,
  min: number,
  max: number,
  def: number,
  step = 0.01,
  extra: Partial<ReferenceRangeControl> = {},
): ReferenceRangeControl => ({ key, label, type: 'range', min, max, step, def, ...extra });

const whole = (
  key: string,
  label: string,
  min: number,
  max: number,
  def: number,
  extra: Partial<ReferenceRangeControl> = {},
): ReferenceRangeControl => range(key, label, min, max, def, 1, extra);

const group = (name: string): ReferenceControl => ({ group: name });
const segment = (
  key: string,
  label: string,
  options: Record<string, string>,
  def: string,
): ReferenceSegmentControl => ({ key, label, type: 'seg', options, def });

const select = (
  key: string,
  label: string,
  options: Record<string, string>,
  def: string,
): ReferenceSelectControl => ({ key, label, type: 'select', options, def });

const params = (controls: ReferenceControl[]) => adaptReferenceControls(controls);

const smoothstep = (a: number, b: number, v: number): number => {
  const t = clamp01((v - a) / Math.max(1e-5, b - a));
  return t * t * (3 - 2 * t);
};

/* ------------------------------------------------------------------ */
/* 1. Spline Trail                                                    */
/* ------------------------------------------------------------------ */

function sampleSplinePath(path: string, s: number, w: number, h: number): { x: number; y: number } {
  const t = s * TAU;
  switch (path) {
    case 'sway':
      return { x: Math.sin(t) * w * 0.5, y: Math.cos(t * 0.5) * h * 0.35 };
    case 'sweep':
      return { x: (s - 0.5) * w * 1.1, y: Math.sin(s * PI) * h * 0.45 - h * 0.15 };
    case 'circle':
      return { x: Math.cos(t) * w * 0.42, y: Math.sin(t) * h * 0.42 };
    case 'eight':
      return { x: Math.sin(t) * w * 0.46, y: Math.sin(t * 2) * h * 0.32 };
    case 'bow':
      return { x: Math.sin(t) * w * 0.5, y: -Math.cos(t) * h * 0.25 + h * 0.1 };
    case 'wander':
    default:
      return {
        x: Math.sin(t + 0.4) * w * 0.42 + Math.cos(t * 2) * w * 0.14,
        y: Math.cos(t * 1.5) * h * 0.36 + Math.sin(t * 3) * h * 0.08,
      };
  }
}

function splineTrailLayout(i: number, P: P, E: Env): CardPose {
  const n = Math.max(1, E.n);
  const dir = str(P.dir, 'fwd') === 'rev' ? -1 : 1;
  const s = wrap(i / n + dir * E.p, 1);
  const path = str(P.path, 'eight');
  const pw = num(P.pathW, 2.4);
  const ph = num(P.pathH, 1.5);
  const pt = sampleSplinePath(path, s, pw, ph);
  const ptNext = sampleSplinePath(path, wrap(s + 0.01, 1), pw, ph);
  const tang = str(P.rotMode, 'upright') === 'tangent'
    ? Math.atan2(ptNext.y - pt.y, ptNext.x - pt.x)
    : 0;

  const tilt = num(P.pathTilt, 14) * D2R;
  const popFrom = num(P.popFrom, 0.35);
  const fallAway = num(P.fallAway, 1.6);
  const birth = smoothstep(0, 0.18, s);
  const fadeOut = 1 - smoothstep(0.82, 1, s);
  const sc = lerp(popFrom, 1, birth) * lerp(1, 0.65, smoothstep(0.7, 1, s));
  const z = -fallAway * Math.pow(1 - s, 1.5) + pt.y * Math.sin(tilt);

  return {
    m: M(T(pt.x, pt.y * Math.cos(tilt), z), RZ(tang)),
    s: sc,
    o: birth * fadeOut,
    blur: (1 - birth) * num(P.birthBlur, 0.45),
  };
}

/* ------------------------------------------------------------------ */
/* 2. Corridor Tunnel                                                 */
/* ------------------------------------------------------------------ */

function corridorTunnelLayout(i: number, P: P, E: Env): CardPose {
  const n = Math.max(4, E.n);
  const perRing = 4;
  const rings = Math.max(1, Math.ceil(n / perRing));
  const ringIdx = Math.floor(i / perRing);
  const side = i % perRing;

  const dir = str(P.dir, 'fwd') === 'rev' ? -1 : 1;
  const s = wrap(ringIdx / rings + dir * E.p, 1);
  const depthSpan = num(P.corridorDepth, 9);
  const z = lerp(-depthSpan, 1.8, s);

  const w = num(P.corridorW, 1.45);
  const h = num(P.corridorH, 1.05);
  const twist = num(P.twistCell, 12) * D2R * (1 - s) * rings * 0.25;

  let lx = 0;
  let ly = 0;
  let rz = 0;
  let rx = 0;
  let ry = 0;
  if (side === 0) { lx = -w; ry = PI / 2; }
  else if (side === 1) { lx = w; ry = -PI / 2; }
  else if (side === 2) { ly = h; rx = PI / 2; }
  else { ly = -h; rx = -PI / 2; }

  const fade = smoothstep(0, 0.2, s) * (1 - smoothstep(0.9, 1, s));
  return {
    m: M(T(0, 0, z), RZ(twist), T(lx, ly, 0), RX(rx), RY(ry), RZ(rz)),
    s: num(P.slabSize, 1),
    o: fade,
    b: 1 - num(P.depthFade, 0.65) * (1 - s),
    blur: num(P.depthFade, 0.65) * 0.35 * (1 - s),
  };
}

/* ------------------------------------------------------------------ */
/* 3. Closed-Loop Track (Racetrack / Mobius / Torus / Disk)           */
/* ------------------------------------------------------------------ */

function loopTrackLayout(i: number, P: P, E: Env): CardPose {
  const n = Math.max(1, E.n);
  const dir = str(P.dir, 'fwd') === 'rev' ? -1 : 1;
  const th = wrap(i / n + dir * E.p, 1) * TAU;
  const shape = str(P.trackShape, 'mobius');
  const R = num(P.trackW, 1.5);

  let x = Math.cos(th) * R;
  let y = 0;
  let z = Math.sin(th) * R * 0.72;
  let rx = 0;
  let ry = -th + PI / 2;
  let rz = 0;

  if (shape === 'racetrack') {
    x = Math.cos(th) * R * 1.25;
    z = Math.sin(th) * R * 0.55;
    ry = Math.atan2(-Math.cos(th) * 0.55, Math.sin(th) * 1.25);
  } else if (shape === 'mobius') {
    const twist = th * 0.5;
    rx = twist;
    y = Math.sin(th * 2) * 0.18;
  } else if (shape === 'torus') {
    const minor = R * 0.32;
    const phi = th * 3;
    x = (R + minor * Math.cos(phi)) * Math.cos(th);
    z = (R + minor * Math.cos(phi)) * Math.sin(th);
    y = minor * Math.sin(phi);
    rx = phi * 0.35;
  } else if (shape === 'disk') {
    x = Math.cos(th) * R;
    y = Math.sin(th) * R * 0.78;
    z = 0;
    ry = 0;
    rz = th + PI / 2;
  }

  const pitch = num(P.pitch, 24) * D2R;
  const yaw = num(P.yaw, 12) * D2R;
  return {
    m: M(RX(pitch), RY(yaw), T(x, y, z), RY(ry), RX(rx), RZ(rz)),
    b: 1 - num(P.depthFade, 0.45) * clamp01((-z + R) / (2 * R)),
  };
}

/* ------------------------------------------------------------------ */
/* 4. Bento Box                                                       */
/* ------------------------------------------------------------------ */

const BENTO_SLOTS: Record<string, Array<[number, number, number, number]>> = {
  'hero-top': [
    [0, 0.48, 2.2, 0.92],
    [-0.75, -0.52, 0.7, 0.85],
    [0, -0.52, 0.7, 0.85],
    [0.75, -0.52, 0.7, 0.85],
  ],
  'hero-left': [
    [-0.65, 0, 1.05, 1.85],
    [0.55, 0.5, 1.1, 0.85],
    [0.2, -0.5, 0.52, 0.85],
    [0.9, -0.5, 0.52, 0.85],
  ],
  split: [
    [-0.58, 0.25, 1.05, 1.25],
    [0.58, -0.25, 1.05, 1.25],
    [-0.58, -0.68, 1.05, 0.42],
    [0.58, 0.68, 1.05, 0.42],
  ],
  five: [
    [-0.7, 0.45, 0.85, 0.85],
    [0.45, 0.45, 1.3, 0.85],
    [-0.75, -0.48, 0.75, 0.85],
    [0, -0.48, 0.65, 0.85],
    [0.75, -0.48, 0.75, 0.85],
  ],
  six: [
    [-0.75, 0.48, 0.7, 0.85],
    [0, 0.48, 0.7, 0.85],
    [0.75, 0.48, 0.7, 0.85],
    [-0.75, -0.48, 0.7, 0.85],
    [0, -0.48, 0.7, 0.85],
    [0.75, -0.48, 0.7, 0.85],
  ],
};

function bentoBoxLayout(i: number, P: P, E: Env): CardPose {
  const layoutKey = str(P.bentoLayout, 'hero-left');
  const slots = BENTO_SLOTS[layoutKey] ?? BENTO_SLOTS['hero-left'];
  const slot = slots[i % slots.length];
  const scaleBox = num(P.boxSize, 1);
  const wave = num(P.waves, 0.25) * Math.sin(E.p * TAU + i * num(P.stagger, 0.5)) * 0.06;
  const enter = smoothstep(0, 0.22, wrap(E.p - i * 0.05, 1));
  const settle = lerp(1 + num(P.settleZoom, 0.14), 1, ease.outCubic(enter));

  const sx = (slot[2] / Math.max(0.2, E.w)) * scaleBox * settle;
  const sy = (slot[3] / Math.max(0.2, E.h)) * scaleBox * settle;
  return {
    m: mat4.mul(T(slot[0] * scaleBox, slot[1] * scaleBox + wave, 0), mat4.scaling(sx, sy, 1)),
    o: 0.25 + 0.75 * enter,
  };
}

/* ------------------------------------------------------------------ */
/* 5. Mosaic Tiles                                                    */
/* ------------------------------------------------------------------ */

function mosaicTilesLayout(i: number, P: P, E: Env): CardPose {
  const cols = Math.max(1, Math.round(num(P.cols, 4)));
  const rows = Math.max(1, Math.ceil(E.n / cols));
  const col = i % cols;
  const row = Math.floor(i / cols);
  const gap = num(P.gap, 0.08);
  const gx = (col - (cols - 1) / 2) * (E.w + gap);
  const gy = ((rows - 1) / 2 - row) * (E.h + gap);

  const ord = str(P.order, 'diag');
  let rank = i / Math.max(1, E.n - 1);
  if (ord === 'col') rank = (col * rows + row) / Math.max(1, E.n - 1);
  else if (ord === 'diag') rank = (col + row) / Math.max(1, cols + rows - 2);
  else if (ord === 'center') {
    const d = Math.hypot(col - (cols - 1) / 2, row - (rows - 1) / 2);
    rank = d / Math.max(1, Math.hypot(cols / 2, rows / 2));
  } else if (ord === 'random') {
    rank = E.rnd(i, 7);
  }

  const stag = num(P.stagger, 0.35);
  const phase = wrap(E.p - rank * stag, 1);
  const assemble = smoothstep(0, 0.28, phase) * (1 - smoothstep(0.75, 1, phase));
  const scatter = num(P.scatter, 1.2) * (1 - assemble);
  const rxS = (E.rnd(i, 1) - 0.5) * 2 * scatter;
  const ryS = (E.rnd(i, 2) - 0.5) * 2 * scatter;
  const rzS = (E.rnd(i, 3) - 0.5) * 1.4 * scatter;

  const mode = str(P.mode, 'assemble');
  const popBoost = mode === 'pop' ? 1 + Math.sin(phase * PI) * 0.25 : 1;

  return {
    m: M(T(gx + rxS, gy + ryS, -scatter * 1.5), RZ(rzS)),
    s: popBoost * (0.4 + 0.6 * assemble),
    o: 0.15 + 0.85 * assemble,
  };
}

/* ------------------------------------------------------------------ */
/* 6. Droste Scale & Shape Wipe                                       */
/* ------------------------------------------------------------------ */

function drosteScaleLayout(i: number, P: P, E: Env): CardPose {
  const n = Math.max(1, E.n);
  const s = wrap(i / n + E.p, 1);
  const style = str(P.style, 'nest');
  const grow = str(P.growFrom, 'center');
  const spin = num(P.spinIn, 0) * D2R;

  let sc = style === 'recede' ? lerp(1.6, 0.12, s) : lerp(0.12, 1.65, s);
  if (style === 'bloom') sc = lerp(0.05, 1.4, ease.outCubic(s));

  let ox = 0;
  let oy = 0;
  if (grow === 'top') oy = (1 - sc) * 0.55;
  else if (grow === 'bottom') oy = -(1 - sc) * 0.55;
  else if (grow === 'left') ox = -(1 - sc) * 0.75;
  else if (grow === 'right') ox = (1 - sc) * 0.75;

  return {
    m: M(T(ox, oy, lerp(-1.8, 0.6, s)), RZ((1 - s) * spin)),
    s: sc * num(P.fullSize, 1.15),
    o: smoothstep(0, 0.18, s) * (1 - smoothstep(0.84, 1, s)),
    zBias: s * 0.1,
  };
}

function shapeWipeLayout(i: number, P: P, E: Env): CardPose {
  const n = Math.max(1, E.n);
  const u = wrap(E.p * n, n);
  const r = wrap(i - u, n);
  const t = r > n - 1 ? r - n : r;
  const dir = str(P.wipeDir, 'left');
  const shape = str(P.shape, 'edge');
  const settle = num(P.settleZoom, 0.08);

  if (t < 0) {
    const p = clamp01(-t);
    let dx = 0;
    let dy = 0;
    if (dir === 'left') dx = -p * 2.4;
    else if (dir === 'right') dx = p * 2.4;
    else if (dir === 'up') dy = p * 1.8;
    else dy = -p * 1.8;

    const sc = shape === 'pop' ? lerp(1, 0.25, p) : lerp(1, 1 + settle, p);
    return {
      x: dx,
      y: dy,
      z: 0.08,
      s: sc * num(P.frameSize, 1.15),
      o: 1 - smoothstep(0.65, 1, p),
      zBias: 0.2,
    };
  }

  if (t < 1.2) {
    const enter = 1 - clamp01(t);
    return {
      x: 0,
      y: 0,
      z: -0.05 * t,
      s: lerp(1 + settle, 1, enter) * num(P.frameSize, 1.15),
      o: 1,
      zBias: 0.05,
    };
  }

  return { x: 0, y: 0, z: -0.2, s: 0.001, o: 0 };
}

/* ------------------------------------------------------------------ */
/* 7. Gravity Pile (Deterministic 2D Rigid-Body Sim)                  */
/* ------------------------------------------------------------------ */

interface GravityBody {
  x0: number;
  vx: number;
  rz0: number;
  vrz: number;
  delay: number;
}

const gravityCache = new Map<string, GravityBody[]>();

function getGravityBodies(n: number, seed: number, startTilt: number, dropEvery: number): GravityBody[] {
  const key = `${n}:${seed}:${startTilt}:${dropEvery}`;
  const hit = gravityCache.get(key);
  if (hit) return hit;

  const rnd = (i: number, salt: number) => {
    const v = Math.sin((i + 1) * 91.7 + seed * 37.3 + salt * 19.1) * 43758.5453;
    return v - Math.floor(v);
  };

  const bodies: GravityBody[] = [];
  for (let i = 0; i < n; i++) {
    bodies.push({
      x0: (rnd(i, 1) - 0.5) * 2.1,
      vx: (rnd(i, 2) - 0.5) * 0.45,
      rz0: (rnd(i, 3) - 0.5) * 2 * startTilt * D2R,
      vrz: (rnd(i, 4) - 0.5) * 2.2,
      delay: (i / Math.max(1, n)) * Math.min(0.65, dropEvery * n * 0.08),
    });
  }
  gravityCache.set(key, bodies);
  return bodies;
}

function gravityPileLayout(i: number, P: P, E: Env): CardPose {
  const n = Math.max(1, E.n);
  const g = Math.max(0.5, num(P.gravity, 4.5));
  const bounce = clamp01(num(P.bounce, 0.35));
  const friction = clamp01(num(P.friction, 0.6));
  const startTilt = num(P.startTilt, 28);
  const seed = Math.round(num(P.seed, 1));
  const dropEvery = num(P.dropEvery, 0.5);

  const bodies = getGravityBodies(n, seed, startTilt, dropEvery);
  const b = bodies[i % bodies.length];

  const t = Math.max(0, E.p * 2.6 - b.delay);
  const floorY = -0.68 + (i / Math.max(1, n)) * 0.08;
  const startY = 1.6;
  const dist = startY - floorY;
  const tHit = Math.sqrt((2 * dist) / g);

  let y = startY;
  let x = b.x0 + b.vx * t * (1 - friction * 0.4);
  let rz = b.rz0 + b.vrz * Math.min(t, tHit);

  if (t < tHit) {
    y = startY - 0.5 * g * t * t;
  } else {
    const dt = t - tHit;
    const vImpact = g * tHit * bounce;
    const tBounce = (2 * vImpact) / g;
    if (dt < tBounce && bounce > 0.05) {
      y = floorY + vImpact * dt - 0.5 * g * dt * dt;
      rz += (dt / Math.max(0.05, tBounce)) * 0.14 * (i % 2 ? 1 : -1);
    } else {
      y = floorY;
      x = b.x0 + b.vx * tHit * (1 - friction * 0.5);
    }
  }

  return {
    m: M(T(x, y, i * 0.004), RZ(rz)),
    o: E.p >= b.delay ? 1 : 0,
  };
}

/* ------------------------------------------------------------------ */
/* Catalog Export                                                     */
/* ------------------------------------------------------------------ */

export const STUDIO_EXTRA_TEMPLATES: Template[] = [
  {
    id: 'spline-trail',
    name: 'Spline Trail',
    cat: 'kinetic',
    n: 12,
    aspect: 0.8,
    cardH: 0.55,
    dur: 12,
    frame: '16:9',
    isNew: true,
    desc: 'Cards travel along a sweeping 3D spline path, popping in and receding into depth.',
    params: params([
      group('Layout'),
      select('path', 'Path', { eight: 'Figure Eight', wander: 'Wander', sway: 'Sway', sweep: 'Sweep', circle: 'Circle', bow: 'Bow' }, 'eight'),
      range('pathW', 'Path width', 0.8, 4, 2.4),
      range('pathH', 'Path height', 0.5, 3, 1.5),
      range('pathTilt', 'Path tilt', -45, 45, 14, 1, { unit: '°' }),
      segment('rotMode', 'Orientation', { upright: 'Upright', tangent: 'Tangent' }, 'upright'),
      group('Motion'),
      segment('dir', 'Direction', { fwd: 'Forward', rev: 'Reverse' }, 'fwd'),
      range('popFrom', 'Pop from', 0.1, 1, 0.35),
      range('fallAway', 'Fall away', 0, 4, 1.6),
      group('Look'),
      range('birthBlur', 'Birth blur', 0, 1, 0.45),
    ]),
    layout: splineTrailLayout,
  },
  {
    id: 'corridor-tunnel',
    name: 'Corridor Tunnel',
    cat: '3d',
    n: 24,
    aspect: 1.25,
    cardH: 0.85,
    dur: 12,
    fov: 38,
    frame: '16:9',
    isNew: true,
    desc: 'A twisting rectangular 3D corridor receding endlessly into depth.',
    params: params([
      group('Layout'),
      range('corridorW', 'Width', 0.7, 2.5, 1.45),
      range('corridorH', 'Height', 0.6, 2, 1.05),
      range('corridorDepth', 'Depth', 4, 18, 9),
      range('slabSize', 'Slab size', 0.4, 1.5, 1),
      range('twistCell', 'Twist per cell', -35, 35, 12, 1, { unit: '°' }),
      group('Motion'),
      segment('dir', 'Direction', { fwd: 'Forward', rev: 'Reverse' }, 'fwd'),
      group('Look'),
      range('depthFade', 'Depth fade', 0, 1, 0.65),
    ]),
    layout: corridorTunnelLayout,
  },
  {
    id: 'loop-track',
    name: 'Loop Track',
    cat: 'ring',
    n: 18,
    aspect: 0.8,
    cardH: 0.48,
    dur: 14,
    frame: '16:9',
    isNew: true,
    desc: 'Cards glide continuously along closed 3D Racetrack, Mobius, Torus, or Disk loops.',
    params: params([
      group('Layout'),
      select('trackShape', 'Track', { mobius: 'Mobius', racetrack: 'Racetrack', torus: 'Torus', disk: 'Disk' }, 'mobius'),
      range('trackW', 'Track width', 0.8, 2.6, 1.5),
      group('Motion'),
      segment('dir', 'Direction', { fwd: 'Forward', rev: 'Reverse' }, 'fwd'),
      range('pitch', 'Pitch', -60, 60, 24, 1, { unit: '°' }),
      range('yaw', 'Yaw', -60, 60, 12, 1, { unit: '°' }),
      group('Look'),
      range('depthFade', 'Depth fade', 0, 1, 0.45),
    ]),
    layout: loopTrackLayout,
  },
  {
    id: 'bento-box',
    name: 'Bento Box',
    cat: 'stack',
    n: 6,
    aspect: 1,
    cardH: 0.8,
    dur: 8,
    frame: '16:9',
    isNew: true,
    desc: 'Asymmetric editorial bento compartments with subtle wave and settle zoom.',
    params: params([
      group('Layout'),
      select('bentoLayout', 'Layout', { 'hero-left': 'Hero Left', 'hero-top': 'Hero Top', split: 'Split', five: 'Five', six: 'Six' }, 'hero-left'),
      range('boxSize', 'Box size', 0.6, 1.4, 1, 0.01, { unit: '×' }),
      group('Motion'),
      range('waves', 'Waves', 0, 1, 0.25),
      range('settleZoom', 'Settle zoom', 0, 0.5, 0.14),
      range('stagger', 'Stagger', 0, 1.5, 0.5),
    ]),
    layout: bentoBoxLayout,
  },
  {
    id: 'mosaic-tiles',
    name: 'Mosaic Tiles',
    cat: 'stack',
    n: 16,
    aspect: 0.8,
    cardH: 0.45,
    dur: 9,
    frame: '16:9',
    isNew: true,
    desc: 'A scattered grid of tiles that assembles in waves and breaks apart again.',
    params: params([
      group('Layout'),
      whole('cols', 'Columns', 2, 6, 4),
      range('gap', 'Gap', 0, 0.5, 0.08),
      range('scatter', 'Scatter', 0, 2.5, 1.2),
      group('Motion'),
      segment('mode', 'Mode', { assemble: 'Assemble', pop: 'Pop' }, 'assemble'),
      select('order', 'Order', { diag: 'Diagonal', row: 'Row', col: 'Column', center: 'Centre', random: 'Random' }, 'diag'),
      range('stagger', 'Stagger', 0, 0.7, 0.35),
    ]),
    layout: mosaicTilesLayout,
  },
  {
    id: 'droste-scale',
    name: 'Droste Scale',
    cat: 'transitions',
    n: 8,
    aspect: 1.25,
    cardH: 1.05,
    dur: 10,
    frame: '5:4',
    isNew: true,
    desc: 'Nested picture-in-picture frames scaling endlessly from an anchor point.',
    params: params([
      group('Layout'),
      select('growFrom', 'Grow from', { center: 'Center', top: 'Top', bottom: 'Bottom', left: 'Left', right: 'Right' }, 'center'),
      range('fullSize', 'Full size', 0.6, 1.6, 1.15),
      group('Motion'),
      segment('style', 'Style', { nest: 'Nest', bloom: 'Bloom', recede: 'Recede' }, 'nest'),
      range('spinIn', 'Spin in', -180, 180, 0, 1, { unit: '°' }),
    ]),
    layout: drosteScaleLayout,
  },
  {
    id: 'shape-wipe',
    name: 'Shape Wipe',
    cat: 'transitions',
    n: 8,
    aspect: 1.25,
    cardH: 1.05,
    dur: 10,
    frame: '5:4',
    isNew: true,
    desc: 'Full-frame sequential geometric wipe transitions across your media.',
    params: params([
      group('Layout'),
      range('frameSize', 'Frame size', 0.7, 1.5, 1.15),
      segment('shape', 'Shape', { edge: 'Edge', pop: 'Pop' }, 'edge'),
      group('Motion'),
      segment('wipeDir', 'Direction', { left: 'Left', right: 'Right', up: 'Up', down: 'Down' }, 'left'),
      range('settleZoom', 'Settle zoom', 0, 0.4, 0.08),
    ]),
    layout: shapeWipeLayout,
  },
  {
    id: 'gravity-pile',
    name: 'Gravity Pile',
    cat: 'kinetic',
    n: 14,
    aspect: 0.8,
    cardH: 0.55,
    dur: 8,
    frame: '5:4',
    isNew: true,
    desc: 'Cards drop under deterministic rigid-body gravity, bounce, and settle in a pile.',
    params: params([
      group('Layout'),
      range('startTilt', 'Start tilt', 0, 60, 28, 1, { unit: '°' }),
      whole('seed', 'Seed', 1, 50, 1),
      group('Motion'),
      range('gravity', 'Gravity', 1, 12, 4.5, 0.1),
      range('bounce', 'Bounce', 0, 0.85, 0.35),
      range('friction', 'Friction', 0, 1, 0.6),
      range('dropEvery', 'Drop stagger', 0.1, 1.5, 0.5, 0.05),
    ]),
    layout: gravityPileLayout,
  },
];
