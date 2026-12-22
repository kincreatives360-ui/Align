import type {
  AnimatorCategory,
  AnimatorEasing,
  CameraPathMode,
  CameraStop,
  LayerAnimator,
  MovementConfig,
  RepeaterConfig,
} from '../state/types';

export interface AnimatorTypeDef {
  id: string;
  label: string;
  category: AnimatorCategory;
}

export const ANIMATOR_CATALOG: AnimatorTypeDef[] = [
  // Transform
  { id: 'move', label: 'Move', category: 'transform' },
  { id: 'scale', label: 'Scale', category: 'transform' },
  { id: 'rotate', label: 'Rotate', category: 'transform' },
  { id: 'skew', label: 'Skew', category: 'transform' },
  { id: 'flip-x', label: 'Flip X', category: 'transform' },
  { id: 'flip-y', label: 'Flip Y', category: 'transform' },
  { id: 'proportions', label: 'Proportions', category: 'transform' },
  { id: 'smear', label: 'Smear', category: 'transform' },
  { id: 'z-lift', label: 'Z-Lift', category: 'transform' },
  // Appearance
  { id: 'fade', label: 'Fade', category: 'appearance' },
  { id: 'blur', label: 'Blur', category: 'appearance' },
  { id: 'glow', label: 'Glow', category: 'appearance' },
  { id: 'color', label: 'Color', category: 'appearance' },
  { id: 'hue', label: 'Hue Shift', category: 'appearance' },
  { id: 'echo', label: 'Echo', category: 'appearance' },
  { id: 'shine', label: 'Shine', category: 'appearance' },
  // Reveal
  { id: 'typewriter', label: 'Typewriter', category: 'reveal' },
  { id: 'scramble', label: 'Scramble / Decode', category: 'reveal' },
  { id: 'mask', label: 'Masked Reveal', category: 'reveal' },
  { id: 'bar', label: 'Bar Reveal', category: 'reveal' },
  { id: 'roll', label: 'Roll', category: 'reveal' },
  { id: 'pixel-assemble', label: 'Pixel Assemble', category: 'reveal' },
  // Type
  { id: 'axis', label: 'Variable Axis', category: 'type' },
  { id: 'tracking', label: 'Tracking Wave', category: 'type' },
  { id: 'leading', label: 'Leading', category: 'type' },
  { id: 'anagram', label: 'Anagram', category: 'type' },
  // Noise
  { id: 'wiggle', label: 'Wiggle', category: 'noise' },
  { id: 'boil', label: 'Boil', category: 'noise' },
  { id: 'scatter', label: 'Scatter', category: 'noise' },
  { id: 'radial', label: 'Radial Burst', category: 'noise' },
  { id: 'split', label: 'Split', category: 'noise' },
  // Layout & Frame
  { id: 'deform', label: 'Deform', category: 'layout' },
  { id: 'path', label: 'Path Offset', category: 'layout' },
  { id: 'corners', label: 'Frame Corners', category: 'frame' },
  { id: 'pan-zoom', label: 'Pan & Zoom', category: 'frame' },
];

export const EASING_OPTIONS: { value: AnimatorEasing; label: string }[] = [
  { value: 'linear', label: 'Linear' },
  { value: 'ease', label: 'Ease' },
  { value: 'ease-in', label: 'Ease In' },
  { value: 'ease-out', label: 'Ease Out' },
  { value: 'ease-in-out', label: 'Ease In-Out' },
  { value: 'sine-in-out', label: 'Sine In-Out' },
  { value: 'quad-out', label: 'Quad Out' },
  { value: 'cubic-out', label: 'Cubic Out' },
  { value: 'cubic-in-out', label: 'Cubic In-Out' },
  { value: 'quart-out', label: 'Quart Out' },
  { value: 'quint-out', label: 'Quint Out' },
  { value: 'expo-out', label: 'Expo Out' },
  { value: 'circ-out', label: 'Circ Out' },
  { value: 'back-out', label: 'Back Out' },
  { value: 'bounce-out', label: 'Bounce Out' },
  { value: 'elastic-out', label: 'Elastic Out' },
  { value: 'spring-soft', label: 'Spring Soft' },
  { value: 'spring-bouncy', label: 'Spring Bouncy' },
  { value: 'spring-wobbly', label: 'Spring Wobbly' },
];

function hash01(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export function evalAnimatorEasing(rawT: number, easing: AnimatorEasing): number {
  const t = clamp01(rawT);
  switch (easing) {
    case 'linear':
      return t;
    case 'ease-in':
      return t * t;
    case 'ease-out':
    case 'quad-out':
      return 1 - (1 - t) * (1 - t);
    case 'ease':
    case 'ease-in-out':
      return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    case 'sine-in-out':
      return -(Math.cos(Math.PI * t) - 1) / 2;
    case 'cubic-out':
      return 1 - Math.pow(1 - t, 3);
    case 'cubic-in-out':
      return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    case 'quart-out':
      return 1 - Math.pow(1 - t, 4);
    case 'quint-out':
      return 1 - Math.pow(1 - t, 5);
    case 'expo-out':
      return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
    case 'circ-out':
      return Math.sqrt(1 - Math.pow(t - 1, 2));
    case 'back-out': {
      const c1 = 1.70158;
      const c3 = c1 + 1;
      return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    }
    case 'bounce-out': {
      const n1 = 7.5625;
      const d1 = 2.75;
      if (t < 1 / d1) return n1 * t * t;
      if (t < 2 / d1) {
        const u = t - 1.5 / d1;
        return n1 * u * u + 0.75;
      }
      if (t < 2.5 / d1) {
        const u = t - 2.25 / d1;
        return n1 * u * u + 0.9375;
      }
      const u = t - 2.625 / d1;
      return n1 * u * u + 0.984375;
    }
    case 'elastic-out': {
      if (t === 0 || t === 1) return t;
      const c4 = (2 * Math.PI) / 3;
      return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1;
    }
    case 'spring-soft':
      return 1 - Math.exp(-5 * t) * Math.cos(t * 7);
    case 'spring-bouncy':
      return 1 - Math.exp(-4 * t) * Math.cos(t * 12);
    case 'spring-wobbly':
      return 1 - Math.exp(-3 * t) * Math.cos(t * 16);
    default:
      return t;
  }
}

export interface UnitAnimResult {
  dx: number;
  dy: number;
  sx: number;
  sy: number;
  rot: number;
  skewX: number;
  opacity: number;
  blur: number;
  hueShift: number;
  glow: number;
  trackingOffset: number;
  axisDelta: number;
  revealFrac: number;
  scrambleAmt: number;
}

/**
 * Evaluate the active stack of modular animators for a single unit (letter, word, line, or whole layer).
 */
export function evalUnitAnimators(
  animators: LayerAnimator[],
  unitIdx: number,
  totalUnits: number,
  localTime: number,
  duration: number,
  audioLevel = 0,
): UnitAnimResult {
  const res: UnitAnimResult = {
    dx: 0,
    dy: 0,
    sx: 1,
    sy: 1,
    rot: 0,
    skewX: 0,
    opacity: 1,
    blur: 0,
    hueShift: 0,
    glow: 0,
    trackingOffset: 0,
    axisDelta: 0,
    revealFrac: 1,
    scrambleAmt: 0,
  };

  if (!animators.length) return res;
  const safeTotal = Math.max(1, totalUnits);
  const unitPos = safeTotal > 1 ? unitIdx / (safeTotal - 1) : 0;

  for (const a of animators) {
    if (!a.on) continue;

    // Optional stop-motion quantization
    const t = a.stopMotionFps && a.stopMotionFps > 0
      ? Math.floor(localTime * a.stopMotionFps) / a.stopMotionFps
      : localTime;

    const normDur = Math.max(0.1, duration);
    const normT = clamp01(t / normDur);

    // Blend in / blend out envelope
    let env = 1;
    if (a.blendIn > 0 && normT < a.blendIn) env *= normT / a.blendIn;
    if (a.blendOut > 0 && normT > 1 - a.blendOut) env *= (1 - normT) / a.blendOut;

    const period = Math.max(0.15, a.period || 1);
    const phaseTime = t * (a.speed || 1) + (a.phase || 0);
    let raw = 0;

    switch (a.selector) {
      case 'wave': {
        const angle = (phaseTime / period - unitPos * 0.85) * Math.PI * 2;
        raw = Math.sin(angle) * 0.5 + 0.5;
        break;
      }
      case 'pulse': {
        const angle = (phaseTime / period) * Math.PI * 2;
        raw = Math.sin(angle) * 0.5 + 0.5;
        break;
      }
      case 'random': {
        const step = Math.floor(phaseTime / Math.max(0.1, period * 0.35));
        raw = hash01(unitIdx * 19.3 + step * 7.1);
        break;
      }
      case 'wiggle': {
        raw = Math.sin(phaseTime * 5.2 + unitIdx * 2.3) * 0.5 + 0.5;
        break;
      }
      case 'music': {
        const fallbackBeat = Math.pow(Math.max(0, Math.sin((phaseTime * 2) * Math.PI)), 3);
        raw = audioLevel > 0.01 ? clamp01(audioLevel * 1.4) : fallbackBeat;
        break;
      }
      case 'once': {
        const staggerSpan = Math.min(0.65, safeTotal * 0.03);
        const start = unitPos * staggerSpan;
        const win = Math.max(0.15, 1 - staggerSpan);
        raw = clamp01((normT - start) / win);
        break;
      }
      case 'constant':
      default:
        raw = 1;
        break;
    }

    let v = evalAnimatorEasing(raw, a.easing);
    if (a.invert) v = 1 - v;
    const amt = (a.amount ?? 0.4) * env;
    const amtY = (a.amountY ?? 0) * env;

    switch (a.type) {
      case 'move':
        res.dx += amtY * 80 * (v - 0.5);
        res.dy -= amt * 60 * (v - 0.5);
        break;
      case 'scale':
      case 'proportions': {
        const s = Math.max(0.05, 1 + amt * (v - 0.5));
        res.sx *= s;
        res.sy *= a.type === 'proportions' ? Math.max(0.05, 1 - amt * 0.5 * (v - 0.5)) : s;
        break;
      }
      case 'rotate':
        res.rot += amt * 45 * (v - 0.5);
        break;
      case 'skew':
        res.skewX += amt * 0.6 * (v - 0.5);
        break;
      case 'flip-x':
        res.sx *= Math.cos(v * Math.PI * amt);
        break;
      case 'flip-y':
        res.sy *= Math.cos(v * Math.PI * amt);
        break;
      case 'smear':
        res.sx *= 1 + Math.abs(v - 0.5) * amt * 0.9;
        res.blur += Math.abs(v - 0.5) * amt * 6;
        break;
      case 'fade':
        res.opacity *= clamp01(1 - amt * (1 - v));
        break;
      case 'blur':
        res.blur += Math.max(0, amt * 16 * (1 - v));
        break;
      case 'glow':
        res.glow += Math.max(0, amt * 24 * v);
        break;
      case 'hue':
      case 'color':
        res.hueShift += amt * 180 * v;
        break;
      case 'typewriter':
      case 'mask':
      case 'bar':
      case 'roll':
      case 'pixel-assemble':
        res.revealFrac = Math.min(res.revealFrac, clamp01(v));
        if (v < 0.05) res.opacity = 0;
        break;
      case 'scramble':
      case 'anagram':
        res.scrambleAmt = Math.max(res.scrambleAmt, clamp01((1 - v) * amt));
        break;
      case 'axis':
        res.axisDelta += amt * 300 * (v - 0.5);
        break;
      case 'tracking':
        res.trackingOffset += amt * 0.15 * (v - 0.5);
        break;
      case 'wiggle':
      case 'boil':
        res.dx += (hash01(unitIdx * 3.1 + Math.floor(phaseTime * 12)) - 0.5) * 18 * amt;
        res.dy += (hash01(unitIdx * 7.7 + Math.floor(phaseTime * 12) + 9) - 0.5) * 18 * amt;
        break;
      case 'scatter':
        res.dx += (hash01(unitIdx * 11.3) - 0.5) * 160 * amt * (1 - v);
        res.dy += (hash01(unitIdx * 23.9) - 0.5) * 120 * amt * (1 - v);
        res.rot += (hash01(unitIdx * 5.7) - 0.5) * 120 * amt * (1 - v);
        break;
      case 'radial':
        res.dx += Math.cos(unitPos * Math.PI * 2) * 80 * amt * (1 - v);
        res.dy += Math.sin(unitPos * Math.PI * 2) * 80 * amt * (1 - v);
        break;
      default:
        break;
    }
  }

  return res;
}

export interface RepeaterInstance {
  dx: number;
  dy: number;
  scale: number;
  rot: number;
  skew: number;
  opacity: number;
  color?: string;
  timeOffset: number;
}

/** Generate per-copy transforms for the Repeater engine. */
export function evalRepeaterInstances(
  repeater: RepeaterConfig | undefined,
): RepeaterInstance[] {
  if (!repeater || !repeater.on || repeater.copies <= 1) {
    return [{ dx: 0, dy: 0, scale: 1, rot: 0, skew: 0, opacity: 1, timeOffset: 0 }];
  }
  const n = Math.max(1, Math.min(24, Math.round(repeater.copies)));
  const out: RepeaterInstance[] = [];
  const cols = Math.max(1, Math.ceil(Math.sqrt(n)));

  for (let i = 0; i < n; i++) {
    const centeredIdx = repeater.distribution === 'centered' ? i - (n - 1) / 2 : i;
    let dx = centeredIdx * repeater.offsetX;
    let dy = centeredIdx * repeater.offsetY;
    if (repeater.distribution === 'grid') {
      const gx = (i % cols) - (cols - 1) / 2;
      const gy = Math.floor(i / cols) - (Math.ceil(n / cols) - 1) / 2;
      dx = gx * repeater.offsetX;
      dy = gy * repeater.offsetY;
    }
    const mirrorSign = repeater.mirror === 'alternate' && i % 2 === 1 ? -1 : 1;
    const scale = Math.max(0.05, Math.pow(Math.max(0.2, 1 + repeater.scaleStep), i));
    const rot = i * repeater.rotateStep * mirrorSign;
    const skew = i * repeater.skewStep * mirrorSign;
    const opacity = clamp01(1 - i * Math.max(0, repeater.fadeStep));
    const color = repeater.copyColors?.length
      ? repeater.copyColors[i % repeater.copyColors.length]
      : undefined;

    out.push({
      dx,
      dy,
      scale,
      rot,
      skew,
      opacity,
      color,
      timeOffset: -i * repeater.delaySpread,
    });
  }
  return out;
}

/** Evaluate continuous orbital/bounce/s-curve movement path for a layer. */
export function evalMovementPath(
  movement: MovementConfig | undefined,
  localTime: number,
): { dx: number; dy: number; rotDelta: number } {
  if (!movement || movement.path === 'none') {
    return { dx: 0, dy: 0, rotDelta: 0 };
  }
  const a = (localTime * movement.turnsPerSec + movement.phase) * Math.PI * 2;
  const r = movement.radius;
  switch (movement.path) {
    case 'circle': {
      const dx = Math.cos(a) * r;
      const dy = Math.sin(a) * r;
      return {
        dx,
        dy,
        rotDelta: movement.turnAlongPath ? ((a * 180) / Math.PI + 90) : 0,
      };
    }
    case 'bounce':
      return {
        dx: Math.sin(a) * r,
        dy: -Math.abs(Math.cos(a)) * r * 0.75,
        rotDelta: 0,
      };
    case 's-curve':
      return {
        dx: Math.sin(a) * r,
        dy: Math.sin(a * 2) * r * 0.5,
        rotDelta: movement.turnAlongPath ? Math.cos(a) * 18 : 0,
      };
    default:
      return { dx: 0, dy: 0, rotDelta: 0 };
  }
}

/** Interpolate multi-stop camera path across normalized shot time [0..1]. */
export function evalCameraStops(
  stops: CameraStop[] | undefined,
  pathMode: CameraPathMode = 'spline',
  normTime: number,
  fallback: { fov: number; zoom: number; orbit: number; tilt: number },
): { fov: number; zoom: number; orbit: number; tilt: number } {
  if (!stops || stops.length === 0) return fallback;
  const sorted = [...stops].sort((a, b) => a.time - b.time);
  const t = clamp01(normTime);
  if (sorted.length === 1 || t <= sorted[0].time) {
    const s = sorted[0];
    return { fov: s.fov, zoom: s.zoom, orbit: s.orbit, tilt: s.tilt };
  }
  const last = sorted[sorted.length - 1];
  if (t >= last.time) {
    return { fov: last.fov, zoom: last.zoom, orbit: last.orbit, tilt: last.tilt };
  }

  let idx = 0;
  for (let i = 0; i < sorted.length - 1; i++) {
    if (t >= sorted[i].time && t <= sorted[i + 1].time) {
      idx = i;
      break;
    }
  }
  const p1 = sorted[idx];
  const p2 = sorted[idx + 1];
  const span = Math.max(1e-4, p2.time - p1.time);
  const u = clamp01((t - p1.time) / span);
  const mix = pathMode === 'straight' ? u : u * u * (3 - 2 * u);

  let orbit = p1.orbit + (p2.orbit - p1.orbit) * mix;
  let tilt = p1.tilt + (p2.tilt - p1.tilt) * mix;
  let zoom = p1.zoom + (p2.zoom - p1.zoom) * mix;
  let fov = p1.fov + (p2.fov - p1.fov) * mix;

  if (pathMode === 'arc') {
    const arcLift = Math.sin(u * Math.PI) * 8;
    orbit += arcLift;
  } else if (pathMode === 'spline' && sorted.length >= 3) {
    const p0 = sorted[Math.max(0, idx - 1)];
    const p3 = sorted[Math.min(sorted.length - 1, idx + 2)];
    const catmull = (a: number, b: number, c: number, d: number, s: number) => {
      const s2 = s * s;
      const s3 = s2 * s;
      return 0.5 * (
        2 * b +
        (-a + c) * s +
        (2 * a - 5 * b + 4 * c - d) * s2 +
        (-a + 3 * b - 3 * c + d) * s3
      );
    };
    orbit = catmull(p0.orbit, p1.orbit, p2.orbit, p3.orbit, u);
    tilt = catmull(p0.tilt, p1.tilt, p2.tilt, p3.tilt, u);
    zoom = catmull(p0.zoom, p1.zoom, p2.zoom, p3.zoom, u);
    fov = catmull(p0.fov, p1.fov, p2.fov, p3.fov, u);
  }

  const shake = (p1.shake ?? 0) * (1 - u) + (p2.shake ?? 0) * u;
  if (shake > 0) {
    orbit += Math.sin(t * 47) * shake * 2.5;
    tilt += Math.cos(t * 53) * shake * 2.0;
  }

  return { fov, zoom, orbit, tilt };
}
