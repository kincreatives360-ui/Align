import type { AnimatorEasing, ParamValue, ShotLayer } from '../state/types';
import { byTextPresetId } from '../templates/textPresets';
import { evalAnimatorEasing, evalUnitAnimators } from './layerAnimators';

type Swash3DModule = typeof import('./swash3dRenderer');
let swash3dMod: Swash3DModule | null = null;
let swash3dLoading: Promise<void> | null = null;

function getSwash3DModule(): Swash3DModule | null {
  if (swash3dMod) return swash3dMod;
  if (!swash3dLoading) {
    swash3dLoading = import('./swash3dRenderer')
      .then((mod) => {
        swash3dMod = mod;
      })
      .catch(() => {
        swash3dLoading = null;
      });
  }
  return null;
}

const SCRAMBLE_UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const SCRAMBLE_LOWER = 'abcdefghijklmnopqrstuvwxyz0123456789';
const SCRAMBLE_SYMBOLS = '!@#$%^&*+-=<>?/|~§±';
const TAU = Math.PI * 2;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const frac = (v: number) => v - Math.floor(v);
const smoothstep = (e0: number, e1: number, x: number) => {
  const t = clamp01((x - e0) / Math.max(1e-5, e1 - e0));
  return t * t * (3 - 2 * t);
};

function hash01(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function smoothNoise(t: number, freq: number, seed: number): number {
  const x = t * freq + seed * 13.7;
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  const a = hash01(i + seed * 31.3) * 2 - 1;
  const b = hash01(i + 1 + seed * 31.3) * 2 - 1;
  return a + (b - a) * u;
}

function parseHex(hex: string): [number, number, number] {
  const clean = (hex || '#ffffff').replace('#', '');
  const full = clean.length === 3
    ? clean.split('').map(c => c + c).join('')
    : clean.padEnd(6, 'f').slice(0, 6);
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixHex(a: string, b: string, t: number): string {
  const [ar, ag, ab] = parseHex(a);
  const [br, bg, bb] = parseHex(b);
  const u = clamp01(t);
  const r = Math.round(ar + (br - ar) * u);
  const g = Math.round(ag + (bg - ag) * u);
  const bl = Math.round(ab + (bb - ab) * u);
  return `rgb(${r},${g},${bl})`;
}

function getParamNum(params: Record<string, ParamValue> | undefined, key: string, fallback: number): number {
  const v = params?.[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function getParamStr(params: Record<string, ParamValue> | undefined, key: string, fallback: string): string {
  const v = params?.[key];
  return typeof v === 'string' && v.length > 0 ? v : fallback;
}

function getParamBool(params: Record<string, ParamValue> | undefined, key: string, fallback: boolean): boolean {
  const v = params?.[key];
  return typeof v === 'boolean' ? v : fallback;
}

function orderedIndex(idx: number, count: number, order: string): number {
  if (count <= 1) return 0;
  if (order === 'reverse') return count - 1 - idx;
  if (order === 'centered') return Math.abs(idx - (count - 1) / 2) * 2;
  if (order === 'random') {
    const pairs = Array.from({ length: count }, (_, k) => ({ k, r: hash01(k * 17.3 + 4.1) }));
    pairs.sort((a, b) => a.r - b.r);
    return pairs.findIndex(p => p.k === idx);
  }
  return idx;
}

function evalSwashSelector(
  selector: string,
  unitIdx: number,
  totalUnits: number,
  t: number,
  duration: number,
  opts: {
    period?: number;
    speed?: number;
    phase?: number;
    peak?: number;
    freq?: number;
    shape?: string;
    duty?: number;
    steps?: number;
    jitterHz?: number;
    stagger?: number;
    order?: string;
    invert?: boolean;
    easing?: AnimatorEasing;
    audioLevel?: number;
    pattern?: string;
    spread?: number;
    pingPong?: boolean;
    hold?: number;
  },
): number {
  const n = Math.max(1, totalUnits);
  const ord = orderedIndex(unitIdx, n, opts.order ?? 'forward');
  const dur = Math.max(0.2, duration);
  let raw = 0;

  switch (selector) {
    case 'constant':
    case 'all':
      raw = 1;
      break;
    case 'ramp':
      raw = n <= 1 ? 1 : ord / (n - 1);
      break;
    case 'wave': {
      const period = Math.max(0.5, opts.period ?? 6);
      const speed = opts.speed ?? 0.5;
      const phase = opts.phase ?? 0;
      raw = 0.5 + 0.5 * Math.sin(TAU * (ord / period - speed * t + phase));
      const peak = opts.peak ?? 0;
      if (peak > 0) raw = Math.pow(raw, 1 + peak * 7);
      break;
    }
    case 'pulse': {
      const freq = opts.freq ?? opts.speed ?? 1;
      const phase = opts.phase ?? 0;
      const ph = freq * t + phase;
      if (opts.shape === 'square') {
        raw = frac(ph) < (opts.duty ?? 0.5) ? 1 : 0;
      } else {
        raw = 0.5 + 0.5 * Math.sin(TAU * ph);
      }
      if ((opts.steps ?? 0) >= 2) {
        const st = Math.round(opts.steps!);
        raw = Math.round(raw * (st - 1)) / (st - 1);
      }
      break;
    }
    case 'random': {
      const hz = Math.max(0.5, opts.jitterHz ?? opts.speed ?? 5);
      const step = Math.floor(t * hz);
      raw = hash01(ord * 19.31 + step * 7.97);
      break;
    }
    case 'wiggle': {
      const freq = opts.freq ?? opts.speed ?? 0.8;
      raw = 0.5 + 0.5 * smoothNoise(t, freq, ord + 1.5);
      break;
    }
    case 'music':
    case 'audio': {
      const beatFreq = 2.0;
      const phase = t * beatFreq;
      const beatIdx = Math.floor(phase);
      const beatT = frac(phase);
      const env = beatT < 0.12 ? beatT / 0.12 : Math.exp(-5 * (beatT - 0.12));
      const level = (opts.audioLevel ?? 0) > 0.01 ? clamp01(opts.audioLevel! * 1.4) : env;
      if (opts.pattern === 'step') {
        raw = (beatIdx % n) === ord ? level : 0;
      } else if (opts.pattern === 'random') {
        raw = hash01(beatIdx * 13.7 + ord * 5.3) > 0.45 ? level : 0;
      } else if (opts.pattern === 'wave') {
        const delayed = Math.max(0, t - (opts.spread ?? 0.15) * (ord / Math.max(1, n - 1)));
        const bt = frac(delayed * beatFreq);
        raw = bt < 0.12 ? bt / 0.12 : Math.exp(-5 * (bt - 0.12));
      } else {
        raw = level;
      }
      break;
    }
    case 'once':
    case 'progress':
    default: {
      const stagger = opts.stagger ?? 0.08;
      const totalStagger = (n - 1) * stagger;
      const winDur = Math.max(0.25, dur * 0.65);
      const scale = totalStagger + winDur > dur ? dur / (totalStagger + winDur) : 1;
      const start = ord * stagger * scale;
      const unitLen = Math.max(0.12, winDur * scale);
      raw = clamp01((t - start) / unitLen);
      if (opts.pingPong) {
        const holdFrac = clamp01(opts.hold ?? 0) * 0.9;
        const edge = Math.max(0.05, (1 - holdFrac) / 2);
        raw = raw < edge ? raw / edge : raw > 1 - edge ? (1 - raw) / edge : 1;
      }
      break;
    }
  }

  const eased = evalAnimatorEasing(raw, opts.easing ?? 'linear');
  return opts.invert ? 1 - eased : eased;
}

// Reusable offscreen raster canvas for Pixel Assemble & Transitions
let fxCanvas: HTMLCanvasElement | null = null;
let fxCtx: CanvasRenderingContext2D | null = null;

function getFxCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] | null {
  if (typeof document === 'undefined') return null;
  if (!fxCanvas) {
    fxCanvas = document.createElement('canvas');
    fxCtx = fxCanvas.getContext('2d', { willReadFrequently: true });
  }
  if (!fxCtx) return null;
  if (fxCanvas.width !== w || fxCanvas.height !== h) {
    fxCanvas.width = w;
    fxCanvas.height = h;
  }
  fxCtx.clearRect(0, 0, w, h);
  return [fxCanvas, fxCtx];
}

function rasterizeText(
  text: string,
  font: string,
  color: string,
  w: number,
  h: number,
): [HTMLCanvasElement, CanvasRenderingContext2D] | null {
  const pair = getFxCanvas(w, h);
  if (!pair) return null;
  const [, rctx] = pair;
  rctx.save();
  rctx.font = font;
  rctx.fillStyle = color;
  rctx.textAlign = 'center';
  rctx.textBaseline = 'middle';
  const lines = text.split('\n');
  const lineH = parseFloat(font.match(/(\d+(?:\.\d+)?)px/)?.[1] ?? '32') * 1.1;
  lines.forEach((ln, idx) => {
    rctx.fillText(ln, w / 2, h / 2 + (idx - (lines.length - 1) / 2) * lineH);
  });
  rctx.restore();
  return pair;
}

function applyAlphaThreshold(
  rctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  threshold: number,
  slope: number,
): void {
  try {
    const img = rctx.getImageData(0, 0, w, h);
    const d = img.data;
    for (let i = 3; i < d.length; i += 4) {
      const a = d[i] / 255;
      if (a <= 0.004) {
        d[i] = 0;
        continue;
      }
      const next = clamp01(slope * (a - threshold));
      d[i] = Math.round(next * 255);
    }
    rctx.putImageData(img, 0, 0);
  } catch {
    // ignore in non-imageData environments
  }
}

function deterministicShuffle(text: string): string {
  const chars = [...text];
  const movable: number[] = [];
  for (let i = 0; i < chars.length; i++) {
    if (chars[i].trim()) movable.push(i);
  }
  if (movable.length <= 1) return text;
  const shuffled = [...movable];
  // Deterministic Fisher-Yates seeded with Swash salt
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(hash01((i + 1) * 31.7 + text.length * 13.3) * (i + 1));
    const tmp = shuffled[i];
    shuffled[i] = shuffled[j];
    shuffled[j] = tmp;
  }
  // Ensure at least some movement
  if (shuffled.every((v, idx) => v === movable[idx]) && shuffled.length > 1) {
    const first = shuffled.shift()!;
    shuffled.push(first);
  }
  const out = [...chars];
  for (let i = 0; i < movable.length; i++) {
    out[movable[i]] = chars[shuffled[i]];
  }
  return out.join('');
}

function renderChangeFont(
  ctx: CanvasRenderingContext2D,
  text: string,
  fontSize: number,
  baseFont: string,
  weight: number,
  letterSpacing: number,
  color: string,
  t: number,
  duration: number,
  audioLevel: number,
  params: Record<string, ParamValue> | undefined,
): void {
  const selector = getParamStr(params, 'selector', 'once');
  const splitMode = getParamStr(params, 'by', 'words');
  const easing = getParamStr(params, 'easing', 'expo-out') as AnimatorEasing;
  const stagger = getParamNum(params, 'stagger', 0.17);
  const order = getParamStr(params, 'unitOrder', 'forward');
  const invert = getParamBool(params, 'invert', false);
  const effDur = Math.max(0.2, getParamNum(params, 'duration', Math.min(3, duration)));
  const toFont = getParamStr(params, 'toFont', 'Fraunces, Georgia, serif');
  const kind = getParamStr(params, 'kind', 'shape');
  const from = getParamNum(params, 'from', 0);
  const to = getParamNum(params, 'to', 1);
  const gooey = getParamBool(params, 'gooey', true);
  const softness = getParamNum(params, 'softness', 0.05);
  const plumpness = getParamNum(params, 'plumpness', kind === 'dissolve' ? 0.4 : 0.25);
  const flow = getParamNum(params, 'flow', 1.4);
  const overlap = getParamNum(params, 'overlap', 0.35);

  const units = splitMode === 'whole'
    ? [text]
    : splitMode === 'lines'
      ? text.split('\n')
      : splitMode === 'words'
        ? text.split(/\s+/)
        : [...text];
  const n = Math.max(1, units.length);
  const fontA = `${Math.round(weight)} ${fontSize.toFixed(1)}px ${baseFont}`;
  const fontB = `${Math.round(weight)} ${fontSize.toFixed(1)}px ${toFont}`;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;

  const widths: number[] = [];
  const uVals: number[] = [];
  let totalW = 0;
  for (let i = 0; i < n; i++) {
    const sw = evalSwashSelector(selector, i, n, t, effDur, {
      period: getParamNum(params, 'period', 6),
      speed: getParamNum(params, 'speed', 0.5),
      phase: getParamNum(params, 'phase', 0),
      stagger,
      order,
      invert,
      easing,
      audioLevel,
    });
    const u = clamp01(from + (to - from) * sw);
    uVals.push(u);

    ctx.font = fontA;
    const wA = ctx.measureText(units[i]).width;
    ctx.font = fontB;
    const wB = ctx.measureText(units[i]).width;
    const wMix = kind === 'instant' ? (u >= 0.5 ? wB : wA) : wA + (wB - wA) * smoothstep(0, 1, u);
    const padSpace = splitMode === 'words' && i < n - 1 ? fontSize * 0.28 : 0;
    const unitW = wMix + padSpace;
    widths.push(unitW);
    totalW += unitW + (i < n - 1 ? letterSpacing * fontSize : 0);
  }

  let cursorX = -totalW / 2;
  for (let i = 0; i < n; i++) {
    const unit = units[i];
    const u = uVals[i];
    const unitW = widths[i];
    const cx = cursorX + unitW / 2;

    if (kind === 'instant' || u <= 0.015 || u >= 0.985) {
      ctx.font = u >= 0.5 ? fontB : fontA;
      ctx.fillStyle = color;
      ctx.fillText(unit, cx, 0);
    } else if (kind === 'dissolve') {
      const wA = 1 - smoothstep(overlap, 1, u);
      const wB = smoothstep(0, 1 - overlap, u);
      const bA = Math.min(12.5, Math.max(0, (softness / Math.max(0.05, 1 - u) - softness) * fontSize * 1.4));
      const bB = Math.min(12.5, Math.max(0, (softness / Math.max(0.05, u) - softness) * fontSize * 1.4));
      const bw = Math.min(512, Math.max(48, Math.ceil(unitW + fontSize * 1.4)));
      const bh = Math.min(256, Math.max(48, Math.ceil(fontSize * 2.2)));
      const pair = getFxCanvas(bw, bh);
      if (pair) {
        const [buf, bctx] = pair;
        bctx.textAlign = 'center';
        bctx.textBaseline = 'middle';
        bctx.fillStyle = color;
        if (wA > 0.01) {
          bctx.save();
          bctx.globalAlpha = wA;
          if (bA > 0.2) bctx.filter = `blur(${bA.toFixed(1)}px)`;
          bctx.font = fontA;
          bctx.fillText(unit, bw / 2, bh / 2);
          bctx.restore();
        }
        if (wB > 0.01) {
          bctx.save();
          bctx.globalAlpha = wB;
          if (bB > 0.2) bctx.filter = `blur(${bB.toFixed(1)}px)`;
          bctx.font = fontB;
          bctx.fillText(unit, bw / 2, bh / 2);
          bctx.restore();
        }
        applyAlphaThreshold(bctx, bw, bh, plumpness, 50);
        ctx.drawImage(buf, cx - bw / 2, -bh / 2);
      }
    } else {
      // Kind === 'shape' (Swash morph with optional gooey contour weld)
      const tM = smoothstep(0, 1, u);
      const midPeak = Math.sin(Math.PI * tM);
      const flowScaleX = 1 + (flow - 1) * 0.14 * midPeak;
      const bw = Math.min(512, Math.max(48, Math.ceil(unitW + fontSize * 1.2)));
      const bh = Math.min(256, Math.max(48, Math.ceil(fontSize * 2.1)));
      const pair = gooey ? getFxCanvas(bw, bh) : null;
      if (pair) {
        const [buf, bctx] = pair;
        const sigma = Math.min(9, softness * fontSize * 3.4 * midPeak);
        bctx.textAlign = 'center';
        bctx.textBaseline = 'middle';
        bctx.fillStyle = color;
        bctx.save();
        bctx.translate(bw / 2, bh / 2);
        bctx.scale(flowScaleX, 1);
        if (sigma > 0.25) bctx.filter = `blur(${sigma.toFixed(1)}px)`;
        bctx.globalAlpha = 1 - tM;
        bctx.font = fontA;
        bctx.fillText(unit, 0, 0);
        bctx.globalAlpha = tM;
        bctx.font = fontB;
        bctx.fillText(unit, 0, 0);
        bctx.restore();
        applyAlphaThreshold(bctx, bw, bh, plumpness, 25);
        ctx.drawImage(buf, cx - bw / 2, -bh / 2);
      } else {
        ctx.save();
        ctx.translate(cx, 0);
        ctx.scale(flowScaleX, 1);
        ctx.globalAlpha *= 1 - tM;
        ctx.font = fontA;
        ctx.fillText(unit, 0, 0);
        ctx.globalAlpha = tM;
        ctx.font = fontB;
        ctx.fillText(unit, 0, 0);
        ctx.restore();
      }
    }

    cursorX += unitW + letterSpacing * fontSize;
  }

  ctx.restore();
}

function renderAnagram(
  ctx: CanvasRenderingContext2D,
  text: string,
  fontSize: number,
  fontStr: string,
  letterSpacing: number,
  color: string,
  t: number,
  duration: number,
  audioLevel: number,
  params: Record<string, ParamValue> | undefined,
): void {
  const selector = getParamStr(params, 'selector', 'once');
  const easing = getParamStr(params, 'easing', 'ease-in-out') as AnimatorEasing;
  const stagger = getParamNum(params, 'stagger', 0.04);
  const order = getParamStr(params, 'unitOrder', 'forward');
  const invert = getParamBool(params, 'invert', false);
  const effDur = Math.max(0.2, getParamNum(params, 'duration', Math.min(1.2, duration)));
  const rawToText = getParamStr(params, 'toText', '');
  const targetStr = rawToText.trim().length > 0 ? rawToText : deterministicShuffle(text);
  const pathMode = getParamStr(params, 'anagramPath', 'arc');
  const arcHeight = getParamNum(params, 'arcHeight', 1);
  const tilt = getParamNum(params, 'tilt', 14);
  const fade = clamp01(getParamNum(params, 'fade', 0.6));
  const blurAmt = Math.max(0, getParamNum(params, 'blur', 0));
  const from = getParamNum(params, 'from', 0);
  const to = getParamNum(params, 'to', 1);

  ctx.save();
  ctx.font = fontStr;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;

  const layoutChars = (str: string) => {
    const chars = [...str];
    const ws = chars.map(c => ctx.measureText(c).width);
    const total = ws.reduce((s, v) => s + v, 0) + Math.max(0, chars.length - 1) * letterSpacing * fontSize;
    let x = -total / 2;
    return chars.map((ch, idx) => {
      const cx = x + ws[idx] / 2;
      x += ws[idx] + letterSpacing * fontSize;
      return { ch, x: cx, idx };
    });
  };

  const src = layoutChars(text);
  const dst = layoutChars(targetStr);
  const usedSrc = new Set<number>();

  interface MatchedPair {
    srcCh: string;
    dstCh: string;
    srcX: number;
    dstX: number;
    ordIdx: number;
  }
  const pairs: MatchedPair[] = [];
  const born: Array<{ ch: string; x: number; ordIdx: number }> = [];

  // Swash greedy nearest-X case-insensitive pairing (w_ / zye)
  for (let j = 0; j < dst.length; j++) {
    const d = dst[j];
    if (!d.ch.trim()) continue;
    let bestI = -1;
    let bestDist = Infinity;
    for (let i = 0; i < src.length; i++) {
      if (usedSrc.has(i) || !src[i].ch.trim()) continue;
      if (src[i].ch.toLowerCase() !== d.ch.toLowerCase()) continue;
      const dist = Math.abs(d.x - src[i].x);
      if (dist < bestDist) {
        bestDist = dist;
        bestI = i;
      }
    }
    if (bestI >= 0) {
      usedSrc.add(bestI);
      pairs.push({ srcCh: src[bestI].ch, dstCh: d.ch, srcX: src[bestI].x, dstX: d.x, ordIdx: bestI });
    } else {
      born.push({ ch: d.ch, x: d.x, ordIdx: j });
    }
  }

  const dead: Array<{ ch: string; x: number; ordIdx: number }> = [];
  for (let i = 0; i < src.length; i++) {
    if (!usedSrc.has(i) && src[i].ch.trim()) {
      dead.push({ ch: src[i].ch, x: src[i].x, ordIdx: i });
    }
  }

  const totalUnits = Math.max(1, src.length, dst.length);
  const selBase = {
    period: getParamNum(params, 'period', 6),
    speed: getParamNum(params, 'speed', 0.5),
    phase: getParamNum(params, 'phase', 0),
    stagger,
    order,
    invert,
    audioLevel,
  };

  // 1. Matched letters flying along straight / arc / arc+tilt trajectories
  for (const p of pairs) {
    const sw = evalSwashSelector(selector, p.ordIdx, totalUnits, t, effDur, { ...selBase, easing });
    const u = clamp01(from + (to - from) * sw);
    const dx = p.dstX - p.srcX;
    const x = p.srcX + dx * u;
    let y = 0;
    let rot = 0;
    if (pathMode === 'arc' || pathMode === 'arc-tilt') {
      const arcAmp = Math.min(arcHeight * fontSize, (14 / 46) * fontSize + 0.32 * Math.abs(dx));
      y += (dx > 0 ? 1 : -1) * arcAmp * Math.sin(Math.PI * u);
    }
    if (pathMode === 'arc-tilt' && Math.abs(dx) > (4 / 46) * fontSize) {
      rot = (dx > 0 ? -1 : 1) * tilt * Math.sin(Math.PI * u);
    }
    ctx.save();
    ctx.translate(x, y);
    if (rot !== 0) ctx.rotate((rot * Math.PI) / 180);
    ctx.fillText(u < 0.5 ? p.srcCh : p.dstCh, 0, 0);
    ctx.restore();
  }

  // 2. Unmatched source letters fading out (stationary with subtle vertical drift)
  const rFade = Math.min(1, 0.025 + fade);
  for (const d of dead) {
    const swLin = evalSwashSelector(selector, d.ordIdx, totalUnits, t, effDur, { ...selBase, easing: 'linear' });
    const uLin = clamp01(from + (to - from) * swLin);
    const alpha = 1 - clamp01(uLin / rFade);
    if (alpha <= 0.01) continue;
    const dy = (8 / 46) * uLin * fontSize;
    ctx.save();
    ctx.translate(d.x, dy);
    ctx.globalAlpha *= alpha;
    if (blurAmt > 0 && alpha < 0.99) {
      ctx.filter = `blur(${(blurAmt * (10 / 46) * fontSize * (1 - alpha) * 2).toFixed(1)}px)`;
    }
    ctx.fillText(d.ch, 0, 0);
    ctx.restore();
  }

  // 3. Unmatched target letters fading in
  const inSpan = Math.min(0.65, rFade + 0.025);
  for (const b of born) {
    const swLin = evalSwashSelector(selector, b.ordIdx, totalUnits, t, effDur, { ...selBase, easing: 'linear' });
    const uLin = clamp01(from + (to - from) * swLin);
    const a = clamp01((uLin - (1 - inSpan)) / inSpan);
    if (a <= 0.01) continue;
    const dy = (8 / 46) * (a - 1) * fontSize;
    ctx.save();
    ctx.translate(b.x, dy);
    ctx.globalAlpha *= a;
    if (blurAmt > 0 && a < 0.99) {
      ctx.filter = `blur(${(blurAmt * (10 / 46) * fontSize * (1 - a) * 2).toFixed(1)}px)`;
    }
    ctx.fillText(b.ch, 0, 0);
    ctx.restore();
  }

  ctx.restore();
}

function renderVariableAxes(
  ctx: CanvasRenderingContext2D,
  presetId: string,
  text: string,
  fontSize: number,
  fontFamily: string,
  baseWeight: number,
  letterSpacing: number,
  align: 'left' | 'center' | 'right',
  color: string,
  t: number,
  duration: number,
  audioLevel: number,
  params: Record<string, ParamValue> | undefined,
): void {
  const defaultSel = presetId === 'axes-pulse' ? 'pulse' : presetId === 'axes-random' ? 'random' : presetId === 'axes-build' ? 'once' : 'wave';
  const defaultSplit = presetId === 'axes-pulse' ? 'whole' : 'letters';
  const selector = getParamStr(params, 'selector', defaultSel);
  const splitMode = getParamStr(params, 'by', defaultSplit);
  const easing = getParamStr(params, 'easing', 'linear') as AnimatorEasing;
  const period = getParamNum(params, 'period', 6);
  const speed = getParamNum(params, 'speed', presetId === 'axes-random' ? 2 : 0.5);
  const freq = getParamNum(params, 'freq', 0.4);
  const phase = getParamNum(params, 'phase', 0);
  const peak = getParamNum(params, 'peak', 0);
  const pulseShape = getParamStr(params, 'pulseShape', 'sine');
  const duty = getParamNum(params, 'duty', 0.5);
  const stepsOn = getParamBool(params, 'stepsOn', false);
  const levels = stepsOn ? getParamNum(params, 'levels', 4) : 0;
  const jitterHz = getParamNum(params, 'jitterHz', 2);
  const stagger = getParamNum(params, 'stagger', 0.08);
  const effDur = Math.max(0.2, getParamNum(params, 'duration', presetId === 'axes-build' ? Math.min(2, duration) : duration));
  const pingPong = getParamBool(params, 'pingPong', false);
  const hold = getParamNum(params, 'hold', 0);
  const order = getParamStr(params, 'unitOrder', 'forward');
  const invert = getParamBool(params, 'invert', false);

  const axisTag = getParamStr(params, 'axisTag', 'wght');
  const fromStatic = getParamBool(params, 'fromStatic', false);
  const fromVal = fromStatic ? baseWeight : getParamNum(params, 'from', 200);
  const toVal = getParamNum(params, 'to', 900);
  const rotFrom = getParamNum(params, 'rotFrom', -5);
  const rotTo = getParamNum(params, 'rotTo', 10);

  const units = splitMode === 'whole'
    ? [text]
    : splitMode === 'lines'
      ? text.split('\n')
      : splitMode === 'words'
        ? text.split(/\s+/)
        : [...text];
  const n = Math.max(1, units.length);

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;

  // Pass 1: Evaluate each unit's quantized variable axis value & measure dynamic advance width for Swash reflow
  const items: Array<{
    ch: string;
    weight: number;
    sx: number;
    skewX: number;
    rot: number;
    advW: number;
  }> = [];

  let totalW = 0;
  for (let i = 0; i < n; i++) {
    const sw = evalSwashSelector(selector, i, n, t, effDur, {
      period,
      speed,
      phase,
      peak,
      freq,
      shape: pulseShape,
      duty,
      steps: levels,
      jitterHz,
      stagger,
      order,
      invert,
      easing,
      audioLevel,
      pingPong,
      hold,
    });

    // Quantize axis interpolation across 128 steps (Swash dve = 128)
    const rawVal = fromVal + (toVal - fromVal) * sw;
    const minB = Math.min(fromVal, toVal);
    const maxB = Math.max(fromVal, toVal);
    const span = Math.max(1, maxB - minB);
    const qVal = minB + Math.round(((rawVal - minB) / span) * 128) * (span / 128);
    const norm01 = clamp01((qVal - 100) / 800);

    let unitWeight = baseWeight;
    let sx = 1;
    let skewX = 0;

    if (axisTag === 'wdth') {
      sx = 0.6 + norm01 * 0.85;
    } else if (axisTag === 'slnt') {
      const deg = -14 * norm01;
      skewX = -Math.tan((deg * Math.PI) / 180);
    } else if (axisTag === 'opsz') {
      unitWeight = Math.max(100, Math.min(900, 300 + norm01 * 500));
      sx = 0.92 + norm01 * 0.16;
    } else {
      // wght
      unitWeight = Math.max(100, Math.min(900, qVal));
    }

    const rot = presetId === 'axes-random' ? rotFrom + (rotTo - rotFrom) * sw : 0;

    ctx.font = `${Math.round(unitWeight)} ${fontSize.toFixed(1)}px ${fontFamily}`;
    const baseW = ctx.measureText(units[i]).width + (splitMode === 'words' && i < n - 1 ? fontSize * 0.28 : 0);
    const advW = baseW * sx;
    items.push({ ch: units[i], weight: unitWeight, sx, skewX, rot, advW });
    totalW += advW + (i < n - 1 ? letterSpacing * fontSize : 0);
  }

  // Pass 2: Draw reflowed line aligned according to text alignment (left / center / right)
  let cursorX = align === 'left' ? 0 : align === 'right' ? -totalW : -totalW / 2;
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const cx = cursorX + it.advW / 2;
    ctx.save();
    ctx.translate(cx, 0);
    if (it.rot !== 0) ctx.rotate((it.rot * Math.PI) / 180);
    if (it.skewX !== 0) ctx.transform(1, 0, it.skewX, 1, 0, 0);
    if (it.sx !== 1) ctx.scale(it.sx, 1);
    ctx.font = `${Math.round(it.weight)} ${fontSize.toFixed(1)}px ${fontFamily}`;
    ctx.fillStyle = color;
    ctx.fillText(it.ch, 0, 0);
    ctx.restore();
    cursorX += it.advW + letterSpacing * fontSize;
  }

  ctx.restore();
}

function renderBoilEffect(
  ctx: CanvasRenderingContext2D,
  text: string,
  fontSize: number,
  fontStr: string,
  color: string,
  w: number,
  h: number,
  t: number,
  params: Record<string, ParamValue> | undefined,
): void {
  const boilAmount = getParamNum(params, 'boilAmount', 0.02);
  const boilSize = Math.max(0.02, getParamNum(params, 'boilSize', 0.12));
  const boilRate = Math.max(1, getParamNum(params, 'boilRate', 10));
  const boilSmooth = clamp01(getParamNum(params, 'boilSmooth', 0.5));

  const rw = Math.min(320, Math.max(120, Math.round(w)));
  const rh = Math.min(220, Math.max(96, Math.round(h)));
  const scaleX = w / rw;
  const rasterFont = fontStr.replace(/(\d+(?:\.\d+)?)px/, (_, n) => `${(parseFloat(n) / scaleX).toFixed(1)}px`);
  const pair = rasterizeText(text, rasterFont, color, rw, rh);
  if (!pair) return;
  const [srcCanvas, rctx] = pair;

  // Swash ktBoil: stepped per-rate seed with 2 rotated directional sine waves per axis
  const step = Math.floor(t * boilRate + 1e-6);
  const rot = hash01(step * 17.3 + 1.1) * TAU;
  const ph = [
    hash01(step * 23.7 + 2.3) * TAU,
    hash01(step * 31.1 + 3.7) * TAU,
    hash01(step * 41.9 + 5.1) * TAU,
    hash01(step * 53.3 + 7.9) * TAU,
  ];
  const ampPx = boilAmount * (fontSize / scaleX) * 1.45;
  const freqBase = Math.PI / Math.max(2, boilSize * (fontSize / scaleX));
  const alphas = [0, 1.9, 0.8, 2.7];
  const fMults = [1, 1.37, 1.13, 0.83];
  const dirs = alphas.map(a => [Math.cos(rot + a), Math.sin(rot + a)] as const);

  try {
    const srcImg = rctx.getImageData(0, 0, rw, rh);
    const dstImg = rctx.createImageData(rw, rh);
    const sd = srcImg.data;
    const dd = dstImg.data;
    for (let y = 0; y < rh; y++) {
      for (let x = 0; x < rw; x++) {
        const w0 = Math.sin((x * dirs[0][0] + y * dirs[0][1]) * freqBase * fMults[0] + ph[0]);
        const w1 = Math.sin((x * dirs[1][0] + y * dirs[1][1]) * freqBase * fMults[1] + ph[1]);
        const w2 = Math.sin((x * dirs[2][0] + y * dirs[2][1]) * freqBase * fMults[2] + ph[2]);
        const w3 = Math.sin((x * dirs[3][0] + y * dirs[3][1]) * freqBase * fMults[3] + ph[3]);
        const nx = 0.5 * (w0 + w1);
        const ny = 0.5 * (w2 + w3);
        const sx = Math.max(0, Math.min(rw - 1, Math.round(x - nx * ampPx)));
        const sy = Math.max(0, Math.min(rh - 1, Math.round(y - ny * ampPx)));
        const si = (sy * rw + sx) * 4;
        const di = (y * rw + x) * 4;
        dd[di] = sd[si];
        dd[di + 1] = sd[si + 1];
        dd[di + 2] = sd[si + 2];
        dd[di + 3] = sd[si + 3];
      }
    }
    rctx.putImageData(dstImg, 0, 0);
  } catch {
    // fallback to undisplaced text
  }

  ctx.save();
  if (boilSmooth > 0.05) {
    ctx.filter = `blur(${(boilSmooth * 0.65).toFixed(2)}px)`;
  }
  ctx.drawImage(srcCanvas, -w / 2, -h / 2, w, h);
  ctx.restore();
}

function renderMotionGroup(
  ctx: CanvasRenderingContext2D,
  presetId: string,
  text: string,
  fontSize: number,
  fontStr: string,
  letterSpacing: number,
  color: string,
  w: number,
  h: number,
  t: number,
  duration: number,
  audioLevel: number,
  params: Record<string, ParamValue> | undefined,
): void {
  if (presetId === 'motion-boil') {
    renderBoilEffect(ctx, text, fontSize, fontStr, color, w, h, t, params);
    return;
  }

  const defaultSel =
    presetId === 'motion-shake' ? 'random'
    : presetId === 'motion-shake-2d' || presetId === 'motion-strobe-steps' ? 'pulse'
    : presetId === 'motion-float' || presetId === 'motion-smear' ? 'constant'
    : 'wave';
  const defaultSplit = presetId === 'motion-float' ? 'words' : 'letters';
  const selector = getParamStr(params, 'selector', defaultSel);
  const splitMode = getParamStr(params, 'by', defaultSplit);
  const variant = getParamStr(params, 'variant', 'bounce');
  const defaultEasing: AnimatorEasing = presetId === 'motion-bounce' && variant === 'jelly-jump' ? 'back-out' : 'linear';
  const easing = getParamStr(params, 'easing', defaultEasing) as AnimatorEasing;
  const period = getParamNum(params, 'period', presetId === 'motion-spacing-wave' ? 4 : presetId === 'motion-orbit' ? 6 : 5);
  const speed = getParamNum(params, 'speed', presetId === 'motion-spacing-wave' ? 0.6 : presetId === 'motion-orbit' ? 0.5 : 1);
  const phase = getParamNum(params, 'phase', 0);
  const peak = getParamNum(params, 'peak', 0);
  const jitterHz = getParamNum(params, 'jitterHz', 10);
  const freq = getParamNum(params, 'freq', presetId === 'motion-strobe-steps' ? 3 : 4);
  const pulseShape = getParamStr(params, 'pulseShape', 'square');
  const duty = getParamNum(params, 'duty', 0.5);
  const stepsOn = getParamBool(params, 'stepsOn', presetId === 'motion-strobe-steps');
  const levels = stepsOn ? getParamNum(params, 'levels', 3) : 0;
  const order = getParamStr(params, 'unitOrder', 'forward');
  const invert = getParamBool(params, 'invert', false);

  const units = splitMode === 'whole'
    ? [text]
    : splitMode === 'lines'
      ? text.split('\n')
      : splitMode === 'words'
        ? text.split(/\s+/)
        : [...text];
  const n = Math.max(1, units.length);

  ctx.save();
  ctx.font = fontStr;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;

  const totalW = ctx.measureText(text).width + Math.max(0, text.length - 1) * letterSpacing * fontSize;
  let cursorX = -totalW / 2;

  for (let i = 0; i < n; i++) {
    const ch = units[i];
    const unitW = ctx.measureText(ch).width + (splitMode === 'words' && i < n - 1 ? fontSize * 0.28 : 0);
    const ux = cursorX + unitW / 2;

    const sw = evalSwashSelector(selector, i, n, t, duration, {
      period, speed, phase, peak, freq, shape: pulseShape, duty, steps: levels, jitterHz, order, invert, easing, audioLevel,
    });

    let dx = 0;
    let dy = 0;
    let rot = 0;
    let sx = 1;
    let sy = 1;
    let m00 = 1;
    let m01 = 0;
    let m10 = 0;
    let m11 = 1;

    if (presetId === 'motion-bounce') {
      const xEm = getParamNum(params, 'xEm', 0);
      const yEm = getParamNum(params, 'yEm', 0.12);
      dx = xEm * fontSize * sw;
      dy = -yEm * fontSize * sw;
      if (variant === 'jelly-jump') {
        const rotDeg = getParamNum(params, 'rotDeg', 6);
        const scaleAdd = getParamNum(params, 'scaleAdd', 0.12);
        rot = rotDeg * sw;
        sx = 1 + scaleAdd * sw;
        sy = 1 + scaleAdd * sw;
      }
    } else if (presetId === 'motion-shake') {
      const xEm = getParamNum(params, 'xEm', 0.03);
      const yEm = getParamNum(params, 'yEm', 0.04);
      const swY = evalSwashSelector(selector, i + 37, n + 37, t, duration, {
        period, speed, phase: phase + 0.17, jitterHz, order, invert, easing, audioLevel,
      });
      dx = (sw * 2 - 1) * xEm * fontSize;
      dy = (swY * 2 - 1) * yEm * fontSize;
    } else if (presetId === 'motion-spacing-wave') {
      const xEm = getParamNum(params, 'xEm', 0.1);
      const yEm = getParamNum(params, 'yEm', 0);
      dx = xEm * fontSize * sw;
      dy = -yEm * fontSize * sw;
    } else if (presetId === 'motion-orbit') {
      const xEm = getParamNum(params, 'xEm', 0.25);
      const yEm = getParamNum(params, 'yEm', 0.25);
      const swY = evalSwashSelector(selector, i, n, t, duration, {
        period, speed, phase: phase + 0.25, peak, order, invert, easing, audioLevel,
      });
      dx = (sw - 0.5) * 2 * xEm * fontSize;
      dy = -(swY - 0.5) * 2 * yEm * fontSize;
    } else if (presetId === 'motion-shake-2d') {
      const amt = getParamNum(params, 'scatterEm', 0.12);
      const seed = Math.round(getParamNum(params, 'seed', 0));
      const ang = hash01(i * 19.31 + seed * 7.97 + 1.7) * TAU;
      dx = Math.cos(ang) * amt * fontSize * sw;
      dy = Math.sin(ang) * amt * fontSize * sw;
    } else if (presetId === 'motion-strobe-steps') {
      const rotFrom = getParamNum(params, 'rotFrom', 0);
      const rotDeg = getParamNum(params, 'rotDeg', 8);
      rot = rotFrom + (rotDeg - rotFrom) * sw;
    } else if (presetId === 'motion-float') {
      const wx = getParamNum(params, 'wiggleX', 0.12);
      const wy = getParamNum(params, 'wiggleY', 0.16);
      const wr = getParamNum(params, 'wiggleRot', 0);
      const hz = getParamNum(params, 'wiggleHz', 0.4);
      dx = wx * fontSize * smoothNoise(t, hz, i * 3 + 1.1) * sw;
      dy = wy * fontSize * smoothNoise(t, hz, i * 3 + 7.3) * sw;
      rot = wr * smoothNoise(t, hz, i * 3 + 13.9) * sw;
    } else if (presetId === 'motion-smear') {
      // Swash 2x2 velocity deformation matrix M(s, theta) = R(theta) diag(1+s, (1+s)^(-cross)) R(-theta)
      const stretch = getParamNum(params, 'stretch', 0.3);
      const squash = getParamNum(params, 'squash', 0.3);
      const cross = getParamNum(params, 'cross', 0.7);
      const spring = getParamNum(params, 'spring', 0.5);
      const maxD = getParamNum(params, 'maxDeform', 0.6);
      const upright = getParamBool(params, 'upright', false);

      // Drive directional velocity wave so Smear demonstrates authentic spring-damped stretch/squash
      const wAng = TAU * (i / 6 - 0.85 * t);
      const vx = Math.cos(wAng) * (1 + spring * 0.4);
      const vy = -Math.sin(wAng * 1.5) * 0.65;
      const spd = Math.hypot(vx, vy);
      const theta = Math.atan2(vy, vx);
      const rawS = vx >= 0
        ? Math.min(spd * stretch, maxD)
        : -Math.min(spd * squash * 0.65, Math.min(maxD, 0.9));
      const r = Math.max(0.2, 1 + rawS);
      const invR = Math.pow(r, -cross);
      const c = Math.cos(theta);
      const s = Math.sin(theta);
      m00 = c * c * r + s * s * invR;
      m11 = s * s * r + c * c * invR;
      const offDiag = upright ? 0 : c * s * (r - invR);
      m01 = offDiag;
      m10 = offDiag;
      dx = Math.sin(wAng) * fontSize * 0.16;
      dy = Math.cos(wAng * 1.5) * fontSize * 0.08;
    }

    ctx.save();
    ctx.translate(ux + dx, dy);
    if (rot !== 0) ctx.rotate((rot * Math.PI) / 180);
    if (m00 !== 1 || m01 !== 0 || m10 !== 0 || m11 !== 1) {
      ctx.transform(m00, m10, m01, m11, 0, 0);
    }
    if (sx !== 1 || sy !== 1) ctx.scale(sx, sy);
    ctx.fillText(ch, 0, 0);
    ctx.restore();

    cursorX += unitW + letterSpacing * fontSize;
  }

  ctx.restore();
}

function renderScaleGroup(
  ctx: CanvasRenderingContext2D,
  presetId: string,
  text: string,
  fontSize: number,
  fontStr: string,
  letterSpacing: number,
  align: 'left' | 'center' | 'right',
  color: string,
  t: number,
  duration: number,
  audioLevel: number,
  params: Record<string, ParamValue> | undefined,
): void {
  const isSpotlight = presetId === 'scale-wave' && getParamStr(params, 'variant', 'wave') === 'spotlight';
  const defaultSel =
    presetId === 'scale-breathe' ? 'pulse'
    : presetId === 'scale-size-stairs' ? 'ramp'
    : presetId === 'scale-breathe-uneven' ? 'wiggle'
    : 'wave';
  const selector = presetId === 'scale-size-stairs' && getParamStr(params, 'selector', 'constant') === 'constant'
    ? 'ramp'
    : getParamStr(params, 'selector', defaultSel);
  const splitMode = getParamStr(params, 'by', presetId === 'scale-breathe' ? 'whole' : 'letters');
  const easing = getParamStr(params, 'easing', presetId === 'scale-stretch-snap' ? 'back-out' : 'linear') as AnimatorEasing;
  const period = isSpotlight ? 10 : getParamNum(params, 'period', presetId === 'scale-stretch-snap' ? 10 : presetId === 'scale-flex' ? 5 : 8);
  const speed = isSpotlight ? 0.35 : getParamNum(params, 'speed', presetId === 'scale-stretch-snap' ? 0.6 : presetId === 'scale-flex' ? 0.3 : presetId === 'scale-breathe-uneven' ? 0.8 : 0.5);
  const freq = getParamNum(params, 'freq', presetId === 'scale-breathe-uneven' ? 0.8 : 0.3);
  const phase = getParamNum(params, 'phase', 0);
  const peak = isSpotlight ? 1 : getParamNum(params, 'peak', presetId === 'scale-wave' ? 0.35 : presetId === 'scale-squeeze-wave' || presetId === 'scale-flex' ? 0.5 : 0);
  const pulseShape = getParamStr(params, 'pulseShape', 'sine');
  const duty = getParamNum(params, 'duty', 0.5);
  const stepsOn = getParamBool(params, 'stepsOn', false);
  const levels = stepsOn ? getParamNum(params, 'levels', 4) : 0;
  const order = getParamStr(params, 'unitOrder', 'forward');
  const invert = getParamBool(params, 'invert', presetId === 'scale-stretch-snap');

  const isXY = presetId === 'scale-squeeze-wave' || presetId === 'scale-stretch-snap' || presetId === 'scale-flex';
  const scaleAdd = isSpotlight ? 0.6 : getParamNum(params, 'scaleAdd', presetId === 'scale-breathe' ? 0.13 : presetId === 'scale-size-stairs' ? 0.7 : presetId === 'scale-breathe-uneven' ? 0.25 : 0.35);
  const scaleXAdd = isXY ? getParamNum(params, 'scaleXAdd', presetId === 'scale-squeeze-wave' ? -0.6 : presetId === 'scale-flex' ? 1.5 : 0) : scaleAdd;
  const scaleYAdd = isXY ? getParamNum(params, 'scaleYAdd', presetId === 'scale-stretch-snap' ? 0.7 : presetId === 'scale-flex' ? 1.5 : 0) : scaleAdd;
  const neighbours = getParamStr(params, 'neighbours', presetId === 'scale-flex' ? 'fit' : 'overlap');
  const scaleAround = getParamStr(params, 'scaleAround', presetId === 'scale-breathe' ? 'object' : 'letters');

  const units = splitMode === 'whole' || scaleAround === 'object'
    ? [text]
    : splitMode === 'lines'
      ? text.split('\n')
      : splitMode === 'words'
        ? text.split(/\s+/)
        : [...text];
  const n = Math.max(1, units.length);

  ctx.save();
  ctx.font = fontStr;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;

  const baseAdvs = units.map((u, idx) => ctx.measureText(u).width + (splitMode === 'words' && idx < n - 1 ? fontSize * 0.28 : 0));
  const sws = units.map((_, i) =>
    evalSwashSelector(selector, i, n, t, duration, {
      period, speed, phase, peak, freq, shape: pulseShape, duty, steps: levels, order, invert, easing, audioLevel,
    }),
  );

  const sxArr = sws.map(w => Math.max(0.08, 1 + scaleXAdd * w));
  const syArr = sws.map(w => Math.max(0.08, 1 + scaleYAdd * w));
  const squeezeArr = new Array<number>(n).fill(1);

  // Exact Swash Zv Fit squeeze redistribution (floor Yv = 0.15)
  if (neighbours === 'fit' && n > 1) {
    let excess = 0;
    let avail = 0;
    for (let k = 0; k < n; k++) {
      excess += baseAdvs[k] * (sxArr[k] - 1);
      avail += baseAdvs[k] * sxArr[k] * (1 - clamp01(sws[k]));
    }
    if (excess > 1e-4) {
      const alpha = avail > 1e-6 ? Math.min(0.85, excess / avail) : 0;
      let residual = excess;
      for (let k = 0; k < n; k++) {
        const resist = 1 - clamp01(sws[k]);
        const drop = alpha * resist;
        squeezeArr[k] = Math.max(0.15, 1 - drop);
        residual -= baseAdvs[k] * sxArr[k] * (1 - squeezeArr[k]);
      }
      // Redistribute any remaining excess across unclamped glyphs
      for (let pass = 0; pass < n && residual > 1e-3; pass++) {
        let unclampedW = 0;
        for (let k = 0; k < n; k++) {
          if (squeezeArr[k] > 0.151) unclampedW += baseAdvs[k] * sxArr[k] * squeezeArr[k];
        }
        if (unclampedW <= 1e-6) break;
        const mul = Math.max(0.15, 1 - residual / unclampedW);
        let absorbed = 0;
        for (let k = 0; k < n; k++) {
          if (squeezeArr[k] > 0.151) {
            const nextS = Math.max(0.15, squeezeArr[k] * mul);
            absorbed += baseAdvs[k] * sxArr[k] * (squeezeArr[k] - nextS);
            squeezeArr[k] = nextS;
          }
        }
        residual -= absorbed;
        if (absorbed <= 1e-4) break;
      }
    }
  }

  // Exact Swash Xv positioning (push/fit reflow vs overlap)
  const useReflow = (neighbours === 'push' || neighbours === 'fit') && n > 1;
  const drawAdvs = baseAdvs.map((adv, k) => useReflow ? adv * sxArr[k] * squeezeArr[k] : adv);
  const totalW = drawAdvs.reduce((s, v) => s + v, 0) + Math.max(0, n - 1) * letterSpacing * fontSize;
  let cursorX = align === 'left' ? 0 : align === 'right' ? -totalW : -totalW / 2;

  // Baseline offset for Stretch snap / Squeeze wave (Y from baseline)
  const anchorBaseline = presetId === 'scale-stretch-snap' || presetId === 'scale-squeeze-wave';

  for (let i = 0; i < n; i++) {
    const adv = drawAdvs[i];
    const cx = cursorX + adv / 2;
    const finalSX = sxArr[i] * squeezeArr[i];
    const finalSY = syArr[i];
    const anchorDy = anchorBaseline ? fontSize * 0.38 * (1 - finalSY) : 0;

    ctx.save();
    ctx.translate(cx, anchorDy);
    ctx.scale(finalSX, finalSY);
    ctx.fillText(units[i], 0, 0);
    ctx.restore();

    cursorX += adv + letterSpacing * fontSize;
  }

  ctx.restore();
}

function renderRotateGroup(
  ctx: CanvasRenderingContext2D,
  presetId: string,
  text: string,
  fontSize: number,
  fontStr: string,
  letterSpacing: number,
  color: string,
  t: number,
  duration: number,
  audioLevel: number,
  params: Record<string, ParamValue> | undefined,
): void {
  const defaultSel = presetId === 'rotate-skew' ? 'constant' : 'wave';
  const selector = getParamStr(params, 'selector', defaultSel);
  const splitMode = getParamStr(params, 'by', 'letters');
  const easing = getParamStr(params, 'easing', 'linear') as AnimatorEasing;
  const period = getParamNum(params, 'period', presetId === 'rotate-flip' ? 4 : 6);
  const speed = getParamNum(params, 'speed', 0.6);
  const phase = getParamNum(params, 'phase', 0);
  const peak = getParamNum(params, 'peak', presetId === 'rotate-flip' ? 0.6 : 0);
  const order = getParamStr(params, 'unitOrder', 'forward');
  const invert = getParamBool(params, 'invert', false);
  const turnAround = getParamStr(params, 'turnAround', 'letters');

  const units = splitMode === 'whole' || (presetId === 'rotate-wave' && turnAround === 'object')
    ? [text]
    : splitMode === 'lines'
      ? text.split('\n')
      : splitMode === 'words'
        ? text.split(/\s+/)
        : [...text];
  const n = Math.max(1, units.length);

  ctx.save();
  ctx.font = fontStr;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;

  const totalW = ctx.measureText(text).width + Math.max(0, text.length - 1) * letterSpacing * fontSize;
  let cursorX = -totalW / 2;

  for (let i = 0; i < n; i++) {
    const ch = units[i];
    const unitW = ctx.measureText(ch).width + (splitMode === 'words' && i < n - 1 ? fontSize * 0.28 : 0);
    const ux = cursorX + unitW / 2;

    const selOpts = { period, speed, phase, peak, order, invert, easing, audioLevel };
    const sw = evalSwashSelector(selector, i, n, t, duration, selOpts);

    ctx.save();
    ctx.translate(ux, 0);

    if (presetId === 'rotate-wave') {
      const rotFrom = getParamNum(params, 'rotFrom', -14);
      const rotDeg = getParamNum(params, 'rotDeg', 14);
      const deg = rotFrom + (rotDeg - rotFrom) * sw;
      ctx.rotate((deg * Math.PI) / 180);
    } else if (presetId === 'rotate-flip') {
      const axis = getParamStr(params, 'axis', 'x');
      const flipDeg = getParamNum(params, 'flipDeg', 180);
      const flip3d = getParamBool(params, 'flip3d', true);
      const depth = clamp01(getParamNum(params, 'depth', 0.55));
      const fullTurn = getParamBool(params, 'fullTurn', false);

      let u = sw;
      if (fullTurn) {
        const dt = Math.max(1e-4, duration * 0.001);
        const swNext = evalSwashSelector(selector, i, n, t + dt, duration, selOpts);
        if (swNext < sw) u = 2 - sw;
      }

      const rad = (flipDeg * u * Math.PI) / 180;
      const cosR = Math.cos(rad);
      const sinR = Math.sin(rad);
      // Swash perspective distance factor: 4 * n * 0.15^depth -> stronger foreshortening/skew at higher depth
      const persp = flip3d ? (0.18 + 0.34 * depth) : 0;
      const safeCos = Math.abs(cosR) < 0.02 ? (cosR >= 0 ? 0.02 : -0.02) : cosR;

      if (axis === 'y') {
        // Double-sided Y-axis 3D flip
        const skewY = sinR * persp;
        ctx.transform(safeCos, skewY, 0, 1 + Math.abs(sinR) * persp * 0.15, 0, 0);
      } else {
        // Double-sided X-axis 3D flip
        const skewX = sinR * persp;
        ctx.transform(1 + Math.abs(sinR) * persp * 0.12, 0, skewX, safeCos, 0, 0);
      }
    } else if (presetId === 'rotate-skew') {
      const skewFrom = getParamNum(params, 'skewFrom', 0);
      const skewDeg = getParamNum(params, 'skewDeg', 10);
      const deg = skewFrom + (skewDeg - skewFrom) * sw;
      // Canvas 2D Y-down: positive italic lean uses -tan(deg)
      ctx.transform(1, 0, -Math.tan((deg * Math.PI) / 180), 1, 0, 0);
    }

    ctx.fillText(ch, 0, 0);
    ctx.restore();

    cursorX += unitW + letterSpacing * fontSize;
  }

  ctx.restore();
}

function renderShineEffect(
  ctx: CanvasRenderingContext2D,
  text: string,
  fontSize: number,
  fontStr: string,
  baseColor: string,
  _w: number,
  _h: number,
  t: number,
  duration: number,
  params: Record<string, ParamValue> | undefined,
): void {
  const mode = getParamStr(params, 'shineMode', 'loop');
  const shineColor = getParamStr(params, 'color', '#ffffff');
  const dim = clamp01(getParamNum(params, 'dim', 1));
  const width = Math.max(0.02, getParamNum(params, 'width', 0.4));
  const softness = clamp01(getParamNum(params, 'softness', 0.8));
  const bands = Math.max(1, Math.min(3, Math.round(Number(getParamStr(params, 'bands', '1')))));
  const angle = getParamNum(params, 'angle', 120);
  const direction = getParamStr(params, 'direction', 'forward');
  const speed = Math.max(0.1, getParamNum(params, 'shineSpeed', 2));
  const delay = Math.max(0, getParamNum(params, 'delay', 0.8));
  const yoyo = getParamBool(params, 'yoyo', false);
  const easing = getParamStr(params, 'easing', 'sine-in-out') as AnimatorEasing;
  const shineGlow = Math.max(0, getParamNum(params, 'shineGlow', 0));
  const glowRadius = Math.max(0, getParamNum(params, 'glowRadius', 24));

  const pad = width * 0.5 + (bands - 1) * width * 1.3 + 0.02;
  let rawS = 0;
  let flipDir = direction === 'reverse';
  if (mode === 'once') {
    rawS = clamp01(t / Math.max(0.2, duration));
  } else {
    const cycle = speed + delay;
    const cycIdx = Math.floor(t / cycle);
    const localT = t % cycle;
    rawS = localT <= speed ? clamp01(localT / speed) : 1;
    if (yoyo && (cycIdx & 1) === 1) flipDir = !flipDir;
  }
  const easedS = evalAnimatorEasing(rawS, easing);
  const prog = flipDir ? 1 - easedS : easedS;
  const center = -pad + prog * (1 + 2 * pad);
  const sign = flipDir ? -1 : 1;

  // Dimmed base color per Swash ktShineApply (luma * 0.71)
  const [br, bg, bb] = parseHex(baseColor);
  const luma = 0.2126 * br + 0.7152 * bg + 0.0722 * bb;
  const dimTgt = Math.round(luma * 0.71);
  const dr = Math.round(br + (dimTgt - br) * dim);
  const dg = Math.round(bg + (dimTgt - bg) * dim);
  const db = Math.round(bb + (dimTgt - bb) * dim);
  const dimmedHex = `rgb(${dr},${dg},${db})`;

  ctx.save();
  ctx.font = fontStr;
  const tw = Math.max(fontSize, ctx.measureText(text).width);
  const th = fontSize * 1.25;
  const bw = Math.min(640, Math.max(80, Math.ceil(tw + fontSize * 1.6)));
  const bh = Math.min(280, Math.max(64, Math.ceil(th + fontSize * 1.2)));
  const pair = getFxCanvas(bw, bh);
  if (!pair) {
    ctx.fillStyle = dimmedHex;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 0, 0);
    ctx.restore();
    return;
  }

  const [buf, bctx] = pair;
  bctx.save();
  bctx.font = fontStr;
  bctx.textAlign = 'center';
  bctx.textBaseline = 'middle';
  bctx.fillStyle = dimmedHex;
  bctx.fillText(text, bw / 2, bh / 2);

  // Composite specular shine gradient strictly onto rendered glyphs (source-atop)
  bctx.globalCompositeOperation = 'source-atop';
  const rad = (angle * Math.PI) / 180;
  const dirX = Math.sin(rad);
  const dirY = Math.cos(rad);
  const span = Math.abs(tw * dirX) + Math.abs(th * dirY);
  const halfSpan = Math.max(20, span * 0.5);
  const gx0 = bw / 2 - dirX * halfSpan;
  const gy0 = bh / 2 - dirY * halfSpan;
  const gx1 = bw / 2 + dirX * halfSpan;
  const gy1 = bh / 2 + dirY * halfSpan;
  const grad = bctx.createLinearGradient(gx0, gy0, gx1, gy1);

  const [sr, sg, sb] = parseHex(shineColor);
  const halfW = width * 0.5;
  const core = halfW * (1 - softness);
  const steps = 28;
  for (let s = 0; s <= steps; s++) {
    const u = s / steps;
    let peakV = 0;
    for (let b = 0; b < bands; b++) {
      const bCenter = center - sign * b * width * 1.3;
      const d = Math.abs(u - bCenter);
      const v = d <= core ? 1 : d >= halfW ? 0 : 1 - smoothstep(core, halfW, d);
      peakV = Math.max(peakV, v * (1 - 0.28 * b));
    }
    grad.addColorStop(u, `rgba(${sr},${sg},${sb},${peakV.toFixed(3)})`);
  }
  bctx.fillStyle = grad;
  bctx.fillRect(0, 0, bw, bh);
  bctx.restore();

  if (shineGlow > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.shadowColor = shineColor;
    ctx.shadowBlur = glowRadius;
    ctx.globalAlpha *= Math.min(1, shineGlow * 0.65);
    ctx.drawImage(buf, -bw / 2, -bh / 2);
    ctx.restore();
  }
  ctx.drawImage(buf, -bw / 2, -bh / 2);
  ctx.restore();
}

function renderColorGroup(
  ctx: CanvasRenderingContext2D,
  presetId: string,
  text: string,
  fontSize: number,
  fontStr: string,
  letterSpacing: number,
  baseColor: string,
  w: number,
  h: number,
  t: number,
  duration: number,
  audioLevel: number,
  params: Record<string, ParamValue> | undefined,
): void {
  if (presetId === 'color-shine') {
    renderShineEffect(ctx, text, fontSize, fontStr, baseColor, w, h, t, duration, params);
    return;
  }

  const isEcho = presetId === 'color-echo-blur' || presetId === 'color-neon-echo';
  const isScan = presetId === 'color-wave' && getParamStr(params, 'variant', 'wave') === 'scan';
  const isShiftLetters = presetId === 'color-shift' && getParamStr(params, 'variant', 'all') === 'letters';

  const defaultSel =
    presetId === 'color-flicker' ? 'random'
    : presetId === 'color-shift' || presetId === 'color-glow-trail' ? 'once'
    : 'wave';
  const selector = getParamStr(params, 'selector', defaultSel);
  const splitMode = isShiftLetters ? 'letters' : getParamStr(params, 'by', presetId === 'color-shift' ? 'whole' : 'letters');
  const easing = getParamStr(
    params,
    'easing',
    presetId === 'color-shift' || isEcho ? 'ease-in-out' : presetId === 'color-glow-trail' ? 'ease-out' : 'linear',
  ) as AnimatorEasing;
  const period = isScan ? 7 : getParamNum(params, 'period', isEcho ? 40 : 8);
  const speed = isScan ? 0.4 : getParamNum(params, 'speed', 0.6);
  const phase = getParamNum(params, 'phase', 0);
  const peak = isScan ? 2 / 7 : getParamNum(params, 'peak', 0);
  const jitterHz = getParamNum(params, 'jitterHz', 5);
  const stagger = getParamNum(params, 'stagger', isShiftLetters ? 0.06 : 0.08);
  const effDur = Math.max(0.2, getParamNum(params, 'duration', presetId === 'color-shift' || presetId === 'color-glow-trail' ? Math.min(1.2, duration) : duration));
  const order = getParamStr(params, 'unitOrder', 'forward');
  const invert = getParamBool(params, 'invert', presetId === 'color-glow-trail');

  const units = splitMode === 'whole'
    ? [text]
    : splitMode === 'lines'
      ? text.split('\n')
      : splitMode === 'words'
        ? text.split(/\s+/)
        : [...text];
  const n = Math.max(1, units.length);

  ctx.save();
  ctx.font = fontStr;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const totalW = ctx.measureText(text).width + Math.max(0, text.length - 1) * letterSpacing * fontSize;

  if (isEcho) {
    const length = Math.max(1, Math.min(12, Math.round(getParamNum(params, 'length', 6))));
    const spacing = Math.max(0.01, getParamNum(params, 'spacing', 0.05));
    const fade = clamp01(getParamNum(params, 'fade', presetId === 'color-neon-echo' ? 0.8 : 0.75));
    const strength = clamp01(getParamNum(params, 'strength', 1));
    const blurPx = Math.max(0, getParamNum(params, 'blurPx', presetId === 'color-neon-echo' ? 1.5 : 2));
    const tintOn = getParamBool(params, 'tintOn', presetId === 'color-neon-echo');
    const tintCol = getParamStr(params, 'tint', '#00e5ff');
    const tintAmt = clamp01(getParamNum(params, 'tintAmount', 1));
    const blend = getParamStr(params, 'blend', presetId === 'color-neon-echo' ? 'add' : 'normal');
    const orderMode = getParamStr(params, 'order', 'under');
    const moveAmt = getParamNum(params, 'amount', 0.3);

    const drawPassAt = (passT: number, depth: number) => {
      const isLive = depth === 0;
      const passAlpha = isLive ? 1 : Math.pow(fade, depth) * strength;
      if (passAlpha <= 0.01) return;
      const col = !isLive && tintOn ? mixHex(baseColor, tintCol, tintAmt * (depth / length)) : baseColor;
      const passBlur = isLive ? 0 : Math.min(28, blurPx * depth);

      ctx.save();
      ctx.globalAlpha *= passAlpha;
      if (!isLive && blend === 'add') ctx.globalCompositeOperation = 'lighter';
      else if (!isLive && blend === 'screen') ctx.globalCompositeOperation = 'screen';
      else if (!isLive && blend === 'multiply') ctx.globalCompositeOperation = 'multiply';
      if (passBlur > 0.2) ctx.filter = `blur(${passBlur.toFixed(1)}px)`;
      ctx.fillStyle = col;

      let cx = -totalW / 2;
      for (let i = 0; i < n; i++) {
        const ch = units[i];
        const uw = ctx.measureText(ch).width + (splitMode === 'words' && i < n - 1 ? fontSize * 0.28 : 0);
        const sw = evalSwashSelector(selector, i, n, passT, duration, {
          period, speed, phase, peak, order, invert, easing, audioLevel,
        });
        const dx = (sw - 0.5) * 2 * moveAmt * fontSize;
        ctx.fillText(ch, cx + uw / 2 + dx, 0);
        cx += uw + letterSpacing * fontSize;
      }
      ctx.restore();
    };

    if (orderMode === 'over') {
      drawPassAt(t, 0);
      for (let d = length; d >= 1; d--) drawPassAt(Math.max(0, t - d * spacing), d);
    } else {
      for (let d = length; d >= 1; d--) drawPassAt(Math.max(0, t - d * spacing), d);
      drawPassAt(t, 0);
    }
    ctx.restore();
    return;
  }

  let cursorX = -totalW / 2;
  for (let i = 0; i < n; i++) {
    const ch = units[i];
    const unitW = ctx.measureText(ch).width + (splitMode === 'words' && i < n - 1 ? fontSize * 0.28 : 0);
    const ux = cursorX + unitW / 2;
    const sw = evalSwashSelector(selector, i, n, t, effDur, {
      period, speed, phase, peak, jitterHz, stagger, order, invert, easing, audioLevel,
    });

    ctx.save();
    ctx.translate(ux, 0);

    if (presetId === 'color-glow-trail') {
      const radius = Math.max(0, getParamNum(params, 'radius', 24));
      const strength = Math.max(0, getParamNum(params, 'strength', 0.9));
      const glowMode = getParamStr(params, 'glowMode', 'light');
      const useTextColor = getParamBool(params, 'useTextColor', true);
      const glowCol = useTextColor ? baseColor : getParamStr(params, 'glowColor', '#ffffff');
      const gAlpha = strength * sw;

      if (gAlpha > 0.01 && radius > 0) {
        const passes = Math.max(1, Math.min(4, Math.ceil(gAlpha)));
        ctx.save();
        if (glowMode === 'light') ctx.globalCompositeOperation = 'lighter';
        ctx.shadowColor = glowCol;
        ctx.shadowBlur = radius;
        ctx.fillStyle = glowCol;
        ctx.globalAlpha *= Math.min(1, gAlpha / passes);
        for (let p = 0; p < passes; p++) ctx.fillText(ch, 0, 0);
        ctx.restore();
      }
      ctx.fillStyle = baseColor;
      ctx.fillText(ch, 0, 0);
    } else {
      const targetColor = isScan
        ? '#ffd84d'
        : getParamStr(params, 'color', presetId === 'color-flicker' ? '#ff3bd4' : presetId === 'color-shift' ? '#3bd4ff' : '#ff3b3b');
      ctx.fillStyle = mixHex(baseColor, targetColor, clamp01(sw));
      ctx.fillText(ch, 0, 0);
    }

    ctx.restore();
    cursorX += unitW + letterSpacing * fontSize;
  }

  ctx.restore();
}

function renderFadeGroup(
  ctx: CanvasRenderingContext2D,
  presetId: string,
  layer: ShotLayer,
  text: string,
  fontSize: number,
  fontStr: string,
  letterSpacing: number,
  baseColor: string,
  t: number,
  duration: number,
  audioLevel: number,
  params: Record<string, ParamValue> | undefined,
): void {
  const isSingle = presetId === 'fade-outline-sweep' && getParamStr(params, 'variant', 'sweep') === 'single';
  const defaultSel =
    presetId === 'fade-flicker' ? 'random'
    : presetId === 'fade-outline-sweep' ? 'wave'
    : 'pulse';
  const selector = getParamStr(params, 'selector', defaultSel);
  const splitMode = getParamStr(params, 'by', presetId === 'fade-flicker' || presetId === 'fade-outline-sweep' ? 'letters' : 'whole');
  const easing = getParamStr(params, 'easing', presetId === 'fade-flicker' ? 'ease-out' : 'linear') as AnimatorEasing;
  const period = isSingle ? 10 : getParamNum(params, 'period', 6);
  const speed = isSingle ? 0.6 : getParamNum(params, 'speed', 0.5);
  const freq = getParamNum(params, 'freq', presetId === 'fade-beat-flash' ? 2 : 0.4);
  const phase = getParamNum(params, 'phase', 0);
  const peak = isSingle ? 1 : getParamNum(params, 'peak', presetId === 'fade-outline-sweep' ? 0.6 : 0);
  const pulseShape = getParamStr(params, 'pulseShape', presetId === 'fade-beat-flash' ? 'square' : 'sine');
  const duty = getParamNum(params, 'duty', presetId === 'fade-beat-flash' ? 0.15 : 0.5);
  const stepsOn = getParamBool(params, 'stepsOn', false);
  const levels = stepsOn ? getParamNum(params, 'levels', 4) : 0;
  const jitterHz = getParamNum(params, 'jitterHz', 8);
  const order = getParamStr(params, 'unitOrder', 'forward');
  const invert = getParamBool(params, 'invert', false);

  const units = splitMode === 'whole'
    ? [text]
    : splitMode === 'lines'
      ? text.split('\n')
      : splitMode === 'words'
        ? text.split(/\s+/)
        : [...text];
  const n = Math.max(1, units.length);

  ctx.save();
  ctx.font = fontStr;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const totalW = ctx.measureText(text).width + Math.max(0, text.length - 1) * letterSpacing * fontSize;
  let cursorX = -totalW / 2;

  for (let i = 0; i < n; i++) {
    const ch = units[i];
    const unitW = ctx.measureText(ch).width + (splitMode === 'words' && i < n - 1 ? fontSize * 0.28 : 0);
    const ux = cursorX + unitW / 2;

    const cNoInvert = evalSwashSelector(selector, i, n, t, duration, {
      period, speed, phase, peak, freq, shape: pulseShape, duty, steps: levels, jitterHz, order, invert: false, easing, audioLevel,
    });
    const w = invert ? 1 - cNoInvert : cNoInvert;

    ctx.save();
    ctx.translate(ux, 0);

    if (presetId === 'fade-outline-sweep') {
      const fillTarget = clamp01(getParamNum(params, 'fillOpacity', 0));
      const fillAlpha = clamp01(1 + (fillTarget - 1) * w);

      // Swash fallback dashed outline (Ek: width 0.01*em, dash len 0.03*em / gap 0.015*em) stays at full opacity
      if (layer.decorations?.outline?.on) {
        ctx.strokeStyle = layer.decorations.outline.color;
        ctx.lineWidth = layer.decorations.outline.width;
        ctx.strokeText(ch, 0, 0);
      } else if (fillAlpha < 0.995) {
        ctx.save();
        ctx.strokeStyle = baseColor;
        ctx.lineWidth = Math.max(1, fontSize * 0.022);
        ctx.setLineDash([Math.max(2, fontSize * 0.055), Math.max(1.5, fontSize * 0.028)]);
        ctx.strokeText(ch, 0, 0);
        ctx.restore();
      }

      if (fillAlpha > 0.005) {
        ctx.save();
        ctx.globalAlpha *= fillAlpha;
        ctx.fillStyle = baseColor;
        ctx.fillText(ch, 0, 0);
        ctx.restore();
      }
    } else {
      const opacityFrom = clamp01(getParamNum(params, 'opacityFrom', presetId === 'fade-flicker' ? 0.15 : presetId === 'fade-pulse' ? 0.3 : 0.2));
      const mode = getParamStr(params, 'opacityMode', 'follow');
      const factor = mode === 'in' ? cNoInvert : mode === 'out' ? 1 - cNoInvert : w;
      const alpha = clamp01(opacityFrom + (1 - opacityFrom) * factor);
      ctx.globalAlpha *= alpha;
      ctx.fillStyle = baseColor;
      ctx.fillText(ch, 0, 0);
    }

    ctx.restore();
    cursorX += unitW + letterSpacing * fontSize;
  }

  ctx.restore();
}

function evalSwashAudioC8e(
  unitIdx: number,
  totalUnits: number,
  t: number,
  audioLevel: number,
  opts: {
    mode: string;
    sensitivity: number;
    every: number;
    pattern: string;
    spread: number;
    attack: number;
    decay: number;
    dynamics: number;
  },
): number {
  const n = Math.max(1, totalUnits);
  const period = 0.5; // Swash 120 BPM placeholder
  const m = opts.pattern === 'wave' && n > 1
    ? Math.max(0, t - opts.spread * (unitIdx / (n - 1)))
    : Math.max(0, t);

  if (opts.mode === 'level') {
    const rawEnv = audioLevel > 0.01
      ? clamp01(audioLevel * 1.2)
      : 0.5 + 0.5 * Math.cos((TAU * m) / period);
    const shaped = Math.pow(clamp01(rawEnv), 0.25 + 0.75 * opts.dynamics);
    return clamp01(shaped * (0.5 + opts.sensitivity));
  }

  // Hits mode (b8e attack/decay envelope with S8e non-repeating random & step filtering)
  const hitPeriod = period * Math.max(1, opts.every);
  const curHit = Math.floor(m / hitPeriod);
  const tail = opts.attack + Math.max(opts.decay - opts.attack, 0.01);
  let best = 0;

  for (let h = Math.max(0, curHit - 3); h <= curHit; h++) {
    const hitTime = h * hitPeriod;
    const dt = m - hitTime;
    if (dt < 0 || dt >= tail) continue;

    if (opts.pattern === 'step' && n > 1 && (h % n) !== unitIdx) continue;
    if (opts.pattern === 'random' && n > 1) {
      let chosen = Math.min(n - 1, Math.floor(hash01(1.37) * n));
      for (let k = 1; k <= h; k++) {
        const stepOff = 1 + Math.min(n - 2, Math.floor(hash01(k * 13.71 + 2.9) * (n - 1)));
        chosen = (chosen + stepOff) % n;
      }
      if (chosen !== unitIdx) continue;
    }

    const env = dt < opts.attack && opts.attack > 1e-4
      ? dt / opts.attack
      : Math.exp(-5 * ((dt - opts.attack) / Math.max(opts.decay - opts.attack, 0.01)));
    const strength = audioLevel > 0.01 ? clamp01(audioLevel * 1.3) : 1;
    const val = env * (1 + (strength - 1) * opts.dynamics);
    if (val > best) best = val;
  }

  return clamp01(best);
}

function renderMusicGroup(
  ctx: CanvasRenderingContext2D,
  presetId: string,
  text: string,
  fontSize: number,
  fontStr: string,
  letterSpacing: number,
  baseColor: string,
  t: number,
  audioLevel: number,
  params: Record<string, ParamValue> | undefined,
): void {
  const defaultSplit = presetId === 'music-step' || presetId === 'music-scatter' || presetId === 'music-wave' ? 'letters' : 'whole';
  const splitMode = getParamStr(params, 'by', defaultSplit);
  const easing = getParamStr(params, 'easing', 'linear') as AnimatorEasing;
  const invert = getParamBool(params, 'invert', false);
  const mode = getParamStr(params, 'musicMode', presetId === 'music-breathe' ? 'level' : 'hits');
  const sensitivity = clamp01(getParamNum(params, 'sensitivity', 0.5));
  const every = Math.max(1, Math.round(Number(getParamStr(params, 'every', '1'))));
  const pattern = getParamStr(
    params,
    'pattern',
    presetId === 'music-step' ? 'step' : presetId === 'music-scatter' ? 'random' : presetId === 'music-wave' ? 'wave' : 'together',
  );
  const spread = Math.max(0, getParamNum(params, 'spread', presetId === 'music-wave' ? 0.15 : 0.12));
  const attack = Math.max(0, getParamNum(params, 'attack', 0.01));
  const decay = Math.max(0.03, getParamNum(params, 'decay', presetId === 'music-flash' ? 0.15 : presetId === 'music-breathe' ? 0.4 : 0.25));
  const dynamics = clamp01(getParamNum(params, 'dynamics', 0.5));

  const units = splitMode === 'whole'
    ? [text]
    : splitMode === 'lines'
      ? text.split('\n')
      : splitMode === 'words'
        ? text.split(/\s+/)
        : [...text];
  const n = Math.max(1, units.length);

  ctx.save();
  ctx.font = fontStr;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = baseColor;

  const totalW = ctx.measureText(text).width + Math.max(0, text.length - 1) * letterSpacing * fontSize;
  let cursorX = -totalW / 2;

  for (let i = 0; i < n; i++) {
    const ch = units[i];
    const unitW = ctx.measureText(ch).width + (splitMode === 'words' && i < n - 1 ? fontSize * 0.28 : 0);
    const ux = cursorX + unitW / 2;

    const raw = evalSwashAudioC8e(i, n, t, audioLevel, {
      mode, sensitivity, every, pattern, spread, attack, decay, dynamics,
    });
    const c = evalAnimatorEasing(raw, easing);
    const w = invert ? 1 - c : c;

    ctx.save();
    ctx.translate(ux, 0);

    if (presetId === 'music-flash') {
      const opacityFrom = clamp01(getParamNum(params, 'opacityFrom', 0.25));
      const opMode = getParamStr(params, 'opacityMode', 'follow');
      const fac = opMode === 'in' ? c : opMode === 'out' ? 1 - c : w;
      ctx.globalAlpha *= clamp01(opacityFrom + (1 - opacityFrom) * fac);
    } else if (presetId === 'music-step') {
      const xEm = getParamNum(params, 'xEm', 0);
      const yEm = getParamNum(params, 'yEm', -0.25);
      const scAdd = getParamNum(params, 'scaleAdd', 0.1);
      ctx.translate(xEm * fontSize * w, yEm * fontSize * w);
      const sc = 1 + scAdd * w;
      ctx.scale(sc, sc);
    } else if (presetId === 'music-scatter') {
      const xEm = getParamNum(params, 'xEm', 0);
      const yEm = getParamNum(params, 'yEm', -0.3);
      const rotDeg = getParamNum(params, 'rotDeg', 8);
      ctx.translate(xEm * fontSize * w, yEm * fontSize * w);
      ctx.rotate((rotDeg * w * Math.PI) / 180);
    } else {
      // music-pump, music-wave, music-breathe
      const scAdd = getParamNum(params, 'scaleAdd', presetId === 'music-wave' ? 0.2 : presetId === 'music-breathe' ? 0.08 : 0.15);
      const sc = Math.max(0.05, 1 + scAdd * w);
      ctx.scale(sc, sc);
    }

    ctx.fillText(ch, 0, 0);
    ctx.restore();
    cursorX += unitW + letterSpacing * fontSize;
  }

  ctx.restore();
}

const SWASH_SYMBOLS = '_-/\\=+*<>[]{}^?#';

function renderEnterGroup(
  ctx: CanvasRenderingContext2D,
  presetId: string,
  layer: ShotLayer,
  text: string,
  fontSize: number,
  fontStr: string,
  letterSpacing: number,
  baseColor: string,
  w: number,
  h: number,
  t: number,
  duration: number,
  audioLevel: number,
  params: Record<string, ParamValue> | undefined,
): void {
  const variant = getParamStr(params, 'variant', '');
  const effDur = Math.max(0.2, getParamNum(params, 'duration', Math.min(1.4, duration)));
  const stagger = getParamNum(params, 'stagger', 0.08);
  const easing = getParamStr(params, 'easing', 'ease-out') as AnimatorEasing;
  const order = getParamStr(params, 'unitOrder', presetId === 'enter-tumble-in' || presetId === 'enter-snap-in' ? 'reverse' : 'forward');

  ctx.save();
  ctx.font = fontStr;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = baseColor;

  const totalW = ctx.measureText(text).width + Math.max(0, text.length - 1) * letterSpacing * fontSize;
  const lineH = fontSize * 1.15;

  // 1. Whole-layer clip / mask presets: Wipe in & Circle reveal
  if (presetId === 'enter-wipe-in' || presetId === 'enter-circle-reveal') {
    const maskShape = getParamStr(params, 'maskShape', presetId === 'enter-circle-reveal' ? 'circle' : 'rect');
    const dir = getParamStr(params, 'direction', 'left');
    const stripes = Math.max(2, Math.round(getParamNum(params, 'stripes', 5)));
    const p = evalAnimatorEasing(clamp01(t / effDur), easing);
    ctx.beginPath();
    if (maskShape === 'circle') {
      const maxR = Math.hypot(totalW * 0.55, lineH * 0.65);
      ctx.arc(0, 0, Math.max(0.5, maxR * p), 0, TAU);
    } else if (maskShape === 'blinds') {
      const span = dir === 'up' || dir === 'down' ? lineH * 1.4 : totalW * 1.1;
      const step = span / stripes;
      for (let s = 0; s < stripes; s++) {
        if (dir === 'up' || dir === 'down') {
          const y0 = -lineH * 0.7 + s * step;
          ctx.rect(-totalW * 0.6, y0, totalW * 1.2, step * p);
        } else {
          const x0 = -totalW * 0.55 + s * step;
          ctx.rect(x0, -lineH * 0.7, step * p, lineH * 1.4);
        }
      }
    } else {
      const hw = totalW * 0.58;
      const hh = lineH * 0.75;
      if (dir === 'right') ctx.rect(hw - hw * 2 * p, -hh, hw * 2 * p, hh * 2);
      else if (dir === 'up') ctx.rect(-hw, hh - hh * 2 * p, hw * 2, hh * 2 * p);
      else if (dir === 'down') ctx.rect(-hw, -hh, hw * 2, hh * 2 * p);
      else ctx.rect(-hw, -hh, hw * 2 * p, hh * 2);
    }
    ctx.clip();
    ctx.fillText(text, 0, 0);
    ctx.restore();
    return;
  }

  // 2. Bar reveal (Swash wipeBar: bar grows from left to full width at widestAt, reveals text behind, then retracts right)
  if (presetId === 'enter-bar-reveal') {
    const widestAt = clamp01(getParamNum(params, 'widestAt', 0.34));
    const padX = getParamNum(params, 'padX', 0.16) * fontSize;
    const padY = getParamNum(params, 'padY', 0.16) * fontSize;
    const p = evalAnimatorEasing(clamp01(t / effDur), easing);
    const left = -totalW / 2 - padX;
    const widthFull = totalW + padX * 2;
    const top = -lineH / 2 - padY;
    const barH = lineH + padY * 2;

    if (p >= widestAt) {
      const revP = clamp01((p - widestAt) / Math.max(0.05, 1 - widestAt));
      ctx.save();
      ctx.beginPath();
      ctx.rect(left, top, widthFull * revP, barH);
      ctx.clip();
      ctx.fillText(text, 0, 0);
      ctx.restore();

      const barL = left + widthFull * revP;
      const barW = Math.max(0, widthFull * (1 - revP));
      if (barW > 0.5) {
        ctx.fillStyle = baseColor;
        ctx.fillRect(barL, top, barW, barH);
      }
    } else {
      const growP = clamp01(p / Math.max(0.05, widestAt));
      ctx.fillStyle = baseColor;
      ctx.fillRect(left, top, widthFull * growP, barH);
    }
    ctx.restore();
    return;
  }

  // 3. Split in & Slice in (Swash split: multi-band alternating/cascade/random clipped slices with angle & lag)
  if (presetId === 'enter-split-in' || presetId === 'enter-slice-in') {
    const bands = Math.max(2, Math.min(8, Math.round(getParamNum(params, 'bands', presetId === 'enter-slice-in' ? 4 : 2))));
    const splitDist = getParamNum(params, 'splitDist', presetId === 'enter-slice-in' ? 1.2 : 1.5) * fontSize;
    const angleRad = (getParamNum(params, 'angle', 0) * Math.PI) / 180;
    const lag = getParamNum(params, 'lag', presetId === 'enter-slice-in' ? 0.5 : 0);
    const pat = getParamStr(params, 'splitPattern', 'alternate');
    const bandH = (lineH * 1.35) / bands;

    for (let b = 0; b < bands; b++) {
      const fracB = bands > 1 ? b / (bands - 1) : 0;
      const delay = Math.abs(lag) * (lag >= 0 ? fracB : 1 - fracB) * 0.45;
      const rawP = clamp01((t / effDur - delay) / Math.max(0.15, 1 - Math.abs(lag) * 0.45));
      const p = evalAnimatorEasing(rawP, easing);
      const amt = 1 - p;
      const sign = pat === 'cascade' ? 1 : pat === 'random' ? (hash01(b * 13.7) > 0.5 ? 1 : -1) : ((b & 1) === 0 ? -1 : 1);

      ctx.save();
      ctx.rotate(angleRad);
      ctx.beginPath();
      ctx.rect(-w / 2, -lineH * 0.675 + b * bandH, w, bandH + 0.5);
      ctx.clip();
      ctx.translate(sign * amt * splitDist, 0);
      ctx.rotate(-angleRad);
      ctx.globalAlpha *= clamp01(p * 1.4);
      ctx.fillStyle = baseColor;
      ctx.fillText(text, 0, 0);
      ctx.restore();
    }
    ctx.restore();
    return;
  }

  // 4. Boil settle (Swash ktBoil decaying into crisp text)
  if (presetId === 'enter-boil-settle') {
    const p = evalAnimatorEasing(clamp01(t / effDur), easing);
    const inv = 1 - p;
    ctx.globalAlpha *= clamp01(p * 1.4);
    if (inv > 0.02) {
      const scaledParams: Record<string, ParamValue> = {
        ...params,
        boilAmount: getParamNum(params, 'boilAmount', 0.05) * inv,
        boilSize: getParamNum(params, 'boilSize', 0.25),
        boilRate: getParamNum(params, 'boilRate', 12),
        boilSmooth: 0.5,
      };
      renderBoilEffect(ctx, text, fontSize, fontStr, baseColor, w, h, t, scaledParams);
    } else {
      ctx.fillText(text, 0, 0);
    }
    ctx.restore();
    return;
  }

  // 5. Per-unit Enter presets
  let splitMode = getParamStr(params, 'by', 'letters');
  if (presetId === 'enter-masked-reveal') splitMode = variant === 'letters' ? 'letters' : 'words';
  else if (presetId === 'enter-fade-in' || presetId === 'enter-tracking-spread') {
    splitMode = variant === 'words' ? 'words' : variant === 'lines' ? 'lines' : variant === 'all' ? 'whole' : variant === 'letters' ? 'letters' : splitMode;
  } else if (presetId === 'enter-zoom-in' || presetId === 'enter-tilt-blur-in' || presetId === 'enter-squash-blur-in') {
    splitMode = 'words';
  } else if (presetId === 'enter-focus-in') {
    splitMode = 'whole';
  }

  const units = splitMode === 'whole'
    ? [text]
    : splitMode === 'lines'
      ? text.split('\n')
      : splitMode === 'words'
        ? text.split(/\s+/)
        : [...text];
  const n = Math.max(1, units.length);
  const unitWidths = units.map((u, idx) => ctx.measureText(u).width + (splitMode === 'words' && idx < n - 1 ? fontSize * 0.28 : 0));
  const layoutW = unitWidths.reduce((s, v) => s + v, 0) + Math.max(0, n - 1) * letterSpacing * fontSize;
  const maxR = Math.max(fontSize, layoutW * 0.5);

  let cursorX = -layoutW / 2;
  let lastVisibleX = cursorX;
  let visibleCount = 0;

  for (let i = 0; i < n; i++) {
    let ch = units[i];
    const uw = unitWidths[i];
    const ux = cursorX + uw / 2;
    const uNorm = n > 1 ? (i / (n - 1)) * 2 - 1 : 0;

    // Progress p in [0, 1] where 0 = start of enter, 1 = settled
    const effEasing: AnimatorEasing =
      presetId === 'enter-slide-in' && (getParamStr(params, 'direction', 'up') === 'left' || getParamStr(params, 'direction', 'up') === 'right')
        ? 'back-out'
        : presetId === 'enter-masked-reveal' && variant === 'letters'
          ? 'back-out'
          : presetId === 'enter-drop-in'
            ? 'bounce-out'
            : easing;

    const p = evalSwashSelector('once', i, n, t, effDur, {
      stagger: presetId === 'enter-focus-in' || variant === 'all' ? 0 : stagger,
      order,
      invert: false,
      easing: effEasing,
      audioLevel,
    });
    const inv = 1 - p;

    let dx = 0;
    let dy = 0;
    let sx = 1;
    let sy = 1;
    let rot = 0;
    let skewX = 0;
    let alpha = 1;
    let blur = 0;
    let glow = 0;
    let glowCol = baseColor;
    let fillCol = baseColor;
    let strokeOnly = false;
    let strokeDash = 0;
    let strokeCap: CanvasLineCap = 'round';
    let echoCount = 0;
    let echoTint = baseColor;
    let echoAdd = false;
    let clipUnitBox = false;
    let clipPad = 0.04 * fontSize;

    if (presetId === 'enter-slide-in') {
      const dir = getParamStr(params, 'direction', 'up');
      if (dir === 'down') dy = -0.55 * fontSize * inv;
      else if (dir === 'left') dx = -0.8 * fontSize * inv;
      else if (dir === 'right') dx = 0.8 * fontSize * inv;
      else dy = 0.55 * fontSize * inv;
      alpha = clamp01(p * 1.4);
    } else if (presetId === 'enter-spin-in') {
      rot = getParamNum(params, 'rotDeg', 15) * inv;
      const scAdd = getParamNum(params, 'scaleAdd', -0.65);
      const sc = Math.max(0.05, 1 + scAdd * inv);
      sx = sc;
      sy = sc;
      alpha = clamp01(p * 1.4);
    } else if (presetId === 'enter-elastic-pop') {
      const sc = Math.max(0.01, p);
      sx = sc;
      sy = sc;
      if (variant === 'baseline') dy = fontSize * 0.38 * (1 - sy);
      alpha = clamp01(p * 2.2);
    } else if (presetId === 'enter-scatter-resolve') {
      const scat = variant === 'wide' ? 1.2 : getParamNum(params, 'scatterEm', 0.42);
      const ang = hash01(i * 19.31 + 3.7) * TAU;
      dx = Math.cos(ang) * scat * fontSize * inv;
      dy = Math.sin(ang) * scat * fontSize * inv;
      alpha = clamp01(p * 1.4);
    } else if (presetId === 'enter-masked-reveal') {
      clipUnitBox = true;
      clipPad = getParamNum(params, 'maskPad', 0.04) * fontSize;
      dy = 1.1 * fontSize * inv;
    } else if (presetId === 'enter-blur-in' || presetId === 'enter-focus-in') {
      const bPx = variant === 'strong' ? 60 : getParamNum(params, 'blurPx', presetId === 'enter-focus-in' ? 59 : 30);
      blur = (bPx / 4) * inv;
      alpha = clamp01(p * 1.3);
    } else if (presetId === 'enter-3d-flip-in') {
      const deg = getParamNum(params, 'flipDeg', 90) * inv;
      const rad = (deg * Math.PI) / 180;
      sy = Math.max(0.04, Math.abs(Math.cos(rad)));
      skewX = Math.sin(rad) * 0.28;
      alpha = clamp01(p * 1.5);
    } else if (presetId === 'enter-typewriter' || presetId === 'enter-typewriter-fill') {
      const shown = p >= 0.5;
      alpha = shown ? 1 : 0;
      if (shown) {
        visibleCount++;
        lastVisibleX = cursorX + uw;
      }
    } else if (presetId === 'enter-typewriter-glow') {
      alpha = p > 0.02 ? 1 : 0;
      const gInv = 1 - evalAnimatorEasing(p, 'ease-in');
      fillCol = mixHex(baseColor, getParamStr(params, 'color', '#6ff0a8'), gInv);
      glow = getParamNum(params, 'radius', 48) * gInv;
      glowCol = getParamStr(params, 'glowColor', '#3dff8f');
    } else if (presetId === 'enter-decode' || presetId === 'enter-decode-appear' || presetId === 'enter-symbols-decode') {
      const poolKind = getParamStr(params, 'charsetPool', presetId === 'enter-symbols-decode' ? 'symbols' : 'case');
      const revealMode = getParamStr(params, 'revealMode', presetId === 'enter-decode-appear' ? 'appear' : 'decode');
      const rate = Math.max(1, getParamNum(params, 'changeRate', 20));
      const settleOrd = getParamStr(params, 'settleOrder', 'sequential');
      const settleP = settleOrd === 'random'
        ? evalSwashSelector('once', i, n, t, effDur, { stagger, order: 'random', easing: 'linear' })
        : p;
      if (revealMode === 'appear' && settleP < 0.08) alpha = 0;
      else if (settleP < 0.95 && ch.trim()) {
        const pool = poolKind === 'symbols'
          ? SWASH_SYMBOLS
          : poolKind === 'digits'
            ? '0123456789'
            : poolKind === 'alnum'
              ? SCRAMBLE_UPPER + SCRAMBLE_LOWER
              : (ch === ch.toUpperCase() ? SCRAMBLE_UPPER : SCRAMBLE_LOWER);
        ch = pool[Math.floor(t * rate + i * 7.3) % pool.length];
      }
    } else if (presetId === 'enter-fade-in') {
      alpha = p;
    } else if (presetId === 'enter-tracking-spread') {
      const trk = getParamNum(params, 'trackingEm', -0.28);
      dx = uNorm * trk * fontSize * n * 0.35 * inv;
      alpha = clamp01(p * 1.4);
    } else if (presetId === 'enter-zoom-in') {
      const scAdd = variant === 'back' ? -0.7 : 3;
      const sc = Math.max(0.05, 1 + scAdd * inv);
      sx = sc;
      sy = sc;
      alpha = clamp01(p * 1.5);
    } else if (presetId === 'enter-roll') {
      clipUnitBox = true;
      const turns = Math.max(1, Math.round(getParamNum(params, 'turns', 3)));
      const reelPos = inv * turns;
      const fracRoll = frac(reelPos);
      dy = fracRoll * lineH;
      if (reelPos > 0.08 && ch.trim()) {
        ch = SCRAMBLE_UPPER[(ch.charCodeAt(0) + Math.floor(reelPos)) % SCRAMBLE_UPPER.length];
      }
      alpha = clamp01(p * 2.5);
    } else if (presetId === 'enter-slide-echo' || presetId === 'enter-neon-slide-echo') {
      dx = -1.2 * fontSize * inv;
      alpha = clamp01(p * 1.4);
      echoCount = inv > 0.03 ? Math.round(getParamNum(params, 'length', presetId === 'enter-neon-slide-echo' ? 6 : 5)) : 0;
      echoTint = presetId === 'enter-neon-slide-echo' ? getParamStr(params, 'tint', '#00e5ff') : baseColor;
      echoAdd = presetId === 'enter-neon-slide-echo';
    } else if (presetId === 'enter-draw-on' || presetId === 'enter-draw-on-flat') {
      strokeCap = getParamStr(params, 'cap', presetId === 'enter-draw-on-flat' ? 'flat' : 'round') as CanvasLineCap;
      strokeOnly = p < 0.88;
      strokeDash = p;
      alpha = clamp01(p * 1.6);
    } else if (presetId === 'enter-outline-in') {
      const fillP = evalAnimatorEasing(p, 'ease-in');
      if (fillP < 0.98) {
        ctx.save();
        ctx.translate(ux, 0);
        ctx.globalAlpha *= p;
        ctx.strokeStyle = baseColor;
        ctx.lineWidth = Math.max(1, fontSize * 0.022);
        ctx.setLineDash([Math.max(2, fontSize * 0.055), Math.max(1.5, fontSize * 0.028)]);
        ctx.strokeText(ch, 0, 0);
        ctx.restore();
      }
      alpha = fillP;
    } else if (presetId === 'enter-tilt-blur-in' || presetId === 'enter-squash-blur-in' || presetId === 'enter-tumble-in' || presetId === 'enter-snap-in') {
      const bPx = getParamNum(params, 'blurPx', 50);
      const tint = getParamStr(params, 'tint', '#ff4d5e');
      if (presetId === 'enter-tilt-blur-in') {
        dx = -3.1 * fontSize * inv;
        dy = -2.6 * fontSize * inv * 0.4;
        rot = -18 * inv;
        sx = 1 + 0.3 * inv;
      } else if (presetId === 'enter-squash-blur-in') {
        dx = 2.6 * fontSize * inv;
        sy = Math.max(0.2, 1 - 0.2 * inv);
      } else if (presetId === 'enter-tumble-in') {
        dx = -1.6 * fontSize * inv;
        dy = 1.5 * fontSize * inv * 0.5;
        rot = -32 * inv;
      } else {
        dx = -0.75 * fontSize * inv;
        sx = 1 + 0.25 * inv;
        sy = 1 + 0.25 * inv;
        rot = 20 * inv;
      }
      blur = (bPx / 5) * inv;
      fillCol = mixHex(baseColor, tint, clamp01(inv * 1.2));
      alpha = clamp01(p * 1.6);
      echoCount = inv > 0.04 ? 4 : 0;
      echoTint = tint;
    } else if (presetId === 'enter-explode-in' || presetId === 'enter-implode-in' || presetId === 'enter-vortex-in') {
      const spreadMode = getParamStr(params, 'spread', presetId === 'enter-explode-in' ? 'even' : 'scaled');
      const distVal = getParamNum(params, 'distance', presetId === 'enter-explode-in' ? 2.5 : -1);
      const swirlDeg = getParamNum(params, 'swirl', presetId === 'enter-vortex-in' ? 270 : 0);
      const twist = getParamNum(params, 'twist', presetId === 'enter-vortex-in' ? 0.5 : 0);
      const turnLetters = getParamBool(params, 'turnLetters', true);
      const rDist = Math.max(0.01, Math.abs(ux));
      const baseAng = ux >= 0 ? 0 : Math.PI;
      const push = spreadMode === 'scaled' ? distVal * rDist * inv : distVal * fontSize * inv;
      const swirlRad = (-swirlDeg * (Math.PI / 180)) * inv * (1 + twist * (1 - 2 * (rDist / maxR)));
      const rx = (ux + Math.cos(baseAng) * push);
      const ry = Math.sin(baseAng) * push;
      const rotX = rx * Math.cos(swirlRad) - ry * Math.sin(swirlRad);
      const rotY = rx * Math.sin(swirlRad) + ry * Math.cos(swirlRad);
      dx = rotX - ux;
      dy = rotY;
      if (turnLetters && swirlDeg !== 0) rot = (swirlRad * 180) / Math.PI;
      alpha = clamp01(p * 1.4);
    } else if (presetId === 'enter-drop-in') {
      dy = -getParamNum(params, 'yEm', 2.5) * fontSize * inv;
      alpha = clamp01(p * 2.5);
    }

    // Echo trail copies
    for (let eIdx = echoCount; eIdx >= 1; eIdx--) {
      const f = eIdx / (echoCount + 1);
      ctx.save();
      ctx.translate(ux + dx * (1 + f * 0.55), dy * (1 + f * 0.55));
      if (rot !== 0) ctx.rotate((rot * Math.PI) / 180);
      ctx.scale(sx, sy);
      ctx.globalAlpha *= alpha * Math.pow(0.72, eIdx);
      if (echoAdd) ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = echoTint;
      ctx.fillText(ch, 0, 0);
      ctx.restore();
    }

    ctx.save();
    if (clipUnitBox) {
      ctx.beginPath();
      ctx.rect(cursorX - clipPad, -lineH * 0.55 - clipPad, uw + clipPad * 2, lineH * 1.1 + clipPad * 2);
      ctx.clip();
    }
    ctx.translate(ux + dx, dy);
    if (rot !== 0) ctx.rotate((rot * Math.PI) / 180);
    if (skewX !== 0) ctx.transform(1, 0, skewX, 1, 0, 0);
    if (sx !== 1 || sy !== 1) ctx.scale(sx, sy);
    ctx.globalAlpha *= clamp01(alpha);
    if (blur > 0.25) ctx.filter = `blur(${blur.toFixed(1)}px)`;
    if (glow > 0.25) {
      ctx.shadowColor = glowCol;
      ctx.shadowBlur = glow;
    }

    if (strokeOnly) {
      ctx.strokeStyle = fillCol;
      ctx.lineWidth = Math.max(1.2, fontSize * 0.045);
      ctx.lineCap = strokeCap;
      const dashLen = fontSize * 2.5;
      ctx.setLineDash([dashLen * strokeDash, dashLen]);
      ctx.strokeText(ch, 0, 0);
    } else {
      ctx.fillStyle = fillCol;
      ctx.fillText(ch, 0, 0);
    }
    ctx.restore();

    cursorX += uw + letterSpacing * fontSize;
  }

  // Typewriter cursor (bar / block / underscore)
  if ((presetId === 'enter-typewriter' || presetId === 'enter-typewriter-fill') && visibleCount < n) {
    const cursorKind = getParamStr(params, 'cursor', presetId === 'enter-typewriter-fill' ? 'none' : 'bar');
    if (cursorKind !== 'none' && Math.sin(t * 10) > -0.3) {
      ctx.fillStyle = baseColor;
      if (cursorKind === 'bar') ctx.fillRect(lastVisibleX + 2, -fontSize * 0.48, Math.max(2, fontSize * 0.07), fontSize * 0.96);
      else if (cursorKind === 'block') ctx.fillRect(lastVisibleX + 2, -fontSize * 0.48, fontSize * 0.52, fontSize * 0.96);
      else if (cursorKind === 'underscore') ctx.fillRect(lastVisibleX + 2, fontSize * 0.36, fontSize * 0.5, Math.max(2, fontSize * 0.08));
    }
  }

  // Unused layer warning prevention
  void layer;
  ctx.restore();
}

function renderExitGroup(
  ctx: CanvasRenderingContext2D,
  presetId: string,
  text: string,
  fontSize: number,
  fontStr: string,
  letterSpacing: number,
  baseColor: string,
  w: number,
  _h: number,
  t: number,
  duration: number,
  audioLevel: number,
  params: Record<string, ParamValue> | undefined,
): void {
  const variant = getParamStr(params, 'variant', '');
  const effDur = Math.max(0.2, getParamNum(params, 'duration', Math.min(1.2, duration)));
  const stagger = getParamNum(params, 'stagger', 0.08);
  const easing = getParamStr(params, 'easing', 'ease-in') as AnimatorEasing;
  const order = getParamStr(
    params,
    'unitOrder',
    presetId === 'exit-typewriter-delete' || presetId === 'exit-tumble-out' || presetId === 'exit-snap-out' ? 'reverse' : 'forward',
  );

  ctx.save();
  ctx.font = fontStr;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = baseColor;

  const totalW = ctx.measureText(text).width + Math.max(0, text.length - 1) * letterSpacing * fontSize;
  const lineH = fontSize * 1.15;

  // 1. Iris out (shrinking circular/rect mask)
  if (presetId === 'exit-iris-out') {
    const maskShape = getParamStr(params, 'maskShape', 'circle');
    const p = evalAnimatorEasing(clamp01(t / effDur), easing);
    const keep = Math.max(0, 1 - p);
    if (keep <= 0.005) {
      ctx.restore();
      return;
    }
    ctx.beginPath();
    if (maskShape === 'rect') {
      const hw = totalW * 0.58 * keep;
      const hh = lineH * 0.75 * keep;
      ctx.rect(-hw, -hh, hw * 2, hh * 2);
    } else {
      const maxR = Math.hypot(totalW * 0.55, lineH * 0.65);
      ctx.arc(0, 0, Math.max(0.5, maxR * keep), 0, TAU);
    }
    ctx.clip();
    ctx.fillText(text, 0, 0);
    ctx.restore();
    return;
  }

  // 2. Bar hide (Swash wipeBar mode: 'out')
  if (presetId === 'exit-bar-hide') {
    const widestAt = clamp01(getParamNum(params, 'widestAt', 0.34));
    const padX = getParamNum(params, 'padX', 0.16) * fontSize;
    const padY = getParamNum(params, 'padY', 0.16) * fontSize;
    const p = evalAnimatorEasing(clamp01(t / effDur), easing);
    const left = -totalW / 2 - padX;
    const widthFull = totalW + padX * 2;
    const top = -lineH / 2 - padY;
    const barH = lineH + padY * 2;

    if (p <= widestAt) {
      const growP = clamp01(p / Math.max(0.05, widestAt));
      ctx.save();
      ctx.beginPath();
      ctx.rect(left + widthFull * growP, top, Math.max(0, widthFull * (1 - growP)), barH);
      ctx.clip();
      ctx.fillText(text, 0, 0);
      ctx.restore();
      ctx.fillStyle = baseColor;
      ctx.fillRect(left, top, widthFull * growP, barH);
    } else {
      const retP = clamp01((p - widestAt) / Math.max(0.05, 1 - widestAt));
      const barL = left + widthFull * retP;
      const barW = Math.max(0, widthFull * (1 - retP));
      if (barW > 0.5) {
        ctx.fillStyle = baseColor;
        ctx.fillRect(barL, top, barW, barH);
      }
    }
    ctx.restore();
    return;
  }

  // 3. Split out & Split open (angle: 90 splits horizontally into upper/lower halves moving apart vertically!)
  if (presetId === 'exit-split-out' || presetId === 'exit-split-open') {
    const bands = Math.max(2, Math.min(8, Math.round(getParamNum(params, 'bands', 2))));
    const splitDist = getParamNum(params, 'splitDist', presetId === 'exit-split-open' ? 0.6 : 1.5) * fontSize;
    const angleDeg = getParamNum(params, 'angle', presetId === 'exit-split-open' ? 90 : 0);
    const angleRad = (angleDeg * Math.PI) / 180;
    const lag = getParamNum(params, 'lag', 0);
    const pat = getParamStr(params, 'splitPattern', 'alternate');
    const bandH = (lineH * 1.35) / bands;

    for (let b = 0; b < bands; b++) {
      const fracB = bands > 1 ? b / (bands - 1) : 0;
      const delay = Math.abs(lag) * (lag >= 0 ? fracB : 1 - fracB) * 0.45;
      const rawP = clamp01((t / effDur - delay) / Math.max(0.15, 1 - Math.abs(lag) * 0.45));
      const p = evalAnimatorEasing(rawP, easing);
      const sign = pat === 'cascade' ? 1 : pat === 'random' ? (hash01(b * 13.7) > 0.5 ? 1 : -1) : ((b & 1) === 0 ? -1 : 1);

      ctx.save();
      if (Math.abs(angleDeg) === 90) {
        // Horizontal slice separating vertically (Split open)
        ctx.beginPath();
        ctx.rect(-w / 2, -lineH * 0.675 + b * bandH, w, bandH + 0.5);
        ctx.clip();
        ctx.translate(0, sign * p * splitDist);
      } else {
        ctx.rotate(angleRad);
        ctx.beginPath();
        ctx.rect(-w / 2, -lineH * 0.675 + b * bandH, w, bandH + 0.5);
        ctx.clip();
        ctx.translate(sign * p * splitDist, 0);
        ctx.rotate(-angleRad);
      }
      ctx.globalAlpha *= clamp01(1 - p);
      ctx.fillStyle = baseColor;
      ctx.fillText(text, 0, 0);
      ctx.restore();
    }
    ctx.restore();
    return;
  }

  // 4. Per-unit Exit presets
  let splitMode = getParamStr(params, 'by', 'letters');
  if (presetId === 'exit-masked-hide') splitMode = variant === 'letters' ? 'letters' : 'words';
  else if (presetId === 'exit-fade-out' || presetId === 'exit-tracking-collapse') {
    splitMode = variant === 'words' ? 'words' : variant === 'lines' ? 'lines' : variant === 'all' ? 'whole' : variant === 'letters' ? 'letters' : splitMode;
  } else if (presetId === 'exit-zoom-out' || presetId === 'exit-tilt-blur-out' || presetId === 'exit-squash-blur-out') {
    splitMode = 'words';
  } else if (presetId === 'exit-focus-out') {
    splitMode = 'whole';
  }

  const units = splitMode === 'whole'
    ? [text]
    : splitMode === 'lines'
      ? text.split('\n')
      : splitMode === 'words'
        ? text.split(/\s+/)
        : [...text];
  const n = Math.max(1, units.length);
  const unitWidths = units.map((u, idx) => ctx.measureText(u).width + (splitMode === 'words' && idx < n - 1 ? fontSize * 0.28 : 0));
  const layoutW = unitWidths.reduce((s, v) => s + v, 0) + Math.max(0, n - 1) * letterSpacing * fontSize;
  const maxR = Math.max(fontSize, layoutW * 0.5);

  let cursorX = -layoutW / 2;
  let lastVisibleX = cursorX;
  let visibleCount = 0;

  for (let i = 0; i < n; i++) {
    let ch = units[i];
    const uw = unitWidths[i];
    const ux = cursorX + uw / 2;
    const uNorm = n > 1 ? (i / (n - 1)) * 2 - 1 : 0;

    // p in [0, 1]: 0 = fully visible, 1 = fully exited
    const p = evalSwashSelector('once', i, n, t, effDur, {
      stagger: presetId === 'exit-focus-out' || variant === 'all' ? 0 : stagger,
      order,
      invert: false,
      easing,
      audioLevel,
    });
    const keep = 1 - p;

    let dx = 0;
    let dy = 0;
    let sx = 1;
    let sy = 1;
    let rot = 0;
    let alpha = 1;
    let blur = 0;
    let fillCol = baseColor;
    let strokeOnly = false;
    let strokeDash = 1;
    let strokeCap: CanvasLineCap = 'round';
    let echoCount = 0;
    let echoTint = baseColor;
    let clipUnitBox = false;
    let clipPad = 0.04 * fontSize;

    if (presetId === 'exit-spin-out') {
      rot = getParamNum(params, 'rotDeg', -20) * p;
      const scAdd = getParamNum(params, 'scaleAdd', -0.7);
      const sc = Math.max(0.05, 1 + scAdd * p);
      sx = sc;
      sy = sc;
      alpha = keep;
    } else if (presetId === 'exit-slide-out') {
      const dir = getParamStr(params, 'direction', 'up');
      if (dir === 'down') dy = 0.45 * fontSize * p;
      else if (dir === 'left') dx = -0.6 * fontSize * p;
      else if (dir === 'right') dx = 0.6 * fontSize * p;
      else dy = -0.45 * fontSize * p;
      alpha = keep;
    } else if (presetId === 'exit-elastic-shrink') {
      const sc = Math.max(0.01, keep);
      sx = sc;
      sy = sc;
      if (variant === 'baseline') dy = fontSize * 0.38 * (1 - sy);
      alpha = clamp01(keep * 1.4);
    } else if (presetId === 'exit-scatter-disperse') {
      const scat = variant === 'wide' ? 1.1 : getParamNum(params, 'scatterEm', 0.5);
      const ang = hash01(i * 19.31 + 3.7) * TAU;
      dx = Math.cos(ang) * scat * fontSize * p;
      dy = Math.sin(ang) * scat * fontSize * p;
      alpha = keep;
    } else if (presetId === 'exit-masked-hide') {
      clipUnitBox = true;
      clipPad = getParamNum(params, 'maskPad', 0.04) * fontSize;
      dy = -1.1 * fontSize * p;
    } else if (presetId === 'exit-blur-out' || presetId === 'exit-focus-out') {
      const bPx = variant === 'strong' ? 60 : getParamNum(params, 'blurPx', presetId === 'exit-focus-out' ? 60 : 30);
      blur = (bPx / 4) * p;
      alpha = keep;
    } else if (presetId === 'exit-typewriter-delete') {
      const shown = p < 0.5;
      alpha = shown ? 1 : 0;
      if (shown) {
        visibleCount++;
        lastVisibleX = cursorX + uw;
      }
    } else if (presetId === 'exit-fade-out') {
      alpha = keep;
    } else if (presetId === 'exit-tracking-collapse') {
      const trk = getParamNum(params, 'trackingEm', -0.28);
      dx = uNorm * trk * fontSize * n * 0.35 * p;
      alpha = keep;
    } else if (presetId === 'exit-zoom-out') {
      const scAdd = variant === 'front' ? 3 : -0.7;
      const sc = Math.max(0.05, 1 + scAdd * p);
      sx = sc;
      sy = sc;
      alpha = keep;
    } else if (presetId === 'exit-roll-out') {
      clipUnitBox = true;
      const turns = Math.max(1, Math.round(getParamNum(params, 'turns', 4)));
      const reelPos = p * turns;
      dy = -frac(reelPos) * lineH;
      if (reelPos > 0.08 && ch.trim()) {
        ch = SCRAMBLE_UPPER[(ch.charCodeAt(0) + Math.floor(reelPos)) % SCRAMBLE_UPPER.length];
      }
      alpha = clamp01(keep * 1.6);
    } else if (presetId === 'exit-draw-off') {
      strokeCap = getParamStr(params, 'cap', 'round') as CanvasLineCap;
      strokeOnly = p > 0.12;
      strokeDash = keep;
      alpha = clamp01(keep * 1.5);
    } else if (presetId === 'exit-outline-out') {
      const fillAlpha = clamp01(1 - evalAnimatorEasing(p, 'expo-out'));
      const outAlpha = clamp01(1 - evalAnimatorEasing(p, 'ease-in'));
      if (outAlpha > 0.01 && fillAlpha < 0.98) {
        ctx.save();
        ctx.translate(ux, 0);
        ctx.globalAlpha *= outAlpha;
        ctx.strokeStyle = baseColor;
        ctx.lineWidth = Math.max(1, fontSize * 0.022);
        ctx.setLineDash([Math.max(2, fontSize * 0.055), Math.max(1.5, fontSize * 0.028)]);
        ctx.strokeText(ch, 0, 0);
        ctx.restore();
      }
      alpha = fillAlpha;
    } else if (presetId === 'exit-vortex-out') {
      const spreadMode = getParamStr(params, 'spread', 'scaled');
      const distVal = getParamNum(params, 'distance', 1.5);
      const swirlDeg = getParamNum(params, 'swirl', -270);
      const twist = getParamNum(params, 'twist', 0.5);
      const turnLetters = getParamBool(params, 'turnLetters', true);
      const rDist = Math.max(0.01, Math.abs(ux));
      const baseAng = ux >= 0 ? 0 : Math.PI;
      const push = spreadMode === 'scaled' ? distVal * rDist * p : distVal * fontSize * p;
      const swirlRad = (-swirlDeg * (Math.PI / 180)) * p * (1 + twist * (1 - 2 * (rDist / maxR)));
      const rx = ux + Math.cos(baseAng) * push;
      const ry = Math.sin(baseAng) * push;
      const rotX = rx * Math.cos(swirlRad) - ry * Math.sin(swirlRad);
      const rotY = rx * Math.sin(swirlRad) + ry * Math.cos(swirlRad);
      dx = rotX - ux;
      dy = rotY;
      if (turnLetters && swirlDeg !== 0) rot = (swirlRad * 180) / Math.PI;
      alpha = keep;
    } else if (presetId === 'exit-tilt-blur-out' || presetId === 'exit-squash-blur-out' || presetId === 'exit-tumble-out' || presetId === 'exit-snap-out') {
      const bPx = getParamNum(params, 'blurPx', 50);
      const tint = getParamStr(params, 'tint', '#ff4d5e');
      if (presetId === 'exit-tilt-blur-out') {
        dx = -3.1 * fontSize * p;
        dy = -2.6 * fontSize * p * 0.4;
        rot = -18 * p;
        sx = 1 + 0.3 * p;
      } else if (presetId === 'exit-squash-blur-out') {
        dx = 2.6 * fontSize * p;
        sy = Math.max(0.2, 1 - 0.2 * p);
      } else if (presetId === 'exit-tumble-out') {
        dx = -1.6 * fontSize * p;
        dy = 1.5 * fontSize * p * 0.5;
        rot = -32 * p;
      } else {
        dx = -0.75 * fontSize * p;
        sx = 1 + 0.25 * p;
        sy = 1 + 0.25 * p;
        rot = 20 * p;
      }
      blur = (bPx / 5) * p;
      fillCol = mixHex(baseColor, tint, clamp01(p * 1.2));
      alpha = keep;
      echoCount = p > 0.04 ? 4 : 0;
      echoTint = tint;
    }

    // Echo copies
    for (let eIdx = echoCount; eIdx >= 1; eIdx--) {
      const f = eIdx / (echoCount + 1);
      ctx.save();
      ctx.translate(ux + dx * (1 - f * 0.45), dy * (1 - f * 0.45));
      if (rot !== 0) ctx.rotate((rot * Math.PI) / 180);
      ctx.scale(sx, sy);
      ctx.globalAlpha *= alpha * Math.pow(0.72, eIdx);
      ctx.fillStyle = echoTint;
      ctx.fillText(ch, 0, 0);
      ctx.restore();
    }

    ctx.save();
    if (clipUnitBox) {
      ctx.beginPath();
      ctx.rect(cursorX - clipPad, -lineH * 0.55 - clipPad, uw + clipPad * 2, lineH * 1.1 + clipPad * 2);
      ctx.clip();
    }
    ctx.translate(ux + dx, dy);
    if (rot !== 0) ctx.rotate((rot * Math.PI) / 180);
    if (sx !== 1 || sy !== 1) ctx.scale(sx, sy);
    ctx.globalAlpha *= clamp01(alpha);
    if (blur > 0.25) ctx.filter = `blur(${blur.toFixed(1)}px)`;

    if (strokeOnly) {
      ctx.strokeStyle = fillCol;
      ctx.lineWidth = Math.max(1.2, fontSize * 0.045);
      ctx.lineCap = strokeCap;
      const dashLen = fontSize * 2.5;
      ctx.setLineDash([dashLen * strokeDash, dashLen]);
      ctx.strokeText(ch, 0, 0);
    } else {
      ctx.fillStyle = fillCol;
      ctx.fillText(ch, 0, 0);
    }
    ctx.restore();

    cursorX += uw + letterSpacing * fontSize;
  }

  // Typewriter delete cursor
  if (presetId === 'exit-typewriter-delete' && visibleCount > 0 && visibleCount < n) {
    const cursorKind = getParamStr(params, 'cursor', 'bar');
    if (cursorKind !== 'none' && Math.sin(t * 10) > -0.3) {
      ctx.fillStyle = baseColor;
      if (cursorKind === 'bar') ctx.fillRect(lastVisibleX + 2, -fontSize * 0.48, Math.max(2, fontSize * 0.07), fontSize * 0.96);
      else if (cursorKind === 'block') ctx.fillRect(lastVisibleX + 2, -fontSize * 0.48, fontSize * 0.52, fontSize * 0.96);
      else if (cursorKind === 'underscore') ctx.fillRect(lastVisibleX + 2, fontSize * 0.36, fontSize * 0.5, Math.max(2, fontSize * 0.08));
    }
  }

  ctx.restore();
}

function renderSelectionGroup(
  ctx: CanvasRenderingContext2D,
  selType: string,
  text: string,
  fontSize: number,
  fontStr: string,
  letterSpacing: number,
  baseColor: string,
  w: number,
  h: number,
  t: number,
  duration: number,
  params: Record<string, ParamValue> | undefined,
): void {
  const isVectorScan = selType === 'vector-scan';
  const splitMode = getParamStr(params, 'by', isVectorScan ? 'letters' : selType === 'caret-select' || selType === 'brackets' ? 'whole' : 'words');
  const effDur = Math.max(0.2, getParamNum(params, 'duration', isVectorScan ? 4.2 : Math.min(1.2, duration)));
  const dirMode = getParamStr(params, 'direction', 'in');
  const follow = getParamBool(params, 'follow', isVectorScan || selType === 'spotlight');
  const col = getParamStr(params, 'color', selType === 'marker' ? '#ffe14d' : selType === 'corners-select' ? '#ff7400' : selType === 'transform-select' ? '#690dff' : selType === 'spotlight' ? '#000000' : '#0d73ff');
  const tint = clamp01(getParamNum(params, 'tint', selType === 'marker' ? 0.85 : selType === 'invert-select' ? 1 : selType === 'spotlight' ? 0.65 : selType === 'phone-select' || selType === 'caret-select' ? 0.3 : selType === 'transform-select' ? 0.1 : 0));
  const strokeEm = Math.max(0.004, getParamNum(params, 'thickness', isVectorScan ? 0.012 : 0.044));
  const strokePx = Math.max(1.1, strokeEm * fontSize);
  const handlePx = Math.max(2.5, getParamNum(params, 'handle', isVectorScan ? 0.06 : 0.16) * fontSize);
  const padX = getParamNum(params, 'padX', 0.12) * fontSize;
  const padY = getParamNum(params, 'padY', 0.08) * fontSize;
  const showLabel = getParamBool(params, 'label', selType === 'frame-select' || isVectorScan);
  const labelSize = Math.max(7, getParamNum(params, 'labelSize', isVectorScan ? 0.14 : 0.22) * fontSize);
  const labelText = getParamStr(params, 'labelText', '');
  const specks = Math.max(0, Math.round(getParamNum(params, 'specks', isVectorScan ? 12 : 33)));
  const rough = clamp01(getParamNum(params, 'rough', 0.5));
  const bracketKind = getParamStr(params, 'bracketKind', 'square');
  const invertTextCol = getParamStr(params, 'textColor', '#111111');

  const units = splitMode === 'whole'
    ? [text]
    : splitMode === 'lines'
      ? text.split('\n')
      : splitMode === 'words'
        ? text.split(/\s+/)
        : [...text];
  const n = Math.max(1, units.length);

  ctx.save();
  ctx.font = fontStr;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const unitWidths = units.map((u, idx) => ctx.measureText(u).width + (splitMode === 'words' && idx < n - 1 ? fontSize * 0.28 : 0));
  const totalW = unitWidths.reduce((s, v) => s + v, 0) + Math.max(0, n - 1) * letterSpacing * fontSize;
  const lineH = fontSize * 1.12;

  interface SelUnit {
    ch: string;
    x0: number;
    x1: number;
    cx: number;
    w: number;
    h: number;
    presence: number;
  }

  const selUnits: SelUnit[] = [];
  let cursorX = -totalW / 2;
  const staggerDef = splitMode === 'letters' ? (isVectorScan ? 0.35 : 0.08) : splitMode === 'words' ? 0.35 : splitMode === 'lines' ? 0.5 : 0;

  for (let i = 0; i < n; i++) {
    const uw = unitWidths[i];
    const cx = cursorX + uw / 2;
    let presence = 0;

    if (isVectorScan) {
      // Gliding ping-pong scan across letters
      const scanPos = frac(t / Math.max(1.2, effDur * 0.65)) * n;
      const dist = Math.abs(scanPos - (i + 0.5));
      presence = clamp01(1 - dist * 1.15);
    } else if (dirMode === 'in-out') {
      const pIn = evalSwashSelector('once', i, n, t, Math.min(1, effDur * 0.35), { stagger: staggerDef, easing: 'linear' });
      const pOut = evalSwashSelector('once', i, n, Math.max(0, t - effDur * 0.65), Math.max(0.25, effDur * 0.35), { stagger: staggerDef, easing: 'linear' });
      presence = clamp01(pIn * (1 - pOut));
    } else {
      const raw = evalSwashSelector('once', i, n, t, effDur, { stagger: staggerDef, easing: 'linear' });
      presence = dirMode === 'out' ? 1 - raw : raw;
    }

    selUnits.push({ ch: units[i], x0: cursorX, x1: cursorX + uw, cx, w: uw, h: lineH, presence });
    cursorX += uw + letterSpacing * fontSize;
  }

  // Swash Fe: when follow || spotlight, collapse to single quartic-interpolated box gliding across active units
  let drawBoxes: SelUnit[] = selUnits;
  if ((follow || selType === 'spotlight') && selUnits.length > 1) {
    let bestI = 0;
    for (let i = 1; i < selUnits.length; i++) {
      if (selUnits[i].presence > selUnits[bestI].presence) bestI = i;
    }
    const nbrL = bestI > 0 ? bestI - 1 : -1;
    const nbrR = bestI < selUnits.length - 1 ? bestI + 1 : -1;
    const nbrI = nbrL >= 0 && nbrR >= 0
      ? (selUnits[nbrL].presence >= selUnits[nbrR].presence ? nbrL : nbrR)
      : Math.max(nbrL, nbrR);
    const a = selUnits[bestI];
    if (nbrI >= 0 && selUnits[nbrI].presence > 0.01) {
      const b = selUnits[nbrI];
      const sa = Math.pow(a.presence, 4);
      const sb = Math.pow(b.presence, 4);
      const l = sb / Math.max(1e-6, sa + sb);
      drawBoxes = [{
        ch: a.ch,
        x0: a.x0 + (b.x0 - a.x0) * l,
        x1: a.x1 + (b.x1 - a.x1) * l,
        cx: a.cx + (b.cx - a.cx) * l,
        w: a.w + (b.w - a.w) * l,
        h: a.h,
        presence: Math.min(1, a.presence + b.presence),
      }];
    } else {
      drawBoxes = [a];
    }
  }

  // PASS 1: UNDER LAYER (tint fills, marker, invert box, spotlight dim)
  for (const box of drawBoxes) {
    const p = box.presence;
    if (p <= 0.005) continue;
    const x0 = box.x0 - padX;
    const x1 = box.x1 + padX;
    const y0 = -box.h / 2 - padY;
    const y1 = box.h / 2 + padY;
    const bw = x1 - x0;
    const bh = y1 - y0;

    ctx.save();
    if (selType === 'spotlight') {
      ctx.fillStyle = col;
      ctx.globalAlpha = tint * p;
      ctx.beginPath();
      ctx.rect(-w / 2, -h / 2, w, h);
      ctx.rect(x0, y0, bw, bh);
      ctx.fill('evenodd');
    } else if (selType === 'marker') {
      const sweepW = bw * evalAnimatorEasing(p, 'cubic-out');
      ctx.save();
      ctx.transform(1, 0, -0.09, 1, 0, 0);
      ctx.fillStyle = col;
      ctx.globalAlpha = tint;
      ctx.fillRect(x0, y0 + bh * 0.12, sweepW, bh * 0.78);
      ctx.restore();
    } else if (selType === 'invert-select') {
      const expH = bh * evalAnimatorEasing(p, 'cubic-out');
      ctx.fillStyle = col;
      ctx.globalAlpha = tint;
      ctx.fillRect(x0, -expH / 2, bw, expH);
    } else if (selType === 'phone-select' || selType === 'caret-select') {
      const sweepW = bw * evalAnimatorEasing(p, 'cubic-out');
      ctx.fillStyle = col;
      ctx.globalAlpha = tint;
      ctx.fillRect(x0, y0, sweepW, bh);
    } else if ((selType === 'frame-select' || selType === 'transform-select') && tint > 0.005) {
      ctx.fillStyle = col;
      ctx.globalAlpha = tint * clamp01(p * 4);
      ctx.fillRect(x0, y0, bw * evalAnimatorEasing(clamp01(p / 0.6), 'cubic-out'), bh);
    }
    ctx.restore();
  }

  // PASS 2: GLYPHS (with Invert color flip & Vector scan dashed vector outline!)
  for (const u of selUnits) {
    ctx.save();
    ctx.translate(u.cx, 0);
    if (isVectorScan && u.presence > 0.05) {
      const fillAlpha = clamp01(1 - u.presence);
      ctx.strokeStyle = baseColor;
      ctx.lineWidth = Math.max(1, fontSize * 0.022);
      ctx.setLineDash([Math.max(2, fontSize * 0.055), Math.max(1.5, fontSize * 0.028)]);
      ctx.strokeText(u.ch, 0, 0);
      if (fillAlpha > 0.02) {
        ctx.setLineDash([]);
        ctx.globalAlpha *= fillAlpha;
        ctx.fillStyle = baseColor;
        ctx.fillText(u.ch, 0, 0);
      }
    } else if (selType === 'invert-select') {
      ctx.fillStyle = mixHex(baseColor, invertTextCol, clamp01(u.presence));
      ctx.fillText(u.ch, 0, 0);
    } else {
      ctx.fillStyle = baseColor;
      ctx.fillText(u.ch, 0, 0);
    }
    ctx.restore();
  }

  // PASS 3: OVER LAYER (strokes, handles, knobs, specks, labels, brackets, hand-drawn paths)
  for (const box of drawBoxes) {
    const p = box.presence;
    if (p <= 0.005) continue;
    const x0 = box.x0 - padX;
    const x1 = box.x1 + padX;
    const y0 = -box.h / 2 - padY;
    const y1 = box.h / 2 + padY;
    const bw = x1 - x0;
    const bh = y1 - y0;

    ctx.save();
    ctx.strokeStyle = col;
    ctx.fillStyle = col;
    ctx.lineWidth = strokePx;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (selType === 'frame-select' || isVectorScan) {
      const e = evalAnimatorEasing(clamp01(p / 0.6), 'cubic-out');
      const curW = bw * e;
      const curH = bh * e;
      ctx.strokeRect(x0, y0, curW, curH);

      // 4 corner white-filled handles popping with back-out
      const hs = Math.max(3, handlePx * 0.45);
      const corners = [[x0, y0], [x0 + curW, y0], [x0 + curW, y0 + curH], [x0, y0 + curH]];
      corners.forEach(([cx, cy], ci) => {
        const hp = evalAnimatorEasing(clamp01((p - (0.45 + ci * 0.06)) / 0.25), 'back-out');
        if (hp <= 0.02) return;
        const s = hs * hp;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cx - s / 2, cy - s / 2, s, s);
        ctx.strokeRect(cx - s / 2, cy - s / 2, s, s);
      });

      // Twinkling perimeter specks
      if (specks > 0) {
        ctx.fillStyle = col;
        const count = Math.min(40, specks);
        for (let s = 0; s < count; s++) {
          if (Math.sin(t * (3 + (s % 5)) + s * 2.13) > 0.1) {
            const fracS = s / count;
            const perim = 2 * (curW + curH);
            const d = fracS * perim;
            let sx = x0;
            let sy = y0;
            if (d < curW) { sx = x0 + d; sy = y0 - 2.5; }
            else if (d < curW + curH) { sx = x0 + curW + 2.5; sy = y0 + (d - curW); }
            else if (d < 2 * curW + curH) { sx = x0 + curW - (d - curW - curH); sy = y0 + curH + 2.5; }
            else { sx = x0 - 2.5; sy = y0 + curH - (d - 2 * curW - curH); }
            ctx.fillRect(sx - 1, sy - 1, 2, 2);
          }
        }
      }

      // Dimension label above frame
      if (showLabel && p > 0.55) {
        const lAlpha = clamp01((p - 0.55) / 0.3);
        const autoLbl = splitMode === 'letters'
          ? `${box.ch}  ${Math.round(box.w)} × ${Math.round(box.h)}`
          : `${Math.round(box.w)} × ${Math.round(box.h)}`;
        ctx.save();
        ctx.globalAlpha = lAlpha;
        ctx.font = `600 ${labelSize.toFixed(1)}px "JetBrains Mono", ui-monospace, monospace`;
        ctx.fillStyle = col;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'bottom';
        ctx.fillText(labelText || autoLbl, x0, y0 - 4);
        ctx.restore();
      }
    } else if (selType === 'phone-select') {
      const curX1 = x0 + bw * evalAnimatorEasing(p, 'cubic-out');
      const r = Math.max(2.5, handlePx * 0.36);
      ctx.beginPath();
      ctx.moveTo(x0, y0); ctx.lineTo(x0, y1);
      ctx.moveTo(curX1, y0); ctx.lineTo(curX1, y1);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x0, y0, r, 0, TAU);
      ctx.arc(curX1, y1, r, 0, TAU);
      ctx.fill();
    } else if (selType === 'corners-select') {
      const off = (1 - evalAnimatorEasing(p, 'cubic-out')) * fontSize * 0.25;
      const len = Math.min(handlePx, bw * 0.38, bh * 0.42);
      ctx.globalAlpha = p;
      ctx.beginPath();
      ctx.moveTo(x0 - off, y0 - off + len); ctx.lineTo(x0 - off, y0 - off); ctx.lineTo(x0 - off + len, y0 - off);
      ctx.moveTo(x1 + off - len, y0 - off); ctx.lineTo(x1 + off, y0 - off); ctx.lineTo(x1 + off, y0 - off + len);
      ctx.moveTo(x1 + off, y1 + off - len); ctx.lineTo(x1 + off, y1 + off); ctx.lineTo(x1 + off - len, y1 + off);
      ctx.moveTo(x0 - off + len, y1 + off); ctx.lineTo(x0 - off, y1 + off); ctx.lineTo(x0 - off, y1 + off - len);
      ctx.stroke();
    } else if (selType === 'marching-ants') {
      const e = evalAnimatorEasing(p, 'cubic-out');
      ctx.setLineDash([Math.max(4, fontSize * 0.1), Math.max(3, fontSize * 0.07)]);
      ctx.lineDashOffset = -t * 26;
      ctx.strokeRect(x0, y0, bw * e, bh);
    } else if (selType === 'transform-select') {
      const e = evalAnimatorEasing(clamp01(p / 0.55), 'cubic-out');
      const curW = bw * e;
      ctx.strokeRect(x0, y0, curW, bh);
      const hs = Math.max(3, handlePx * 0.45);
      const mx = x0 + curW / 2;
      const my = y0 + bh / 2;
      for (const [hx, hy] of [[x0, y0], [mx, y0], [x0 + curW, y0], [x0 + curW, my], [x0 + curW, y1], [mx, y1], [x0, y1], [x0, my]]) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(hx - hs / 2, hy - hs / 2, hs, hs);
        ctx.strokeRect(hx - hs / 2, hy - hs / 2, hs, hs);
      }
      if (p > 0.65) {
        const stem = Math.max(10, fontSize * 0.35) * clamp01((p - 0.65) / 0.3);
        ctx.beginPath();
        ctx.moveTo(mx, y0);
        ctx.lineTo(mx, y0 - stem);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(mx, y0 - stem - 3.5, 3.5, 0, TAU);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.stroke();
      }
    } else if (selType === 'caret-select') {
      const curX = x0 + bw * evalAnimatorEasing(p, 'cubic-out');
      const blink = p < 0.99 || Math.sin(t * TAU * 1.1) > -0.2 ? 1 : 0.15;
      ctx.globalAlpha = blink;
      ctx.beginPath();
      ctx.moveTo(curX, y0);
      ctx.lineTo(curX, y1);
      ctx.stroke();
    } else if (selType === 'circle-it') {
      const steps = 40;
      const maxS = Math.max(2, Math.round(steps * evalAnimatorEasing(p, 'cubic-out')));
      ctx.beginPath();
      for (let s = 0; s <= maxS; s++) {
        const a = (s / steps) * TAU * 1.12 - 0.3;
        const wob = rough * Math.sin(s * 1.7) * fontSize * 0.04;
        const px = (x0 + x1) / 2 + Math.cos(a) * (bw * 0.56 + wob);
        const py = Math.sin(a) * (bh * 0.62 + wob);
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    } else if (selType === 'hand-underline') {
      const prog = evalAnimatorEasing(p, 'cubic-out');
      ctx.beginPath();
      for (let s = 0; s <= 24; s++) {
        const f = (s / 24) * prog;
        const px = x0 + bw * f;
        const py = y1 + Math.sin(f * Math.PI) * 3 + Math.sin(s * 2.3) * rough * 2.2;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    } else if (selType === 'scribble-out') {
      const prog = evalAnimatorEasing(p, 'cubic-out');
      ctx.beginPath();
      const segs = 12;
      const maxS = Math.max(1, Math.round(segs * prog));
      for (let s = 0; s <= maxS; s++) {
        const f = s / segs;
        const px = x0 + bw * f;
        const py = ((s & 1) ? -1 : 1) * bh * (0.16 + rough * 0.14);
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    } else if (selType === 'hand-box') {
      const prog = evalAnimatorEasing(p, 'cubic-out');
      const pts: Array<[number, number]> = [
        [x0 - 2, y0 + 1], [x1 + 2, y0 - 1.5], [x1 - 1, y1 + 2], [x0 + 1.5, y1 - 1], [x0 - 2, y0 + 1],
      ];
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      const segF = prog * 4;
      for (let s = 0; s < 4; s++) {
        const u = clamp01(segF - s);
        if (u <= 0) break;
        const lx = pts[s][0] + (pts[s + 1][0] - pts[s][0]) * u;
        const ly = pts[s][1] + (pts[s + 1][1] - pts[s][1]) * u;
        ctx.lineTo(lx, ly);
      }
      ctx.stroke();
    } else if (selType === 'brackets') {
      const slide = (1 - evalAnimatorEasing(clamp01(p / 0.85), 'back-out')) * fontSize * 0.45;
      const arm = Math.min(handlePx, bw * 0.25);
      const lx = x0 - slide;
      const rx = x1 + slide;
      ctx.globalAlpha = clamp01(p * 1.6);
      ctx.beginPath();
      if (bracketKind === 'angle') {
        ctx.moveTo(lx + arm, y0); ctx.lineTo(lx, 0); ctx.lineTo(lx + arm, y1);
        ctx.moveTo(rx - arm, y0); ctx.lineTo(rx, 0); ctx.lineTo(rx - arm, y1);
      } else if (bracketKind === 'round') {
        ctx.moveTo(lx + arm, y0); ctx.quadraticCurveTo(lx - arm * 0.4, 0, lx + arm, y1);
        ctx.moveTo(rx - arm, y0); ctx.quadraticCurveTo(rx + arm * 0.4, 0, rx - arm, y1);
      } else if (bracketKind === 'curly') {
        ctx.moveTo(lx + arm, y0); ctx.quadraticCurveTo(lx + arm * 0.2, y0, lx + arm * 0.2, -bh * 0.14);
        ctx.quadraticCurveTo(lx + arm * 0.2, 0, lx - arm * 0.25, 0);
        ctx.quadraticCurveTo(lx + arm * 0.2, 0, lx + arm * 0.2, bh * 0.14);
        ctx.quadraticCurveTo(lx + arm * 0.2, y1, lx + arm, y1);
        ctx.moveTo(rx - arm, y0); ctx.quadraticCurveTo(rx - arm * 0.2, y0, rx - arm * 0.2, -bh * 0.14);
        ctx.quadraticCurveTo(rx - arm * 0.2, 0, rx + arm * 0.25, 0);
        ctx.quadraticCurveTo(rx - arm * 0.2, 0, rx - arm * 0.2, bh * 0.14);
        ctx.quadraticCurveTo(rx - arm * 0.2, y1, rx - arm, y1);
      } else {
        // square [ ]
        ctx.moveTo(lx + arm, y0); ctx.lineTo(lx, y0); ctx.lineTo(lx, y1); ctx.lineTo(lx + arm, y1);
        ctx.moveTo(rx - arm, y0); ctx.lineTo(rx, y0); ctx.lineTo(rx, y1); ctx.lineTo(rx - arm, y1);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();
}

function renderPixelAssemble(
  ctx: CanvasRenderingContext2D,
  presetId: string,
  text: string,
  font: string,
  color: string,
  w: number,
  h: number,
  t: number,
  duration: number,
  params: Record<string, ParamValue> | undefined,
): void {
  const rw = Math.min(260, Math.max(120, Math.round(w)));
  const rh = Math.min(200, Math.max(96, Math.round(h)));
  const scaleX = w / rw;
  const scaleY = h / rh;
  const rasterFont = font.replace(/(\d+(?:\.\d+)?)px/, (_, n) => `${(parseFloat(n) / scaleX).toFixed(1)}px`);
  const pair = rasterizeText(text, rasterFont, color, rw, rh);
  if (!pair) return;
  const [srcCanvas, rctx] = pair;

  const defPx = presetId === 'px-dust' ? 7 : presetId === 'px-led-board' ? 15 : presetId === 'px-swarm' ? 29 : presetId === 'px-scatter-out' ? 8 : 24;
  const rawPx = getParamNum(params, 'pixelSize', defPx);
  const cell = Math.max(2, Math.round((rawPx / 24) * (rw / 20)));
  const shape = getParamStr(params, 'shape', presetId === 'px-dust' || presetId === 'px-led-board' ? 'dot' : 'square');
  const mode = getParamStr(params, 'mode', presetId === 'px-scatter-out' ? 'out' : 'in');
  const motion = getParamStr(params, 'motion', presetId === 'px-led-board' ? 'inplace' : 'fly');
  const bold = clamp01(getParamNum(params, 'bold', 0.35));
  const snap = params?.snap !== undefined ? Boolean(params.snap) : (presetId !== 'px-dust' && presetId !== 'px-scatter-out');
  const extra = Math.max(0, getParamNum(params, 'extra', presetId === 'px-led-board' ? 0 : presetId === 'px-swarm' ? 2.2 : 1.5));
  const spreadXParam = getParamNum(params, 'spreadX', presetId === 'px-swarm' ? 1.3 : presetId === 'px-dust' ? 0.4 : 1);
  const spreadYParam = getParamNum(params, 'spreadY', presetId === 'px-swarm' ? 1.2 : presetId === 'px-dust' ? 0.4 : 1);
  const wind = getParamNum(params, 'wind', presetId === 'px-dust' ? 0.9 : presetId === 'px-scatter-out' ? 1 : 0);
  const curlParam = getParamNum(params, 'curl', presetId === 'px-scatter-out' ? 0.3 : presetId === 'px-dust' ? 0.25 : 0.12);
  const shrink = clamp01(getParamNum(params, 'shrink', 0));
  const spawnBy = clamp01(getParamNum(params, 'spawn', 0.29));
  const arriveFrom = clamp01(getParamNum(params, 'arriveFrom', 0.78));
  const arriveTo = Math.max(arriveFrom + 0.02, clamp01(getParamNum(params, 'arriveTo', 1)));
  const resolveMode = getParamStr(params, 'resolveMode', presetId === 'px-led-board' || presetId === 'px-swarm' ? 'steps' : 'smooth');
  const order = getParamStr(params, 'order', presetId === 'px-led-board' ? 'scan' : presetId === 'px-swarm' ? 'spots' : 'bayer');

  const isOut = mode === 'out';
  const isInplace = motion === 'inplace';
  const cycle = Math.max(1.2, Math.min(2.2, duration));
  const rawP = clamp01((t % cycle) / (cycle * 0.85));
  const p = isOut ? 1 - rawP : rawP;

  if (p > 0.97 && !isInplace) {
    ctx.drawImage(srcCanvas, -w / 2, -h / 2, w, h);
    return;
  }

  let imgData: ImageData;
  try {
    imgData = rctx.getImageData(0, 0, rw, rh);
  } catch {
    ctx.drawImage(srcCanvas, -w / 2, -h / 2, w, h);
    return;
  }
  const data = imgData.data;

  ctx.save();
  ctx.fillStyle = color;
  const gridStepX = cell * scaleX;
  const gridStepY = cell * scaleY;

  for (let y = 0; y < rh; y += cell) {
    for (let x = 0; x < rw; x += cell) {
      const cx = Math.min(rw - 1, x + (cell >> 1));
      const cy = Math.min(rh - 1, y + (cell >> 1));
      const a = data[(cy * rw + cx) * 4 + 3] / 255;
      if (a < bold * 0.65) continue;

      const seed = x * 13.37 + y * 29.71;
      const r1 = hash01(seed);
      const r2 = hash01(seed + 11.3);
      const r3 = hash01(seed + 23.7);
      const r4 = hash01(seed + 41.9);
      const r5 = hash01(seed + 59.1);

      const orderRank = order === 'scan'
        ? (x / rw) * 0.85 + r3 * 0.15
        : order === 'spots'
          ? Math.hypot((x - rw / 2) / rw, (y - rh / 2) / rh) * 1.15
          : order === 'bayer'
            ? ((((x / cell) & 1) * 2 + ((y / cell) & 1)) / 4) * 0.65 + r4 * 0.35
            : r4;

      const spawnT = Math.pow(r3, 0.8) * spawnBy * 0.72;
      const arriveT = Math.max(spawnT + 0.05, (arriveFrom + (arriveTo - arriveFrom) * orderRank) * 0.92);
      const u = clamp01((p - spawnT) / Math.max(0.05, arriveT - spawnT));
      if (u <= 0.001) continue;
      const uStepped = resolveMode === 'steps' ? Math.floor(u * 4) / 4 : u;
      const eased = uStepped < 0.5 ? 4 * uStepped * uStepped * uStepped : 1 - Math.pow(-2 * uStepped + 2, 3) / 2;

      const tcX = (x - rw / 2) * scaleX;
      const tcY = (y - rh / 2) * scaleY;

      if (isInplace) {
        const flicker = u < 0.92 ? (hash01(seed + Math.floor(t * 14) * 17.3) < 0.25 + 0.6 * u ? 1 : 0.15) : 1;
        const sz = gridStepX * (0.78 + 0.22 * eased);
        ctx.globalAlpha = a * flicker;
        if (shape === 'dot') {
          ctx.beginPath();
          ctx.arc(tcX + gridStepX / 2, tcY + gridStepY / 2, sz * 0.45, 0, TAU);
          ctx.fill();
        } else {
          ctx.fillRect(tcX, tcY, sz, sz);
        }
        continue;
      }

      // Swash curved flight: ctr = st + (tc - st)*u + perp(d)/|d| * bend * sin(pi * u)
      const stX = tcX + (r1 * w - w / 2 - tcX) * spreadXParam + wind * w * (0.45 + 0.45 * r1);
      const stY = tcY + (r2 * h - h / 2 - tcY) * spreadYParam;
      const dx = tcX - stX;
      const dy = tcY - stY;
      const dLen = Math.hypot(dx, dy) || 1;
      const bend = curlParam * dLen * (r5 - 0.5) * 2 * Math.sin(Math.PI * eased);

      let px = stX + dx * eased + (-dy / dLen) * bend;
      let py = stY + dy * eased + (dx / dLen) * bend;
      if (snap && eased < 0.96) {
        px = Math.round(px / gridStepX) * gridStepX;
        py = Math.round(py / gridStepY) * gridStepY;
      }
      const shrinkMul = 1 - shrink * 0.65 * Math.sin(Math.PI * eased);
      const sz = Math.max(1.5, gridStepX * shrinkMul * (0.55 + 0.45 * eased));

      ctx.globalAlpha = a * clamp01(eased * 1.45);
      if (shape === 'dot') {
        ctx.beginPath();
        ctx.arc(px + sz / 2, py + sz / 2, sz * 0.46, 0, TAU);
        ctx.fill();
      } else {
        ctx.fillRect(px, py, sz, sz);
      }

      // Extra flight dust particles (vanish upon arrival)
      if (extra > 0.3 && eased > 0.05 && eased < 0.88 && r5 < Math.min(0.6, extra * 0.25)) {
        ctx.globalAlpha = a * 0.45 * (1 - eased);
        ctx.fillRect(px + (r1 - 0.5) * gridStepX * 2, py + (r2 - 0.5) * gridStepY * 2, sz * 0.65, sz * 0.65);
      }
    }
  }
  ctx.restore();
}

function renderTransitionPreset(
  ctx: CanvasRenderingContext2D,
  presetId: string,
  text: string,
  font: string,
  color: string,
  w: number,
  h: number,
  t: number,
  duration: number,
  params: Record<string, ParamValue> | undefined,
): void {
  const rw = Math.min(280, Math.max(140, Math.round(w)));
  const rh = Math.min(200, Math.max(96, Math.round(h)));
  const scaleX = w / rw;
  const rasterFont = font.replace(/(\d+(?:\.\d+)?)px/, (_, n) => `${(parseFloat(n) / scaleX).toFixed(1)}px`);
  const pair = rasterizeText(text, rasterFont, color, rw, rh);
  if (!pair) return;
  const [srcCanvas] = pair;

  const mode = getParamStr(params, 'mode', 'in');
  const trDur = Math.max(0.1, getParamNum(params, 'duration', Math.min(1.2, duration)));
  const easing = getParamStr(params, 'easing', 'ease-in-out') as AnimatorEasing;
  const rawU = clamp01((t % Math.max(trDur * 1.45, 1.1)) / trDur);
  const p = evalAnimatorEasing(mode === 'out' ? 1 - rawU : rawU, easing);

  const dir = getParamStr(params, 'direction', presetId === 'tr-pixel-sort' ? 'up' : 'left');
  const scaleP = Math.max(0.02, getParamNum(params, 'scale', 0.18));
  const amount = clamp01(getParamNum(params, 'amount', 0.5));
  const variety = clamp01(getParamNum(params, 'variety', 0.6));
  const roughness = clamp01(getParamNum(params, 'roughness', 0.4));
  const softness = clamp01(getParamNum(params, 'softness', 0.2));
  const seed = Math.round(getParamNum(params, 'seed', 0));
  const wipeAlong = (u: number, v: number) =>
    dir === 'right' ? 1 - u : dir === 'up' ? 1 - v : dir === 'down' ? v : u;

  ctx.save();
  switch (presetId) {
    case 'tr-wipe': {
      ctx.beginPath();
      if (dir === 'right') ctx.rect(w / 2 - w * p, -h / 2, w * p, h);
      else if (dir === 'up') ctx.rect(-w / 2, h / 2 - h * p, w, h * p);
      else if (dir === 'down') ctx.rect(-w / 2, -h / 2, w, h * p);
      else ctx.rect(-w / 2, -h / 2, w * p, h);
      ctx.clip();
      ctx.drawImage(srcCanvas, -w / 2, -h / 2, w, h);
      break;
    }
    case 'tr-iris': {
      const r = Math.hypot(w, h) * 0.55 * p;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TAU);
      ctx.clip();
      ctx.drawImage(srcCanvas, -w / 2, -h / 2, w, h);
      break;
    }
    case 'tr-blink': {
      const blinks = Math.max(1, Math.round(getParamNum(params, 'blinks', 3)));
      const k = Math.floor(Math.min(p, 0.9999) * 2 * blinks);
      const on = (k & 1) === 1 || p >= 0.98;
      if (on) ctx.drawImage(srcCanvas, -w / 2, -h / 2, w, h);
      break;
    }
    case 'tr-rgb-split': {
      const off = Math.pow(1 - p, 2) * amount * Math.min(w, h) * 0.24;
      const dx = dir === 'left' ? -off : dir === 'right' ? off : 0;
      const dy = dir === 'up' ? -off : dir === 'down' ? off : 0;
      const m = smoothstep(0, 0.6, p);
      ctx.globalAlpha = 0.85 * m;
      ctx.globalCompositeOperation = 'lighter';
      ctx.filter = 'drop-shadow(0 0 0 #ff2b2b)';
      ctx.drawImage(srcCanvas, -w / 2 - dx, -h / 2 - dy, w, h);
      ctx.filter = 'drop-shadow(0 0 0 #2b6bff)';
      ctx.drawImage(srcCanvas, -w / 2 + dx, -h / 2 + dy, w, h);
      ctx.filter = 'none';
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = m;
      ctx.drawImage(srcCanvas, -w / 2, -h / 2, w, h);
      break;
    }
    case 'tr-glitch-slices':
    case 'tr-glitch-jitter': {
      const motion = getParamStr(params, 'motion', presetId === 'tr-glitch-jitter' ? 'jitter' : 'slide');
      const slices = Math.max(4, Math.min(28, Math.round(0.75 / Math.max(0.03, scaleP))));
      const sliceH = rh / slices;
      const outSliceH = h / slices;
      const step = Math.floor(p * 11);
      for (let i = 0; i < slices; i++) {
        const h1 = hash01(i * 11.3 + seed * 3.1 + (motion === 'jitter' ? step * 5.7 : 0));
        const laneP = clamp01((p - h1 * variety * 0.5) / Math.max(0.25, 1 - variety * 0.5));
        if (motion === 'jitter' && hash01(i * 29.1 + step * 13.7 + seed) >= laneP) continue;
        const shift = motion === 'jitter'
          ? (2 * h1 - 1) * amount * 0.3 * w * (1 - laneP)
          : Math.pow(1 - laneP, 2) * amount * 0.5 * w * (0.4 + 0.6 * h1) * (dir === 'right' ? 1 : -1);
        ctx.globalAlpha = smoothstep(0, 0.25, laneP);
        ctx.drawImage(
          srcCanvas,
          0, i * sliceH, rw, sliceH,
          -w / 2 + shift, -h / 2 + i * outSliceH, w, outSliceH,
        );
      }
      break;
    }
    case 'tr-stretch-in': {
      const sx = dir === 'up' || dir === 'down' ? 1 : 1 + (1 - p) * amount * 3.2;
      const sy = dir === 'up' || dir === 'down' ? 1 + (1 - p) * amount * 3.2 : Math.max(0.2, p);
      ctx.scale(sx, sy);
      ctx.globalAlpha = clamp01(p * 1.4);
      ctx.drawImage(srcCanvas, -w / 2, -h / 2, w, h);
      break;
    }
    case 'tr-pixel':
    case 'tr-pixel-wipe':
    case 'tr-grid':
    case 'tr-tiles':
    case 'tr-halftone':
    case 'tr-dissolve':
    case 'tr-luma-reveal':
    case 'tr-burn':
    case 'tr-glow-dots':
    case 'tr-glow-blocks':
    case 'tr-pixel-sort':
    case 'tr-morph': {
      const cols = Math.max(6, Math.min(26, Math.round(1.6 / Math.max(0.05, Math.sqrt(scaleP)))));
      const rows = Math.max(5, Math.round(cols * (rh / rw)));
      const cw = rw / cols;
      const ch = rh / rows;
      const ocw = w / cols;
      const och = h / rows;
      const pattern = getParamStr(params, 'pattern', 'wave');
      const order = getParamStr(params, 'order', 'bright');
      const hotCol = getParamStr(params, 'hotColor', '#ffd34d');
      const emberCol = getParamStr(params, 'emberColor', '#ff3b1a');
      const charCol = getParamStr(params, 'charColor', '#2a120a');
      const chromatic = clamp01(getParamNum(params, 'chromatic', 0.22));
      const glowCol = getParamStr(params, 'glowColor', presetId === 'tr-glow-blocks' ? '#d4ff3a' : '#24ff84');
      const softSpan = Math.max(0.18, 0.25 + softness * 0.45);

      for (let gy = 0; gy < rows; gy++) {
        for (let gx = 0; gx < cols; gx++) {
          const u = gx / Math.max(1, cols - 1);
          const v = gy / Math.max(1, rows - 1);
          const hVal = hash01(gx * 19.7 + gy * 37.3 + seed * 7.13);
          const along = wipeAlong(u, v);
          let thresh = hVal;
          if (presetId === 'tr-pixel-wipe' || presetId === 'tr-burn' || presetId === 'tr-glow-dots' || presetId === 'tr-glow-blocks' || presetId === 'tr-pixel-sort') {
            thresh = along * (1 - roughness * 0.55) + hVal * (roughness * 0.55);
          } else if (presetId === 'tr-grid') {
            thresh = pattern === 'checker' ? 0.5 * ((gx + gy) & 1) + 0.5 * along : along;
          } else if (presetId === 'tr-tiles') {
            thresh = along * (1 - variety) + hVal * variety;
          } else if (presetId === 'tr-luma-reveal') {
            thresh = order === 'dark' ? hVal : 1 - hVal;
          }

          const cellP = clamp01((p * (1 + softSpan) - thresh * (1 - softSpan * 0.35)) / softSpan);
          if (cellP <= 0.01) continue;

          const ox = -w / 2 + gx * ocw;
          const oy = -h / 2 + gy * och;

          if (presetId === 'tr-burn' && cellP < 0.82) {
            const rise = amount * 0.25 * h * (1 - cellP);
            const chromaOff = chromatic * 0.04 * w * (1 - smoothstep(0.8, 1, p));
            if (chromaOff > 0.5) {
              ctx.fillStyle = emberCol;
              ctx.globalAlpha = 0.55;
              ctx.fillRect(ox - chromaOff, oy - rise, ocw + 0.5, och + 0.5);
              ctx.fillStyle = hotCol;
              ctx.fillRect(ox + chromaOff, oy - rise, ocw + 0.5, och + 0.5);
            }
            ctx.fillStyle = cellP < 0.3 ? charCol : cellP < 0.58 ? emberCol : hotCol;
            ctx.globalAlpha = 0.92;
            ctx.fillRect(ox, oy - rise, ocw + 0.5, och + 0.5);
          } else if (presetId === 'tr-glow-dots' && cellP < 0.85) {
            ctx.fillStyle = glowCol;
            ctx.shadowColor = glowCol;
            ctx.shadowBlur = 10 * amount;
            ctx.globalAlpha = cellP;
            ctx.beginPath();
            ctx.arc(ox + ocw / 2, oy + och / 2, Math.min(ocw, och) * 0.42 * (1 - 0.5 * variety * hVal) * cellP, 0, TAU);
            ctx.fill();
            ctx.shadowBlur = 0;
          } else if (presetId === 'tr-glow-blocks' && cellP < 0.85) {
            ctx.fillStyle = glowCol;
            ctx.globalAlpha = (0.65 + 0.35 * amount) * cellP;
            ctx.fillRect(ox + 1, oy + 1, Math.max(1, ocw - 2), Math.max(1, och - 2));
          } else if (presetId === 'tr-halftone') {
            ctx.save();
            ctx.beginPath();
            ctx.arc(ox + ocw / 2, oy + och / 2, Math.hypot(ocw, och) * 0.55 * cellP, 0, TAU);
            ctx.clip();
            ctx.drawImage(srcCanvas, gx * cw, gy * ch, cw, ch, ox, oy, ocw, och);
            ctx.restore();
          } else if (presetId === 'tr-pixel-sort') {
            const streak = (1 - cellP) * amount * h * 0.35 * (dir === 'down' ? -1 : 1);
            ctx.globalAlpha = cellP;
            ctx.drawImage(srcCanvas, gx * cw, gy * ch, cw, ch, ox, oy - streak, ocw, och + Math.abs(streak));
          } else if (presetId === 'tr-morph') {
            const waveX = Math.sin(v * 8 + t * 4 + seed) * (1 - p) * amount * 18;
            const waveY = Math.cos(u * 8 + t * 4 + seed) * (1 - p) * amount * 14;
            ctx.globalAlpha = cellP;
            ctx.drawImage(srcCanvas, gx * cw, gy * ch, cw, ch, ox + waveX, oy + waveY, ocw, och);
          } else if (presetId === 'tr-tiles') {
            ctx.save();
            ctx.translate(ox + ocw / 2, oy + och / 2);
            ctx.rotate((1 - cellP) * amount * (Math.PI / 4) * ((gx + gy) % 2 === 0 ? 1 : -1));
            ctx.scale(cellP, cellP);
            ctx.drawImage(srcCanvas, gx * cw, gy * ch, cw, ch, -ocw / 2, -och / 2, ocw, och);
            ctx.restore();
          } else {
            ctx.globalAlpha = cellP;
            ctx.drawImage(srcCanvas, gx * cw, gy * ch, cw, ch, ox, oy, ocw, och);
          }
        }
      }
      break;
    }
    default:
      ctx.globalAlpha = p;
      ctx.drawImage(srcCanvas, -w / 2, -h / 2, w, h);
      break;
  }
  ctx.restore();
}

function render3DPreset(
  ctx: CanvasRenderingContext2D,
  presetId: string,
  text: string,
  fontSize: number,
  fontFamily: string,
  weight: number,
  color: string,
  w: number,
  h: number,
  t: number,
  params: Record<string, ParamValue> | undefined,
): void {
  // Primary: true Three.js WebGL 3D textured/shaded mesh renderer matching Swash 3D GIFs
  const sw3d = getSwash3DModule();
  if (sw3d?.renderSwash3DWebGL(ctx, presetId, text, fontSize, fontFamily, weight, color, w, h, t, params)) {
    return;
  }
  const speed = getParamNum(params, 'speed', 0.22);
  const phase = getParamNum(params, 'phase', 0);
  const tiltX = (getParamNum(params, 'tiltX', 18) * Math.PI) / 180;
  const tiltY = (getParamNum(params, 'tiltY', 0) * Math.PI) / 180;
  const tiltZ = (getParamNum(params, 'tiltZ', 0) * Math.PI) / 180;
  const perspective = clamp01(getParamNum(params, 'perspective', 0.6));
  const depthTint = clamp01(getParamNum(params, 'depthTint', 0.55));
  const depthTintCol = getParamStr(params, 'depthTintColor', '#000000');
  const backside = getParamStr(params, 'backside', 'show');
  const rawRepeats = Math.round(getParamNum(params, 'repeats', 0));
  const minSide = Math.min(w, h);
  const rot = (phase + t * speed) * TAU;
  const rawLines = (text.trim() || 'KINETIC').split('\n').map((s) => s.trim().toUpperCase()).filter(Boolean);
  const cleanText = rawLines[0] || 'KINETIC';

  // Exact Swash ZXY Euler tilt matrix Rz(tiltZ) * Rx(tiltX) * Ry(tiltY)
  const cx = Math.cos(tiltX), sxT = Math.sin(tiltX);
  const cy = Math.cos(tiltY), syT = Math.sin(tiltY);
  const cz = Math.cos(tiltZ), szT = Math.sin(tiltZ);
  const applyTilt = (px: number, py: number, pz: number): [number, number, number] => {
    const x1 = px * cy + pz * syT;
    const y1 = py;
    const z1 = -px * syT + pz * cy;
    const x2 = x1;
    const y2 = y1 * cx - z1 * sxT;
    const z2 = y1 * sxT + z1 * cx;
    return [x2 * cz - y2 * szT, x2 * szT + y2 * cz, z2];
  };

  // Exact Swash camera FOV: fov = 5 + 55 * clamp(perspective, 0, 1)
  const fovDeg = 5 + 55 * perspective;
  const camDist = minSide / (2 * Math.tan((fovDeg * Math.PI) / 360));
  const project = (px: number, py: number, pz: number) => {
    const [tx, ty, tz] = applyTilt(px, py, pz);
    const pScale = camDist / Math.max(camDist * 0.25, camDist - tz);
    return { x: tx * pScale, y: ty * pScale, z: tz, pScale };
  };

  // Deterministic Swash hash for stack jitter & sheet value noise
  const swashHash = (a: number, b: number): number => {
    const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  };
  const swashNoise2D = (x: number, y: number): number => {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const a = swashHash(ix, iy);
    const b = swashHash(ix + 1, iy);
    const c = swashHash(ix, iy + 1);
    const d = swashHash(ix + 1, iy + 1);
    return (a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy) * 2 - 1;
  };
  // Swash eased step function (for Bricks step90/step180 & Cube step/tumble)
  const swashStepAngle = (time: number, period: number, hold: number, slots: number): number => {
    const p = Math.max(0.2, period);
    const u = time / p;
    const idx = Math.floor(u);
    const f = u - idx;
    const moveSpan = Math.max(0.05, 1 - clamp01(hold));
    const m = clamp01(f / moveSpan);
    const eased = m < 0.5 ? 2 * m * m : 1 - Math.pow(-2 * m + 2, 2) / 2;
    return ((idx + eased) / slots) * TAU;
  };

  interface Glyph3D {
    ch: string;
    x: number;
    y: number;
    z: number;
    rotZ: number;
    sx: number;
    sy: number;
    scale: number;
    front: boolean;
    col: string;
    bgCol?: string;
    bgW?: number;
    bgH?: number;
    borderCol?: string;
    borderW?: number;
    shadeOverride?: number; // 0..1 depth/facet shade mask
  }

  const items: Glyph3D[] = [];
  const rad = minSide * 0.3;

  if (presetId === '3d-text-tunnel') {
    // Swash `tunnel` (uWrap.x == 12): square tube perimeter P = 8*Rw, 4 walls + zTunnel scroll
    const rings = Math.min(24, Math.max(4, rawRepeats || 8));
    const copies = Math.max(1, Math.min(12, Math.round(getParamNum(params, 'tunnelCopies', 1))));
    const spacing = Math.max(0.4, getParamNum(params, 'tunnelSpacing', 1));
    const alongSpeed = getParamNum(params, 'tunnelAlongSpeed', 0.12);
    const rowOff = getParamNum(params, 'tunnelRowOffset', 0.08);
    const str = `${cleanText}  `.repeat(copies);
    const halfBox = minSide * 0.36;
    const depthSpan = minSide * 0.95 * Math.min(1.6, 0.7 + spacing * 0.3);
    for (let r = 0; r < rings; r++) {
      const zFrac = frac(r / rings + t * speed * 0.55);
      const z3 = (zFrac - 0.5) * depthSpan;
      for (let i = 0; i < str.length; i++) {
        const s = frac(i / str.length + t * alongSpeed + r * rowOff) * 4;
        let wx = 0, wy = 0, rz = 0;
        if (s < 1) { wx = -halfBox + s * 2 * halfBox; wy = -halfBox; rz = 0; }
        else if (s < 2) { wx = halfBox; wy = -halfBox + (s - 1) * 2 * halfBox; rz = Math.PI / 2; }
        else if (s < 3) { wx = halfBox - (s - 2) * 2 * halfBox; wy = halfBox; rz = Math.PI; }
        else { wx = -halfBox; wy = halfBox - (s - 3) * 2 * halfBox; rz = -Math.PI / 2; }
        const pr = project(wx, wy, z3);
        const ktDepth = Math.max(-1, Math.min(1, (2 * z3) / Math.max(1, depthSpan)));
        const ktNear = clamp01(ktDepth * 0.5 + 0.5);
        items.push({
          ch: str[i], x: pr.x, y: pr.y, z: pr.z, rotZ: rz, sx: 1, sy: 1,
          scale: 0.52 * pr.pScale, front: true, col: color,
          shadeOverride: depthTint * (1 - ktNear),
        });
      }
    }
  } else if (presetId === '3d-twin-rings') {
    // Swash `rings2` (uWrap.x == 5): two counter-rotating crossed rings with crossAngle & ringGap
    const crossRad = (getParamNum(params, 'crossAngle', 35) * Math.PI) / 180;
    const gap = getParamNum(params, 'ringGap', 0) * rad;
    const rep = Math.max(1, Math.min(6, rawRepeats || 2));
    const barOn = Boolean(params?.barEnabled);
    const barFace = getParamStr(params, 'barFace', '#111111');
    const str = `${cleanText}  `.repeat(rep);
    for (const sign of [-1, 1]) {
      for (let i = 0; i < str.length; i++) {
        const a = (i / str.length) * TAU + rot * sign;
        const x0 = Math.sin(a) * rad;
        const z0 = Math.cos(a) * rad;
        const ang = sign * crossRad;
        const rx = x0 * Math.cos(ang) - sign * gap;
        const ry = x0 * Math.sin(ang);
        const pr = project(rx, ry, z0 - sign * 0.25 * rad);
        items.push({
          ch: str[i], x: pr.x, y: pr.y, z: pr.z, rotZ: ang,
          sx: Math.max(0.22, Math.abs(Math.cos(a))), sy: 1,
          scale: 0.68 * pr.pScale, front: Math.cos(a) >= 0, col: color,
          bgCol: barOn ? barFace : undefined, bgW: fontSize * 0.68, bgH: fontSize * 1.05,
        });
      }
    }
  } else if (presetId === '3d-m-bius' || presetId === '3d-ring-tilt') {
    // Swash `ring` (uWrap.x == 1) with optional Bar + twist/roll (odd twist => 2-loop Möbius)
    const isMobiusPreset = presetId === '3d-m-bius';
    const rep = Math.max(1, Math.min(8, rawRepeats || 2));
    const barOn = params?.barEnabled !== undefined ? Boolean(params.barEnabled) : isMobiusPreset;
    const barFace = getParamStr(params, 'barFace', isMobiusPreset ? '#f04822' : '#111111');
    const barInner = getParamStr(params, 'barInner', isMobiusPreset ? '#2a2a30' : '#f2f0ea');
    const barTwist = getParamNum(params, 'barTwist', isMobiusPreset ? 1 : 0);
    const barRoll = getParamNum(params, 'barRoll', isMobiusPreset ? 0.15 : 0);
    const isMobius = barOn && Math.round(barTwist) % 2 === 1;
    const str = `${cleanText} • `.repeat(isMobius ? rep * 2 : rep);
    for (let i = 0; i < str.length; i++) {
      const loopFrac = i / str.length;
      const a = loopFrac * TAU * (isMobius ? 2 : 1) + rot;
      const twistAng = (barTwist * 0.5) * a + barRoll * t * TAU;
      const x0 = Math.sin(a) * rad;
      const y0 = barOn ? Math.sin(twistAng) * rad * 0.28 : 0;
      const z0 = Math.cos(a) * rad;
      const pr = project(x0, y0, z0);
      const isOuter = Math.cos(a) >= 0;
      const onInnerLoop = isMobius && loopFrac >= 0.5;
      items.push({
        ch: str[i], x: pr.x, y: pr.y, z: pr.z,
        rotZ: barOn ? Math.cos(twistAng) * 0.3 : 0,
        sx: Math.max(0.22, Math.abs(Math.cos(a))),
        sy: barOn ? Math.max(0.32, Math.abs(Math.cos(twistAng))) : 1,
        scale: (barOn ? 0.68 : 0.75) * pr.pScale,
        front: isOuter,
        col: barOn ? (onInnerLoop ? '#ffffff' : isOuter ? '#111111' : '#ffffff') : color,
        bgCol: barOn ? (onInnerLoop ? barInner : isOuter ? barFace : barInner) : undefined,
        bgW: fontSize * 0.68, bgH: fontSize * 1.12,
      });
    }
  } else if (presetId === '3d-twisted-bar') {
    // Swash `twistbar` (uWrap.x == 13): 4 prism faces with exact Swash yP default palette + twist + aspect + run speed
    const faceCols = [
      { bg: getParamStr(params, 'face1Fill', '#ffe600'), fg: getParamStr(params, 'face1Text', '#1a2bff') },
      { bg: getParamStr(params, 'face2Fill', '#6a2bd9'), fg: getParamStr(params, 'face2Text', '#20f0ff') },
      { bg: getParamStr(params, 'face3Fill', '#1ee83a'), fg: getParamStr(params, 'face3Text', '#ff2bd6') },
      { bg: getParamStr(params, 'face4Fill', '#e0302a'), fg: getParamStr(params, 'face4Text', '#20f0ff') },
    ];
    const barTwist = getParamNum(params, 'barTwist', 1.5);
    const aspect = Math.max(0.02, Math.min(1, getParamNum(params, 'twistbarAspect', 1)));
    const barPad = getParamNum(params, 'barPad', 0.15);
    const runSpeed = getParamNum(params, 'twistbarRun', 0.12);
    const rep = Math.max(1, Math.min(6, rawRepeats || 4));
    const str = `${cleanText} `.repeat(rep);
    const halfLen = minSide * 0.38;
    const faceW = fontSize * (0.95 + barPad * 0.4);
    const faceT = faceW * aspect;
    for (let i = 0; i < str.length; i++) {
      const uNorm = frac(i / str.length + t * runSpeed) - 0.5; // [-0.5, 0.5]
      const yPos = uNorm * halfLen * 2;
      const alpha = barTwist * Math.PI * uNorm + rot;
      // Render visible prism faces around the cross-section
      for (let f = 0; f < 4; f++) {
        const fa = alpha + (f * Math.PI) / 2;
        const nz = Math.cos(fa);
        if (nz <= 0.05) continue;
        const nx = Math.sin(fa);
        const offsetR = (f % 2 === 0 ? faceT : faceW) * 0.5;
        const pr = project(nx * offsetR, yPos, nz * offsetR);
        items.push({
          ch: str[i], x: pr.x, y: pr.y, z: pr.z,
          rotZ: nx * 0.18,
          sx: Math.max(0.28, nz), sy: 1,
          scale: 0.72 * pr.pScale, front: true,
          col: faceCols[f].fg, bgCol: faceCols[f].bg,
          bgW: (f % 2 === 0 ? faceW : faceT) * 0.95, bgH: fontSize * (0.85 + barPad * 0.25),
        });
      }
    }
  } else if (presetId === '3d-bricks') {
    // Swash `stack` (uWrap.x == 16): per-line 3D slabs with seeded jitter & step90/step180/spin motion
    const widthMode = getParamStr(params, 'stackWidthMode', 'uniform');
    const depthRatio = getParamNum(params, 'stackDepth', 0.55);
    const gap = getParamNum(params, 'stackGap', 0);
    const padX = getParamNum(params, 'stackPadX', 0.3);
    const padY = getParamNum(params, 'stackPadY', 0.1);
    const motion = getParamStr(params, 'stackMotion', 'step90');
    const period = getParamNum(params, 'stackPeriod', 2.2);
    const hold = getParamNum(params, 'stackHold', 0.45);
    const stagger = getParamNum(params, 'stackStagger', 0.12);
    const alternate = params?.stackAlternate !== false;
    const sideText = params?.stackSideText !== false;
    const tiltJitter = (getParamNum(params, 'stackTiltJitter', 2.5) * Math.PI) / 180;
    const rotJitter = (getParamNum(params, 'stackRotJitter', 6) * Math.PI) / 180;
    const offsetJitter = getParamNum(params, 'stackOffsetJitter', 0.04);
    const seed = Math.round(getParamNum(params, 'stackSeed', 7));
    const frontCol = getParamStr(params, 'stackFrontCol', '#e04a26');
    const sideCol = getParamStr(params, 'stackSideCol', '#4b5fdc');

    const lines = rawLines.length >= 2 ? rawLines : [cleanText, 'TYPE', 'MOTION'];
    const slabH = fontSize * (1 + padY * 1.4);
    const stepY = slabH * (1 + gap);
    const maxChars = Math.max(...lines.map((l) => l.length), 4);
    const uniformW = Math.min(minSide * 0.72, maxChars * fontSize * 0.56 + padX * fontSize * 1.4);

    for (let i = 0; i < lines.length; i++) {
      const word = lines[i];
      const slabW = widthMode === 'word'
        ? Math.min(minSide * 0.72, Math.max(fontSize * 1.8, word.length * fontSize * 0.56 + padX * fontSize * 1.4))
        : uniformW;
      const slabD = slabW * depthRatio;
      const y0 = (i - (lines.length - 1) / 2) * stepY;

      // Seeded deterministic jitter matching Swash Af salts
      const jOffX = (swashHash(seed + i, 5745665) * 2 - 1) * offsetJitter * uniformW;
      const jOffZ = (swashHash(seed + i, 5745666) * 2 - 1) * offsetJitter * uniformW;
      const jTilt = (swashHash(seed + i, 5745667) * 2 - 1) * tiltJitter;
      const jRot = (swashHash(seed + i, 5745669) * 2 - 1) * rotJitter;

      const dir = alternate && i % 2 === 1 ? -1 : 1;
      const sTime = t - i * stagger;
      const animAng = motion === 'spin'
        ? (sTime / Math.max(0.2, period)) * TAU * dir
        : swashStepAngle(sTime, period, hold, motion === 'step180' ? 2 : 4) * dir;
      const yaw = animAng + jRot;

      // 4 side faces of the brick slab (0: front, 1: right, 2: back, 3: left)
      for (let f = 0; f < 4; f++) {
        const fa = yaw + (f * Math.PI) / 2;
        const nx = Math.sin(fa);
        const nz = Math.cos(fa);
        if (nz <= 0.04) continue;
        const isFrontBack = f % 2 === 0;
        const faceW = isFrontBack ? slabW : slabD;
        const apothem = (isFrontBack ? slabD : slabW) * 0.5;
        const pr = project(jOffX + nx * apothem, y0, jOffZ + nz * apothem);
        items.push({
          ch: isFrontBack || sideText ? word : '',
          x: pr.x, y: pr.y, z: pr.z, rotZ: jTilt,
          sx: Math.max(0.18, nz), sy: 1,
          scale: 0.72 * pr.pScale, front: true,
          col: '#ffffff', bgCol: isFrontBack ? frontCol : sideCol,
          bgW: faceW, bgH: slabH,
        });
      }
    }
  } else if (presetId === '3d-torus') {
    // Swash `torus` (uWrap.x == 14): phi = p2.x/Rw + rot, psi = row/torusRows*TAU + torusAround*t*TAU + offset
    const copies = Math.max(1, Math.min(12, rawRepeats || 4));
    const rows = Math.max(1, Math.min(5, Math.round(getParamNum(params, 'torusRows', 3))));
    const tubeRatio = clamp01(getParamNum(params, 'torusTube', 0.4));
    const tube = Math.max(0.15, Math.min(0.8, tubeRatio)) * rad;
    const around = getParamNum(params, 'torusAround', 0.15);
    const offsetRad = (getParamNum(params, 'torusOffset', 0) * Math.PI) / 180;
    const fillOn = params?.torusFill !== false;
    const fillCol = getParamStr(params, 'torusFillColor', '#e04a26');
    const str = `${cleanText} `.repeat(Math.min(4, copies));
    for (let band = 0; band < rows; band++) {
      const psi = (band / rows) * TAU + around * t * TAU + offsetRad;
      for (let i = 0; i < str.length; i++) {
        const phi = (i / str.length) * TAU + rot;
        const rBig = rad + tube * Math.cos(psi);
        const px = rBig * Math.sin(phi);
        const py = tube * Math.sin(psi);
        const pz = rBig * Math.cos(phi);
        const pr = project(px, py, pz);
        const ktDepth = Math.max(-1, Math.min(1, pz / Math.max(1, rad + tube)));
        const ktNear = clamp01(ktDepth * 0.5 + 0.5);
        items.push({
          ch: str[i], x: pr.x, y: pr.y, z: pr.z, rotZ: 0,
          sx: Math.max(0.24, Math.abs(Math.cos(phi))),
          sy: Math.max(0.28, Math.abs(Math.cos(psi))),
          scale: 0.54 * pr.pScale, front: Math.cos(phi) >= 0,
          col: fillOn ? '#ffffff' : color,
          bgCol: fillOn ? fillCol : undefined, bgW: fontSize * 0.62, bgH: fontSize * 0.85,
          shadeOverride: depthTint * (1 - ktNear),
        });
      }
    }
  } else if (presetId === '3d-hole') {
    // Swash `funnel` (uWrap.x == 15): exponential radial profile rho(q) = throat + (rim - throat) * exp(-q / bend)
    const rim = getParamNum(params, 'funnelRim', 0.93);
    const throat = getParamNum(params, 'funnelThroat', 0.22);
    const bend = Math.max(0.5, getParamNum(params, 'funnelBend', 5));
    const spin = getParamNum(params, 'tunnelAlongSpeed', 0);
    const copies = Math.max(1, Math.min(12, Math.round(getParamNum(params, 'tunnelCopies', 5))));
    const rings = Math.min(20, Math.max(4, rawRepeats || 8));
    const fillOn = Boolean(params?.funnelFill);
    const fillCol = getParamStr(params, 'funnelFillColor', '#111111');
    const str = `${cleanText} • `.repeat(Math.min(4, copies));
    for (let r = 0; r < rings; r++) {
      const q = frac(r / rings + t * speed * 0.5) * rings;
      const rho = throat + (rim - throat) * Math.exp(-q / Math.max(0.5, bend * 0.35));
      const ringR = minSide * 0.45 * rho;
      const z3 = (0.5 - q / rings) * minSide * 0.92;
      const ktDepth = Math.max(-1, Math.min(1, 1 - (2 * q) / Math.max(1, rings)));
      const ktNear = clamp01(ktDepth * 0.5 + 0.5);
      for (let i = 0; i < str.length; i++) {
        const theta = (i / str.length) * TAU + spin * t * TAU;
        const pr = project(Math.sin(theta) * ringR, Math.cos(theta) * ringR, z3);
        items.push({
          ch: str[i], x: pr.x, y: pr.y, z: pr.z, rotZ: -theta, sx: 1, sy: 1,
          scale: (0.26 + 0.52 * rho) * pr.pScale, front: true, col: color,
          bgCol: fillOn ? fillCol : undefined, bgW: fontSize * 0.65, bgH: fontSize * 0.9,
          shadeOverride: depthTint * (1 - ktNear),
        });
      }
    }
  } else if (presetId === '3d-cylinder') {
    // Swash `cylinder` (uWrap.x == 3): horizontal cylinder axis along X
    const rows = Math.min(14, Math.max(4, rawRepeats || 6));
    const barOn = Boolean(params?.barEnabled);
    const barFace = getParamStr(params, 'barFace', '#111111');
    for (let r = 0; r < rows; r++) {
      const a = (r / rows) * TAU + rot;
      const y0 = Math.sin(a) * rad * 0.9;
      const z0 = Math.cos(a) * rad;
      for (let i = 0; i < cleanText.length; i++) {
        const u = (i - (cleanText.length - 1) / 2) / Math.max(1, cleanText.length);
        const pr = project(u * minSide * 0.72, y0, z0);
        items.push({
          ch: cleanText[i], x: pr.x, y: pr.y, z: pr.z, rotZ: 0,
          sx: 1, sy: Math.max(0.18, Math.abs(Math.cos(a))),
          scale: 0.78 * pr.pScale, front: Math.cos(a) >= 0, col: color,
          bgCol: barOn ? barFace : undefined, bgW: fontSize * 0.72, bgH: fontSize * 0.95,
        });
      }
    }
  } else if (presetId === '3d-sphere-axis') {
    // Swash `sphere` (uWrap.x == 2): Spiral, Rings, and Meridians layouts with exact latMax
    const layout = getParamStr(params, 'sphereLayout', 'spiral');
    const latMax = (Math.max(20, Math.min(85, getParamNum(params, 'sphereLatMaxDeg', 70))) * Math.PI) / 180;
    const latSpan = 2 * latMax;
    const drift = getParamNum(params, 'sphereDrift', 0);
    const bandsParam = Math.round(getParamNum(params, 'sphereBands', 0));
    const rep = Math.max(1, Math.min(8, rawRepeats || 4));
    if (layout === 'meridians') {
      const nBands = bandsParam > 0 ? Math.min(24, bandsParam) : 6;
      const str = `${cleanText} `;
      for (let b = 0; b < nBands; b++) {
        const lon = (b / nBands) * TAU + rot;
        for (let i = 0; i < str.length; i++) {
          const s = frac(i / str.length + t * drift * 0.35);
          const lat = latMax - s * latSpan;
          const pr = project(Math.cos(lat) * Math.sin(lon) * rad, Math.sin(lat) * rad, Math.cos(lat) * Math.cos(lon) * rad);
          items.push({
            ch: str[i], x: pr.x, y: pr.y, z: pr.z, rotZ: Math.PI / 2,
            sx: Math.max(0.22, Math.abs(Math.cos(lon))), sy: 1,
            scale: 0.62 * pr.pScale, front: Math.cos(lon) >= 0, col: color,
          });
        }
      }
    } else if (layout === 'rings') {
      const nBands = bandsParam > 0 ? Math.min(16, bandsParam) : 5;
      const str = `${cleanText} `.repeat(2);
      for (let b = 0; b < nBands; b++) {
        const lat = latMax - ((b + 0.5) / nBands) * latSpan;
        const bandR = Math.cos(lat) * rad;
        for (let i = 0; i < str.length; i++) {
          const lon = (i / str.length) * TAU + rot;
          const pr = project(Math.sin(lon) * bandR, Math.sin(lat) * rad, Math.cos(lon) * bandR);
          items.push({
            ch: str[i], x: pr.x, y: pr.y, z: pr.z, rotZ: 0,
            sx: Math.max(0.22, Math.abs(Math.cos(lon))), sy: 1,
            scale: 0.64 * pr.pScale, front: Math.cos(lon) >= 0, col: color,
          });
        }
      }
    } else {
      // Spiral (default)
      const str = `${cleanText} • `.repeat(rep);
      const turns = Math.max(2, Math.min(6, rep));
      for (let i = 0; i < str.length; i++) {
        const s = i / Math.max(1, str.length - 1);
        const lat = latMax - s * latSpan;
        const lon = s * turns * TAU + rot;
        const pr = project(Math.cos(lat) * Math.sin(lon) * rad, Math.sin(lat) * rad, Math.cos(lat) * Math.cos(lon) * rad);
        items.push({
          ch: str[i], x: pr.x, y: pr.y, z: pr.z, rotZ: 0,
          sx: Math.max(0.22, Math.abs(Math.cos(lon))), sy: 1,
          scale: 0.64 * pr.pScale, front: Math.cos(lon) >= 0, col: color,
        });
      }
    }
  } else if (presetId === '3d-helix') {
    // Swash `helix` (uWrap.x == 6) with optional Bar & twist
    const rep = Math.max(1, Math.min(6, rawRepeats || 3));
    const barOn = Boolean(params?.barEnabled);
    const barFace = getParamStr(params, 'barFace', '#111111');
    const barTwist = getParamNum(params, 'barTwist', 0);
    const str = `${cleanText} • `.repeat(rep);
    for (let i = 0; i < str.length; i++) {
      const u = i / Math.max(1, str.length - 1);
      const a = u * TAU * 1.6 + rot;
      const pr = project(Math.sin(a) * rad, (u - 0.5) * minSide * 0.72, Math.cos(a) * rad);
      items.push({
        ch: str[i], x: pr.x, y: pr.y, z: pr.z,
        rotZ: 0.14 + barTwist * 0.12 * Math.sin(a),
        sx: Math.max(0.22, Math.abs(Math.cos(a))), sy: 1,
        scale: 0.7 * pr.pScale, front: Math.cos(a) >= 0, col: color,
        bgCol: barOn ? barFace : undefined, bgW: fontSize * 0.68, bgH: fontSize * 0.95,
      });
    }
  } else if (presetId === '3d-poster' || presetId === '3d-belt' || presetId === '3d-tiles' || presetId === '3d-room') {
    // Swash `cube` (uWrap.x == 4): N-gon prism, line/word/whole/belt/tiles, checker/solid/faces/none, frame, insideView, step/tumble/spin
    const content = getParamStr(params, 'cubeContent', presetId === '3d-belt' ? 'belt' : presetId === '3d-tiles' ? 'tiles' : 'line');
    const body = getParamStr(params, 'cubeBody', presetId === '3d-belt' ? 'solid' : 'checker');
    const frameW = getParamNum(params, 'cubeFrame', 0.035);
    const shadeAmt = clamp01(getParamNum(params, 'cubeShade', 0.15));
    const sides = Math.max(3, Math.min(8, Math.round(getParamNum(params, 'cubeSides', 4))));
    const heightMul = Math.max(0.25, Math.min(4, getParamNum(params, 'cubeHeight', presetId === '3d-belt' ? 0.55 : 1)));
    const depthMul = sides === 4 ? Math.max(0.1, Math.min(4, getParamNum(params, 'cubeDepth', 1))) : 1;
    const skew = getParamNum(params, 'cubeSkew', 0);
    const insideView = params?.cubeInsideView !== undefined ? Boolean(params.cubeInsideView) : presetId === '3d-room';
    const motion = getParamStr(params, 'cubeMotion', presetId === '3d-poster' ? 'step' : 'spin');
    const period = getParamNum(params, 'cubePeriod', 1.6);
    const hold = getParamNum(params, 'cubeHold', 0.45);
    const flow = getParamNum(params, 'cubeFlow', 0.15);
    const tileRows = Math.max(1, Math.min(8, Math.round(getParamNum(params, 'cubeRows', 4))));
    const alternate = params?.cubeAlternate !== false;

    const facePalette = [
      { bg: '#ffffff', fg: '#0a0a0a' },
      { bg: '#0a0a0a', fg: '#ffffff' },
      { bg: '#facc15', fg: '#0a0a0a' },
      { bg: '#e04a26', fg: '#ffffff' },
      { bg: '#3b82f6', fg: '#ffffff' },
      { bg: '#22c55e', fg: '#0a0a0a' },
    ];
    const animYaw = motion === 'none'
      ? 0
      : motion === 'spin'
        ? rot
        : swashStepAngle(t, period, hold, motion === 'tumble' ? 6 : sides);

    const apothem = minSide * (insideView ? 0.34 : 0.24);
    const faceW = (2 * apothem * Math.tan(Math.PI / sides));
    const faceH = minSide * 0.42 * Math.min(1.4, heightMul);
    const words = cleanText.split(/\s+/).filter(Boolean);

    for (let f = 0; f < sides; f++) {
      const ang = (f / sides) * TAU + animYaw;
      const nx = Math.sin(ang);
      const nz = Math.cos(ang);
      const visible = insideView ? nz < 0.25 : nz > -0.1;
      if (!visible) continue;
      // Swash cube directional lighting: dot(N, vec3(0.34763, 0.49662, 0.79459))
      const [tnx, tny, tnz] = applyTilt(nx, 0, nz);
      const nLen = Math.hypot(tnx, tny, tnz) || 1;
      const dotL = Math.abs((tnx * 0.34763 + tny * 0.49662 + tnz * 0.79459) / nLen);
      const shadeMask = shadeAmt * clamp01(0.6 - 0.7 * dotL);

      const pal = body === 'none'
        ? { bg: undefined, fg: color }
        : body === 'solid'
          ? { bg: '#f4f4f6', fg: '#0a0a0a' }
          : body === 'faces'
            ? facePalette[f % facePalette.length]
            : facePalette[f % 2]; // checker

      const dAp = sides === 4 && f % 2 === 1 ? apothem * depthMul : apothem;
      const pr = project(nx * dAp + skew * faceH * 0.35, 0, nz * dAp);
      const faceScaleX = Math.max(0.22, Math.abs(nz));

      if (content === 'tiles' || content === 'belt') {
        const rCount = content === 'tiles' ? tileRows : 1;
        const rowH = faceH / rCount;
        const str = `${cleanText} • `.repeat(Math.max(1, Math.min(4, rawRepeats || 2)));
        for (let r = 0; r < rCount; r++) {
          const ry = (r - (rCount - 1) / 2) * rowH;
          const dir = alternate && r % 2 === 1 ? -1 : 1;
          const scroll = frac(t * flow * dir + f * 0.25);
          const shift = Math.floor(scroll * str.length);
          const label = (str.slice(shift) + str.slice(0, shift)).slice(0, Math.max(6, cleanText.length + 2));
          const tilePal = body === 'checker' ? facePalette[(f + r) % 2] : pal;
          const prR = project(nx * dAp + skew * ry * 0.4, ry, nz * dAp);
          items.push({
            ch: label, x: prR.x, y: prR.y, z: prR.z, rotZ: 0,
            sx: faceScaleX, sy: 1,
            scale: (content === 'tiles' ? Math.max(0.32, 0.78 / Math.sqrt(rCount)) : 0.65) * prR.pScale,
            front: true, col: tilePal.fg, bgCol: tilePal.bg,
            bgW: faceW / Math.max(0.3, faceScaleX) * faceScaleX, bgH: rowH,
            borderCol: frameW > 0 ? tilePal.fg : undefined,
            borderW: frameW > 0 ? Math.max(1, frameW * minSide * 0.12) : 0,
            shadeOverride: shadeMask,
          });
        }
      } else {
        const label = content === 'word'
          ? words[f % Math.max(1, words.length)]
          : content === 'line'
            ? rawLines[f % rawLines.length]
            : cleanText;
        items.push({
          ch: label, x: pr.x, y: pr.y, z: pr.z, rotZ: 0,
          sx: faceScaleX, sy: 1, scale: 0.72 * pr.pScale, front: true,
          col: pal.fg, bgCol: pal.bg, bgW: faceW, bgH: faceH,
          borderCol: frameW > 0 ? pal.fg : undefined,
          borderW: frameW > 0 ? Math.max(1, frameW * minSide * 0.12) : 0,
          shadeOverride: shadeMask,
        });
      }
    }
  } else if (
    presetId === '3d-banner' || presetId === '3d-a-twist' || presetId === '3d-next-wave'
    || presetId === '3d-cloth' || presetId === '3d-ribbon' || presetId === '3d-terrace' || presetId === '3d-tangle'
  ) {
    // Swash `sheet` (uWrap.x == 17): exact Ove(u)/kve(v) forms, wave shapes (sine/zigzag/steps), patterns, noise, gradient, facet shading
    const form = getParamStr(params, 'sheetForm', 'sheet');
    const rows = Math.max(1, Math.min(12, Math.round(getParamNum(params, 'sheetRows', 6))));
    const rep = Math.max(1, Math.min(4, rawRepeats || 2));
    const flow = getParamNum(params, 'sheetFlow', 0.12);
    const alternate = params?.sheetAlternate !== false;
    const rowGap = clamp01(getParamNum(params, 'sheetRowGap', 0));
    const turns = getParamNum(params, 'sheetTurns', 1);
    const rDepth = getParamNum(params, 'sheetDepth', 1.25);
    const bend = getParamNum(params, 'sheetBend', 0);
    const twist = getParamNum(params, 'sheetTwist', 0.25);
    const curl = getParamNum(params, 'sheetCurl', 0);
    const slope = getParamNum(params, 'sheetSlope', 0);
    const noiseAmt = getParamNum(params, 'sheetNoise', 0);
    const wriggle = getParamNum(params, 'sheetWriggle', 0);
    const amp = getParamNum(params, 'sheetAmp', 0.22);
    const waveShape = getParamStr(params, 'sheetWaveShape', 'sine');
    const freqX = getParamNum(params, 'sheetFreqX', 1.2);
    const freqY = getParamNum(params, 'sheetFreqY', 0.6);
    const rowOff = getParamNum(params, 'sheetRowOffset', 0.08);
    const pattern = getParamStr(params, 'sheetPattern', 'travel');
    const body = getParamStr(params, 'sheetBody', 'stripes');
    const gradientOn = Boolean(params?.sheetGradient);
    const gridOn = Boolean(params?.sheetGrid);
    const shadeAmt = clamp01(getParamNum(params, 'sheetShade', 0.35));

    const evalWave = (wVal: number): number => {
      if (waveShape === 'zigzag') return 1 - 4 * Math.abs(frac(wVal + 0.25) - 0.5);
      if (waveShape === 'steps') return Math.max(-1, Math.min(1, 6 * Math.sin(TAU * wVal)));
      return Math.sin(TAU * wVal);
    };

    const ribbonCols = ['#f97316', '#ef4444', '#ec4899', '#8b5cf6', '#3b82f6'];
    const str = `${cleanText} `.repeat(rep);
    const sheetW = minSide * 0.78;
    const sheetH = minSide * 0.64;

    for (let r = 0; r < rows; r++) {
      const v01 = rows > 1 ? r / (rows - 1) : 0.5;
      const sv = v01 - 0.5;
      const dir = alternate && r % 2 === 1 ? -1 : 1;
      const rowCurvePhase = r * rowOff + (form === 'ribbon' ? t * wriggle * 0.25 : 0);

      for (let i = 0; i < str.length; i++) {
        const u01 = frac(i / str.length + t * flow * dir * 0.5);
        const su = u01 - 0.5;

        // Swash Ove(u) U-curve angle
        let uAng = bend * Math.PI * su + curl * TAU * u01 * u01;
        if (form === 'ribbon') uAng += rDepth * Math.sin(TAU * (turns * u01 + rowCurvePhase));
        else if (form === 'halfpipe') uAng += -Math.PI * su;
        else if (form === 'column') uAng += TAU * su;
        else if (form === 'helix') uAng += 2 * TAU * su;

        // Swash kve(v) V-curve angle (floorwall = -PI/2 for v<0.38, ramps to 0 on [0.38,0.62], 0 above)
        let vAng = 0;
        if (form === 'arch') vAng = Math.PI * sv;
        else if (form === 'floorwall') {
          if (v01 < 0.38) vAng = -Math.PI / 2;
          else if (v01 < 0.62) vAng = -Math.PI / 2 * (1 - (v01 - 0.38) / 0.24);
        }

        // Wave displacement sz
        const phaseT = t * speed;
        let sz = 0;
        if (amp > 0) {
          if (pattern === 'cross') {
            sz = 0.5 * (evalWave(u01 * freqX + phaseT) + evalWave(v01 * freqY + phaseT));
          } else if (pattern === 'breathe') {
            const pulse = 0.5 + 0.5 * Math.sin(phaseT * TAU);
            sz = evalWave(u01 * freqX + v01 * freqY) * pulse;
          } else if (pattern === 'static') {
            sz = evalWave(u01 * freqX + v01 * freqY);
          } else {
            sz = evalWave(u01 * freqX + r * rowOff + phaseT);
          }
          sz *= amp * rad * 0.9;
        }
        if (noiseAmt > 0) {
          sz += swashNoise2D(u01 * 4 + t * speed, v01 * 4) * noiseAmt * rad * 0.8;
        }

        // Combine base curve + wave + twist + slope + floorwall/arch bend
        const spinTwist = pattern === 'corkscrew' ? Math.PI * speed * t : 0;
        const sa = twist * Math.PI * sv + spinTwist;
        const xBase = su * sheetW * Math.cos(uAng * 0.35) + sv * slope * sheetW * 0.4;
        const zWave = sz * Math.cos(uAng * 0.4) + Math.sin(uAng) * rad * 0.42;
        const yBase = sv * sheetH * Math.cos(vAng) + (form === 'helix' ? su * rad * 0.9 : 0);
        const zFloor = sv * sheetH * Math.sin(vAng) * 0.7;

        // Apply twist rotation around X/Y
        const xTw = xBase * Math.cos(sa) - zWave * Math.sin(sa) * 0.45;
        const zTw = xBase * Math.sin(sa) * 0.45 + zWave * Math.cos(sa) + zFloor;
        const pr = project(xTw, yBase, zTw);

        // Swash directional sheet shading: 0.62 - 0.72 * abs(dot(N, vec3(0.35046, 0.45059, 0.82107)))
        const nx = Math.sin(uAng * 0.6 + sa);
        const ny = Math.sin(vAng);
        const nz = Math.cos(uAng * 0.6 + sa) * Math.cos(vAng);
        const nLen = Math.hypot(nx, ny, nz) || 1;
        const dotL = Math.abs((nx * 0.35046 + ny * 0.45059 + nz * 0.82107) / nLen);
        const shadeMask = shadeAmt * clamp01(0.62 - 0.72 * dotL);

        const bgCol = body === 'none'
          ? undefined
          : body === 'solid'
            ? '#f5f4ef'
            : gradientOn
              ? ribbonCols[(i + r) % ribbonCols.length]
              : (r & 1) === 0
                ? (presetId === '3d-terrace' ? '#e04a26' : '#f5f4ef')
                : '#111111';
        const fgCol = body === 'none'
          ? color
          : gradientOn
            ? '#0a0a0a'
            : body === 'solid'
              ? '#0a0a0a'
              : (r & 1) === 0 ? '#0a0a0a' : '#f5f4ef';

        const cellH = (sheetH / Math.max(1, rows)) * (1 - rowGap * 0.65);
        items.push({
          ch: str[i], x: pr.x, y: pr.y, z: pr.z,
          rotZ: Math.sin(uAng) * 0.22,
          sx: Math.max(0.24, Math.abs(Math.cos(sa))), sy: 1,
          scale: Math.max(0.42, 0.66 - rows * 0.015) * pr.pScale,
          front: true, col: fgCol, bgCol,
          bgW: (sheetW / Math.max(6, str.length)) * 1.12,
          bgH: Math.max(fontSize * 0.65, cellH),
          borderCol: gridOn ? '#111111' : undefined,
          borderW: gridOn ? 1 : 0,
          shadeOverride: shadeMask,
        });
      }
    }
  }

  // Depth sort back-to-front
  items.sort((a, b) => a.z - b.z);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const zRange = Math.max(1, minSide * 0.6);
  for (const g of items) {
    if (!g.front && backside === 'hide') continue;
    const backAlpha = !g.front && backside === 'dim' ? 0.25 : 1;
    const ktNear = clamp01((g.z / zRange) * 0.5 + 0.5);
    const tintMask = g.shadeOverride !== undefined ? g.shadeOverride : depthTint * (1 - ktNear);
    const drawCol = tintMask > 0.01 ? mixHex(g.col, depthTintCol, tintMask) : g.col;

    ctx.save();
    ctx.translate(g.x, g.y);
    if (g.rotZ !== 0) ctx.rotate(g.rotZ);
    ctx.scale(g.sx * g.scale, g.sy * g.scale);
    ctx.globalAlpha *= backAlpha;

    if (g.bgCol && g.bgW && g.bgH) {
      ctx.fillStyle = tintMask > 0.01 ? mixHex(g.bgCol, depthTintCol, tintMask) : g.bgCol;
      ctx.fillRect(-g.bgW / 2, -g.bgH / 2, g.bgW, g.bgH);
      if (g.borderCol && g.borderW) {
        ctx.strokeStyle = tintMask > 0.01 ? mixHex(g.borderCol, depthTintCol, tintMask) : g.borderCol;
        ctx.lineWidth = g.borderW;
        ctx.strokeRect(-g.bgW / 2, -g.bgH / 2, g.bgW, g.bgH);
      }
    }

    if (g.ch) {
      ctx.font = `${Math.round(weight)} ${fontSize.toFixed(1)}px ${fontFamily}`;
      ctx.fillStyle = drawCol;
      ctx.fillText(g.ch, 0, 0);
    }
    ctx.restore();
  }
  ctx.restore();
}

function renderPathPreset(
  ctx: CanvasRenderingContext2D,
  presetId: string,
  text: string,
  fontSize: number,
  fontFamily: string,
  weight: number,
  color: string,
  w: number,
  h: number,
  t: number,
  params: Record<string, ParamValue> | undefined,
): void {
  const speed = getParamNum(params, 'speed', presetId === 'path-wave' ? 0.25 : presetId === 'path-serpentine' ? 0.22 : 0.2);
  const phase = getParamNum(params, 'phase', 0);
  const lettersMode = getParamStr(params, 'lettersMode', presetId === 'path-arc' ? 'rotate' : 'bend');
  const ribbonOn = params?.ribbon !== undefined ? Boolean(params.ribbon) : presetId === 'path-serpentine';
  const ribbonWidthEm = Math.max(0.5, getParamNum(params, 'ribbonWidth', presetId === 'path-serpentine' ? 1.6 : 1.5));
  const ribbonColor = getParamStr(params, 'ribbonColor', presetId === 'path-serpentine' ? '#1c1c1f' : '#ffffff');
  const ribbonGradient = Boolean(params?.ribbonGradient);
  const ribbonColor2 = getParamStr(params, 'ribbonColor2', '#3b82f6');
  const minSide = Math.min(w, h);
  const baseText = (text.trim() || 'KINETIC').toUpperCase();
  const unitText = `${baseText} `;

  // Measure glyph advances in px
  ctx.save();
  ctx.font = `${Math.round(weight)} ${fontSize.toFixed(1)}px ${fontFamily}`;
  const glyphAdvances: number[] = [];
  let copyWidth = 0;
  for (let i = 0; i < unitText.length; i++) {
    const adv = Math.max(fontSize * 0.26, ctx.measureText(unitText[i]).width);
    glyphAdvances.push(adv);
    copyWidth += adv;
  }
  ctx.restore();
  copyWidth = Math.max(fontSize, copyWidth);

  // Swash scroll speed: 0.5 * min(W, H) px/s at speed = 1
  const driftPx = speed * 0.5 * minSide * t;

  type PathSample = { x: number; y: number; tx: number; ty: number; angle: number };
  let sampleAtArc: (sPos: number) => PathSample;
  let totalSpan = w * 1.4;
  let drawScale = 1;
  let ribbonMinS = -w * 0.7;
  let ribbonMaxS = w * 0.7;
  let copies = 4;
  let closedLoop = false;
  let loopLen = 1;

  if (presetId === 'path-wave') {
    // Swash Mode 7 (wavepath): A = amp * em, λ = wavelength * em, k = 2π/λ, q = sqrt(1 + A²k²/2)
    const ampPx = Math.max(0.2, getParamNum(params, 'amp', 0.4)) * fontSize;
    const waveLenPx = Math.max(1, getParamNum(params, 'wavelength', 5)) * fontSize;
    const k = TAU / waveLenPx;
    const q = Math.sqrt(1 + (ampPx * ampPx * k * k) / 2);
    const phaseShift = phase * waveLenPx + driftPx;
    sampleAtArc = (sPos: number): PathSample => {
      const x = (sPos + phaseShift) / q;
      // Negate Y because canvas Y points downward while Swash Y points upward
      const y = -ampPx * Math.sin(k * x);
      const dyDx = -ampPx * k * Math.cos(k * x);
      const len = Math.hypot(1, dyDx) || 1;
      const tx = 1 / len;
      const ty = dyDx / len;
      return { x, y, tx, ty, angle: Math.atan2(ty, tx) };
    };
    const visibleArc = w * q * 1.35;
    totalSpan = visibleArc + copyWidth * 2;
    copies = Math.max(2, Math.min(28, Math.ceil(totalSpan / copyWidth) + 1));
    ribbonMinS = -visibleArc * 0.6 - phaseShift;
    ribbonMaxS = visibleArc * 0.6 - phaseShift;
  } else if (presetId === 'path-serpentine') {
    // Swash Mode 9 (serpent): alternating semicircles of radius Rp = amp * em, L_half = π * Rp
    const rp = Math.max(0.2, getParamNum(params, 'amp', 1.4)) * fontSize;
    const lHalf = Math.PI * rp;
    const period = 2 * lHalf;
    const phaseShift = phase * period + driftPx;
    const halfSpanX = w * 0.55;
    sampleAtArc = (sPos: number): PathSample => {
      const s = sPos + halfSpanX + phaseShift;
      const kIdx = Math.floor(s / lHalf);
      const theta = (s - kIdx * lHalf) / rp;
      const up = ((kIdx % 2) + 2) % 2 === 0 ? 1 : -1;
      const cx = 2 * rp * kIdx + rp - halfSpanX;
      const x = cx - rp * Math.cos(theta);
      const y = -up * rp * Math.sin(theta);
      const tx = Math.sin(theta);
      const ty = -up * Math.cos(theta);
      return { x, y, tx, ty, angle: Math.atan2(ty, tx) };
    };
    const visibleArc = (Math.PI / 2) * w * 1.45;
    totalSpan = visibleArc + copyWidth * 2;
    copies = Math.max(2, Math.min(28, Math.ceil(totalSpan / copyWidth) + 1));
    ribbonMinS = -visibleArc * 0.55 - phaseShift;
    ribbonMaxS = visibleArc * 0.55 - phaseShift;
  } else if (presetId === 'path-frame') {
    // Swash Mode 8 (frame): 8-piece clockwise rounded rectangle scaled by `size` (canvas share)
    const rep = Math.max(1, Math.min(24, Math.round(getParamNum(params, 'repeat', 7))));
    const aspect = Math.max(0.2, Math.min(3, getParamNum(params, 'frameAspect', 0.6)));
    const cornerFrac = Math.max(0.01, Math.min(0.5, getParamNum(params, 'frameCorner', 0.3)));
    const sizeShare = Math.max(0.1, Math.min(1.2, getParamNum(params, 'size', 0.5)));
    copies = rep;
    const totalW = copyWidth * rep;
    const denom = 2 * (1 + aspect) + cornerFrac * Math.min(1, aspect) * (TAU - 8);
    const fw = totalW / Math.max(0.1, denom);
    const fh = aspect * fw;
    const fr = cornerFrac * Math.min(fw, fh);
    const lt = Math.max(0, fw - 2 * fr);
    const ls = Math.max(0, fh - 2 * fr);
    const la = (Math.PI / 2) * fr;
    const pTot = 2 * lt + 2 * ls + TAU * fr;
    closedLoop = true;
    loopLen = pTot;
    // Swash fitScale `Pe`: targetPx = size * min(W, H) / (max(fw, fh)/2 + fontSize)
    const halfBound = Math.max(fw, fh) * 0.5 + fontSize;
    drawScale = (sizeShare * minSide * 0.5) / Math.max(1, halfBound);
    const phaseShift = phase * pTot + driftPx / Math.max(0.15, drawScale);

    sampleAtArc = (sRaw: number): PathSample => {
      const s = ((((sRaw + phaseShift) % pTot) + pTot) % pTot);
      let x = 0, y = 0, tx = 1, ty = 0;
      // Note: Swash Y is up, canvas Y is down, so negate Y and ty for clockwise traversal
      if (s < lt) {
        x = -lt / 2 + s; y = -fh / 2; tx = 1; ty = 0;
      } else if (s < lt + la) {
        const th = (s - lt) / Math.max(1e-4, fr);
        x = lt / 2 + fr * Math.sin(th); y = -(fh / 2 - fr + fr * Math.cos(th));
        tx = Math.cos(th); ty = Math.sin(th);
      } else if (s < lt + la + ls) {
        const d = s - lt - la;
        x = fw / 2; y = -(fh / 2 - fr - d); tx = 0; ty = 1;
      } else if (s < lt + 2 * la + ls) {
        const th = (s - lt - la - ls) / Math.max(1e-4, fr);
        x = lt / 2 + fr * Math.cos(th); y = -(-fh / 2 + fr - fr * Math.sin(th));
        tx = -Math.sin(th); ty = Math.cos(th);
      } else if (s < 2 * lt + 2 * la + ls) {
        const d = s - lt - 2 * la - ls;
        x = lt / 2 - d; y = fh / 2; tx = -1; ty = 0;
      } else if (s < 2 * lt + 3 * la + ls) {
        const th = (s - 2 * lt - 2 * la - ls) / Math.max(1e-4, fr);
        x = -lt / 2 - fr * Math.sin(th); y = -(-fh / 2 + fr - fr * Math.cos(th));
        tx = -Math.cos(th); ty = -Math.sin(th);
      } else if (s < 2 * lt + 3 * la + 2 * ls) {
        const d = s - 2 * lt - 3 * la - ls;
        x = -fw / 2; y = -(-fh / 2 + fr + d); tx = 0; ty = -1;
      } else {
        const th = (s - 2 * lt - 3 * la - 2 * ls) / Math.max(1e-4, fr);
        x = -lt / 2 - fr * Math.cos(th); y = -(fh / 2 - fr + fr * Math.sin(th));
        tx = Math.sin(th); ty = -Math.cos(th);
      }
      return { x, y, tx, ty, angle: Math.atan2(ty, tx) };
    };
    ribbonMinS = 0;
    ribbonMaxS = pTot;
  } else if (presetId === 'path-arc') {
    // Swash Mode 10 (arc): Rc = (6 / clamp(|arcBend|, 0.05, 4)) * em, sgn = sign(arcBend)
    const rawBend = getParamNum(params, 'arcBend', -0.9);
    const sgn = rawBend >= 0 ? 1 : -1;
    const rc = (6 / Math.max(0.05, Math.min(4, Math.abs(rawBend)))) * fontSize;
    const circ = TAU * rc;
    const phaseShift = phase * circ + driftPx;
    sampleAtArc = (sPos: number): PathSample => {
      const th = (sPos + phaseShift) / rc;
      const x = rc * Math.sin(th);
      // Positive arcBend bends upward (circle center below), negative bends downward
      const y = -sgn * rc * (Math.cos(th) - 1);
      const tx = Math.cos(th);
      const ty = sgn * Math.sin(th);
      return { x, y, tx, ty, angle: Math.atan2(ty, tx) };
    };
    const maxArc = Math.min(0.95 * circ, w * 1.35 + rc);
    totalSpan = maxArc;
    copies = Math.max(2, Math.min(24, Math.ceil(totalSpan / copyWidth) + 1));
    ribbonMinS = -maxArc * 0.5 - phaseShift;
    ribbonMaxS = maxArc * 0.5 - phaseShift;
  } else {
    // Swash Mode 11 (custom): default Swash 4-point spline Ze with centripetal cubic Bezier handles (GE) & arc-length LUT
    const smooth = clamp01(getParamNum(params, 'pathSmooth', 1));
    const scaleX = (w * 0.42) / 420;
    const scaleY = (h * 0.36) / 160;
    const pts = [
      { x: -420 * scaleX, y: 60 * scaleY },
      { x: -140 * scaleX, y: -160 * scaleY },
      { x: 140 * scaleX, y: 160 * scaleY },
      { x: 420 * scaleX, y: -60 * scaleY },
    ];
    const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(b.x - a.x, b.y - a.y);
    const wt = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.max(1e-4, Math.sqrt(dist(a, b)));
    const handles = pts.map((pt, idx) => {
      if (smooth <= 0) return { x: 0, y: 0 };
      if (idx === 0) {
        const nbr = pts[1];
        const d = dist(pt, nbr) || 1;
        const c = (smooth * wt(pt, nbr)) / 3 * Math.sqrt(d);
        return { x: ((nbr.x - pt.x) / d) * c, y: ((nbr.y - pt.y) / d) * c };
      }
      if (idx === pts.length - 1) {
        const nbr = pts[idx - 1];
        const d = dist(pt, nbr) || 1;
        const c = (smooth * wt(pt, nbr)) / 3 * Math.sqrt(d);
        return { x: ((pt.x - nbr.x) / d) * c, y: ((pt.y - nbr.y) / d) * c };
      }
      const prev = pts[idx - 1];
      const next = pts[idx + 1];
      const u = wt(prev, pt), d = wt(pt, next), f = u + d;
      const tx = ((next.x - pt.x) / d) * (u / f) + ((pt.x - prev.x) / u) * (d / f);
      const ty = ((next.y - pt.y) / d) * (u / f) + ((pt.y - prev.y) / u) * (d / f);
      const mul = (f / 2) * (smooth / 3);
      return { x: tx * mul, y: ty * mul };
    });

    // Subdivide cubic Beziers & build arc-length LUT
    const poly: Array<{ x: number; y: number; s: number }> = [];
    let accS = 0;
    const stepsPerSeg = 24;
    for (let seg = 0; seg < pts.length - 1; seg++) {
      const p0 = pts[seg];
      const p1 = { x: p0.x + handles[seg].x, y: p0.y + handles[seg].y };
      const p3 = pts[seg + 1];
      const p2 = { x: p3.x - handles[seg + 1].x, y: p3.y - handles[seg + 1].y };
      for (let st = 0; st < stepsPerSeg; st++) {
        const u = st / stepsPerSeg;
        const iu = 1 - u;
        const x = iu * iu * iu * p0.x + 3 * iu * iu * u * p1.x + 3 * iu * u * u * p2.x + u * u * u * p3.x;
        const y = iu * iu * iu * p0.y + 3 * iu * iu * u * p1.y + 3 * iu * u * u * p2.y + u * u * u * p3.y;
        if (poly.length > 0) accS += Math.hypot(x - poly[poly.length - 1].x, y - poly[poly.length - 1].y);
        poly.push({ x, y, s: accS });
      }
    }
    const last = pts[pts.length - 1];
    accS += Math.hypot(last.x - poly[poly.length - 1].x, last.y - poly[poly.length - 1].y);
    poly.push({ x: last.x, y: last.y, s: accS });
    const sTot = Math.max(1, accS);
    const phaseShift = phase * sTot + driftPx;

    sampleAtArc = (sRaw: number): PathSample => {
      const s = ((((sRaw + sTot * 0.5 + phaseShift) % sTot) + sTot) % sTot);
      let lo = 0, hi = poly.length - 1;
      while (lo + 1 < hi) {
        const mid = (lo + hi) >> 1;
        if (poly[mid].s <= s) lo = mid;
        else hi = mid;
      }
      const a = poly[lo], b = poly[hi];
      const fracSeg = (s - a.s) / Math.max(1e-4, b.s - a.s);
      const x = a.x + (b.x - a.x) * fracSeg;
      const y = a.y + (b.y - a.y) * fracSeg;
      const dx = b.x - a.x, dy = b.y - a.y;
      const dLen = Math.hypot(dx, dy) || 1;
      return { x, y, tx: dx / dLen, ty: dy / dLen, angle: Math.atan2(dy / dLen, dx / dLen) };
    };
    totalSpan = sTot;
    copies = Math.max(2, Math.min(20, Math.round(sTot / copyWidth) + 1));
    ribbonMinS = -sTot * 0.5 - phaseShift;
    ribbonMaxS = sTot * 0.5 - phaseShift;
  }

  ctx.save();
  if (drawScale !== 1) ctx.scale(drawScale, drawScale);

  // Ribbon backdrop (Swash exact behavior: rounded-cap strip behind text on any path mode)
  if (ribbonOn) {
    ctx.save();
    const steps = closedLoop ? 128 : 96;
    if (ribbonGradient) {
      const pStart = sampleAtArc(ribbonMinS);
      const pEnd = sampleAtArc(ribbonMaxS);
      const grad = ctx.createLinearGradient(pStart.x, pStart.y, pEnd.x, pEnd.y);
      grad.addColorStop(0, ribbonColor);
      grad.addColorStop(1, ribbonColor2);
      ctx.strokeStyle = grad;
    } else {
      ctx.strokeStyle = ribbonColor;
    }
    ctx.lineWidth = fontSize * ribbonWidthEm;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let s = 0; s <= steps; s++) {
      const arcS = ribbonMinS + (s / steps) * (ribbonMaxS - ribbonMinS);
      const pt = sampleAtArc(arcS);
      if (s === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    if (closedLoop) ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  // Render glyphs along the path with exact `Bend` vs `Rotate` mode
  ctx.font = `${Math.round(weight)} ${fontSize.toFixed(1)}px ${fontFamily}`;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const totalTextLen = copyWidth * copies;
  const startS = closedLoop ? 0 : -totalTextLen * 0.5;
  let cursor = startS;
  for (let c = 0; c < copies; c++) {
    for (let i = 0; i < unitText.length; i++) {
      const adv = glyphAdvances[i];
      const sCenter = cursor + adv * 0.5;
      cursor += adv;
      if (closedLoop && sCenter > loopLen + adv) break;

      const pt = sampleAtArc(sCenter);
      ctx.save();
      ctx.translate(pt.x, pt.y);
      if (lettersMode === 'bend') {
        // Approximate per-vertex curve bending via chord tangent + local curvature shear
        const pL = sampleAtArc(sCenter - adv * 0.45);
        const pR = sampleAtArc(sCenter + adv * 0.45);
        const chordAng = Math.atan2(pR.y - pL.y, pR.x - pL.x);
        const dAng = Math.atan2(Math.sin(pR.angle - pL.angle), Math.cos(pR.angle - pL.angle));
        ctx.rotate(chordAng);
        const bendShear = Math.max(-0.45, Math.min(0.45, dAng * 0.45));
        if (Math.abs(bendShear) > 0.005) ctx.transform(1, 0, bendShear, 1, 0, 0);
      } else {
        // Rigid glyph rotation at anchor
        ctx.rotate(pt.angle);
      }
      ctx.fillText(unitText[i], 0, 0);
      ctx.restore();
    }
  }
  ctx.restore();
}

function renderWordCyclerPreset(
  ctx: CanvasRenderingContext2D,
  presetId: string,
  words: string[],
  fontSize: number,
  fontFamily: string,
  weight: number,
  color: string,
  t: number,
  params: Record<string, ParamValue> | undefined,
): void {
  const wordsParam = typeof params?.wordsText === 'string' && params.wordsText.trim()
    ? params.wordsText.split(/[,\n]+/).map((s) => s.trim()).filter(Boolean)
    : [];
  const list = wordsParam.length > 0 ? wordsParam : (words.length > 0 ? words : ['MOTION', 'DESIGN']);
  const hold = Math.max(0.1, getParamNum(params, 'hold', 1.0));
  const trans = Math.max(0, getParamNum(params, 'transition', 0.45));
  const stepDur = Math.max(0.2, hold + trans);
  const idx = Math.floor(t / stepDur) % list.length;
  const nextIdx = (idx + 1) % list.length;
  const inStep = t % stepDur;
  const inTrans = trans > 0 && inStep > hold;
  const p = inTrans ? clamp01((inStep - hold) / trans) : 0;
  const curWord = list[idx];
  const nextWord = list[nextIdx];

  const dir = getParamStr(params, 'direction', presetId === 'cyc-slide-manifesto' ? 'left' : 'up');
  const dirVec = dir === 'down' ? [0, 1] : dir === 'left' ? [-1, 0] : dir === 'right' ? [1, 0] : [0, -1];
  const unitMode = getParamStr(params, 'unit', 'glyph');
  const staggerOn = params?.staggerEnabled !== false;
  const staggerSec = staggerOn ? Math.max(0, getParamNum(params, 'stagger', presetId === 'cyc-letter-cascade' ? 0.15 : 0.06)) : 0;

  ctx.save();
  ctx.font = `${Math.round(weight)} ${fontSize.toFixed(1)}px ${fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;

  // 1. Typewriter loop (Swash H8e: typeDuration + hold + deleteDuration, instant/fade, cursor none/_/bar/block)
  if (presetId === 'cyc-typewriter-loop') {
    const td = Math.max(0.05, getParamNum(params, 'typeDuration', 0.8));
    const dd = Math.max(0.05, getParamNum(params, 'deleteDuration', 0.45));
    const twCycle = td + hold + dd;
    const twIdx = Math.floor(t / twCycle) % list.length;
    const twStep = t % twCycle;
    const word = list[twIdx];
    const chars = [...word];
    const appearance = getParamStr(params, 'typeAppearance', 'instant');
    const cursorKind = getParamStr(params, 'typeCursor', 'bar');

    let visWeight = (i: number) => {
      void i;
      return 1;
    };
    let visCount = chars.length;
    if (twStep < td) {
      const rp = clamp01(twStep / td) * chars.length;
      visCount = Math.ceil(rp);
      visWeight = (i) => (appearance === 'fade' ? clamp01(rp - i) : rp - i > 0.001 ? 1 : 0);
    } else if (twStep >= td + hold) {
      const rp = clamp01((twStep - td - hold) / dd) * chars.length;
      visCount = Math.max(0, Math.floor(chars.length - rp));
      visWeight = (i) => {
        const w = clamp01(rp - (chars.length - 1 - i));
        return appearance === 'fade' ? 1 - w : w <= 0.001 ? 1 : 0;
      };
    }

    const advs = chars.map((c) => Math.max(fontSize * 0.25, ctx.measureText(c).width));
    const totalW = advs.reduce((a, b) => a + b, 0);
    let x = -totalW / 2;
    let lastVisibleX = x;
    for (let i = 0; i < chars.length; i++) {
      const a = visWeight(i);
      if (a > 0.01) {
        ctx.save();
        ctx.globalAlpha *= a;
        ctx.fillText(chars[i], x + advs[i] / 2, 0);
        ctx.restore();
        lastVisibleX = x + advs[i];
      }
      x += advs[i];
    }
    if (cursorKind !== 'none' && (Math.sin(t * 10) > 0 || visCount < chars.length)) {
      const cx = lastVisibleX + 2;
      if (cursorKind === 'underscore') {
        ctx.fillRect(cx, fontSize * 0.36, fontSize * 0.45, Math.max(2, fontSize * 0.08));
      } else if (cursorKind === 'block') {
        ctx.fillRect(cx, -fontSize * 0.46, fontSize * 0.52, fontSize * 0.92);
      } else {
        ctx.fillRect(cx, -fontSize * 0.48, Math.max(2, fontSize * 0.08), fontSize * 0.96);
      }
    }
    ctx.restore();
    return;
  }

  // 2. Decode words / Scramble (Swash scramblePool, scrambleRate, scrambleSettle: sequential|random|center)
  if (presetId === 'cyc-decode-words') {
    const poolName = getParamStr(params, 'scramblePool', 'case');
    const rate = Math.max(1, getParamNum(params, 'scrambleRate', 20));
    const settle = getParamStr(params, 'scrambleSettle', 'sequential');
    const pool = poolName === 'digits'
      ? '0123456789'
      : poolName === 'symbols'
        ? '_-/\\=+*<>[]{}^?#'
        : poolName === 'alnum'
          ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
          : SCRAMBLE_UPPER;
    const chars = [...(inTrans ? nextWord : curWord)];
    const tick = Math.floor(t * rate);
    const out = chars.map((ch, i) => {
      if (!inTrans || ch === ' ') return ch;
      const n = chars.length;
      const settleP = settle === 'random'
        ? hash01(i * 19.3 + idx * 7.1) * 0.75 + 0.15
        : settle === 'center'
          ? (Math.abs(i - (n - 1) / 2) / Math.max(1, (n - 1) / 2)) * 0.85 + 0.1
          : (i + 1) / n;
      if (p >= settleP) return ch;
      const ownPool = poolName === 'own' ? chars.filter((c) => c !== ' ').join('') || pool : pool;
      return ownPool[Math.floor(hash01(tick * 13.7 + i * 29.1) * ownPool.length) % ownPool.length];
    }).join('');
    ctx.fillText(out, 0, 0);
    ctx.restore();
    return;
  }

  if (!inTrans) {
    ctx.fillText(curWord, 0, 0);
    ctx.restore();
    return;
  }

  // 3. Per-unit staggered cycler styles (Masked roll, Focus swap, Letter cascade)
  if (presetId === 'cyc-masked-roll' || presetId === 'cyc-focus-swap' || presetId === 'cyc-letter-cascade') {
    const slideDist = getParamNum(params, 'slideDistance', presetId === 'cyc-letter-cascade' ? 0.95 : 1.15) * fontSize;
    const blurMax = getParamNum(params, 'blurAmount', 36);
    const overlap = 0.5 + clamp01(getParamNum(params, 'cascadeOverlap', 0.55)) * 0.5;

    const renderStaggered = (word: string, enter: boolean) => {
      const units = unitMode === 'word' ? word.split(/\s+/).filter(Boolean) : [...word];
      const advs = units.map((u) => Math.max(fontSize * 0.28, ctx.measureText(u + (unitMode === 'word' ? ' ' : '')).width));
      const totalW = advs.reduce((a, b) => a + b, 0);
      let x = -totalW / 2;
      const count = Math.max(1, units.length);
      const effStagger = count > 1 ? Math.min(staggerSec, trans / (count - 1)) : 0;
      const unitDur = Math.max(1e-4, trans - effStagger * (count - 1));

      for (let i = 0; i < count; i++) {
        const uRaw = clamp01((p * trans - i * effStagger) / unitDur);
        const cx = x + advs[i] / 2;
        x += advs[i];
        ctx.save();
        ctx.translate(cx, 0);

        if (presetId === 'cyc-masked-roll') {
          const e = evalAnimatorEasing(uRaw, 'cubic-out');
          ctx.beginPath();
          ctx.rect(-advs[i] * 0.65, -fontSize * 0.65, advs[i] * 1.3, fontSize * 1.3);
          ctx.clip();
          const off = enter ? -(1 - e) : e;
          ctx.translate(dirVec[0] * slideDist * off, dirVec[1] * slideDist * off);
          ctx.globalAlpha *= enter ? e : 1 - e;
        } else if (presetId === 'cyc-focus-swap') {
          const halfP = clamp01(enter ? (p - 0.5) * 2 : p * 2);
          const uFocus = count > 1 ? clamp01((halfP * trans * 0.5 - i * effStagger * 0.5) / Math.max(1e-4, trans * 0.5 - effStagger * 0.5 * (count - 1))) : halfP;
          const e = evalAnimatorEasing(uFocus, 'cubic-out');
          const b = (enter ? 1 - e : e) * blurMax * 0.35;
          if (b > 0.3) ctx.filter = `blur(${b.toFixed(1)}px)`;
          const sc = enter ? 0.96 + 0.04 * e : 1 - 0.04 * e;
          ctx.scale(sc, sc);
          ctx.globalAlpha *= enter ? e : 1 - e;
        } else {
          // cyc-letter-cascade
          const a = clamp01(enter ? (uRaw - (1 - overlap)) / overlap : uRaw / overlap);
          const e = evalAnimatorEasing(a, 'ease-in-out');
          const off = enter ? -(1 - e) : e;
          ctx.translate(dirVec[0] * slideDist * off, dirVec[1] * slideDist * off);
          ctx.globalAlpha *= enter ? a : 1 - a;
        }
        ctx.fillText(units[i], 0, 0);
        ctx.restore();
      }
    };
    renderStaggered(curWord, false);
    renderStaggered(nextWord, true);
    ctx.restore();
    return;
  }

  // 4. Whole-word cycler styles (Fade, Slide, Pop, Flip, Zoom, Spin, Shake, Glitch)
  const drawWord = (word: string, enter: boolean, u: number) => {
    const e = evalAnimatorEasing(u, presetId === 'cyc-pop-words' ? 'back-out' : 'cubic-out');
    ctx.save();
    switch (presetId) {
      case 'cyc-slide-manifesto': {
        const dist = getParamNum(params, 'slideDistance', 0.45) * fontSize * 2.2;
        const off = enter ? -(1 - e) : e;
        ctx.translate(dirVec[0] * dist * off, dirVec[1] * dist * off);
        ctx.globalAlpha *= enter ? e : 1 - e;
        break;
      }
      case 'cyc-pop-words': {
        const sFrom = getParamNum(params, 'scaleFrom', 0.4);
        const overshoot = getParamNum(params, 'overshoot', 1.4);
        const k = 1.70158 * overshoot;
        const backOut = 1 + (k + 1) * Math.pow(u - 1, 3) + k * Math.pow(u - 1, 2);
        const sc = enter ? sFrom + (1 - sFrom) * backOut : 1 - (1 - sFrom) * e;
        ctx.scale(sc, sc);
        ctx.globalAlpha *= enter ? clamp01(u * 2) : 1 - u;
        break;
      }
      case 'cyc-flip-cards': {
        const flip3d = params?.flip3d !== false;
        const isVert = dir === 'up' || dir === 'down';
        const ang = enter ? Math.max(0.01, Math.sin(e * Math.PI * 0.5)) : Math.max(0.01, Math.cos(e * Math.PI * 0.5));
        if (flip3d) {
          ctx.scale(isVert ? 1 : ang, isVert ? ang : 1);
          if (!isVert) ctx.transform(1, 0, (enter ? 1 - e : -e) * 0.25, 1, 0, 0);
        } else {
          ctx.scale(isVert ? 1 : ang, isVert ? ang : 1);
        }
        ctx.globalAlpha *= enter ? (u > 0.45 ? 1 : 0) : (u < 0.55 ? 1 : 0);
        break;
      }
      case 'cyc-zoom-punch': {
        const sc = enter ? 2.2 - 1.2 * e : 1 + 1.2 * e;
        ctx.scale(sc, sc);
        ctx.globalAlpha *= enter ? e : 1 - e;
        break;
      }
      case 'cyc-spin-in': {
        ctx.rotate((enter ? -(1 - e) : e) * Math.PI);
        const sc = enter ? 0.6 + 0.4 * e : 1 - 0.4 * e;
        ctx.scale(sc, sc);
        ctx.globalAlpha *= enter ? e : 1 - e;
        break;
      }
      case 'cyc-shake': {
        const step = Math.floor(u * 14) * 2 + (enter ? 0 : 1);
        const j = fontSize * 0.4;
        ctx.translate((hash01(step * 127.1) - 0.5) * j, (hash01((step + 31) * 127.1) - 0.5) * j);
        const flick = hash01((step + 61) * 127.1) < 0.28 ? 0.15 : 1;
        ctx.globalAlpha *= clamp01((enter ? e : 1 - e) * flick);
        break;
      }
      case 'cyc-glitch-title': {
        const bands = Math.max(2, Math.round(getParamNum(params, 'glitchBands', 10)));
        const sliceAmt = getParamNum(params, 'glitchSlice', 0.2);
        const step = Math.floor(u * 10) * 2 + (enter ? 0 : 1);
        const rgbSplit = getParamNum(params, 'glitchRgb', 0.06) * fontSize * 4 * (0.4 + 0.6 * hash01(step + 91));
        const jx = (hash01(step * 19.7) - 0.5) * fontSize * 0.35;
        const boxW = Math.max(fontSize * 4, ctx.measureText(word).width + fontSize);
        const bandH = (fontSize * 1.4) / bands;
        const topY = -fontSize * 0.7;
        for (let b = 0; b < bands; b++) {
          const shift = hash01(step * 31.3 + b * 17.9) < 0.34
            ? (hash01(step * 7.1 + b * 43.3) - 0.5) * 2 * sliceAmt * boxW * 0.45
            : 0;
          ctx.save();
          ctx.beginPath();
          ctx.rect(-boxW, topY + b * bandH, boxW * 2, bandH + 0.5);
          ctx.clip();
          ctx.translate(jx + shift, 0);
          ctx.fillStyle = '#ff2b2b';
          ctx.globalAlpha = 0.65 * (enter ? e : 1 - e);
          ctx.fillText(word, -rgbSplit, 0);
          ctx.fillStyle = '#2b6bff';
          ctx.fillText(word, rgbSplit, 0);
          ctx.fillStyle = color;
          ctx.globalAlpha = enter ? e : 1 - e;
          ctx.fillText(word, 0, 0);
          ctx.restore();
        }
        ctx.restore();
        return;
      }
      case 'cyc-fade-titles':
      default:
        ctx.globalAlpha *= enter ? e : 1 - e;
        break;
    }
    ctx.fillText(word, 0, 0);
    ctx.restore();
  };

  drawWord(curWord, false, p);
  drawWord(nextWord, true, p);
  ctx.restore();
}

function drawSwashSelection(
  ctx: CanvasRenderingContext2D,
  selType: string,
  color: string,
  thickness: number,
  boxW: number,
  boxH: number,
  padX: number,
  padY: number,
  t: number,
  w: number,
  h: number,
): boolean {
  const hw = boxW * 0.5 + boxH * padX;
  const hh = boxH * 0.5 + boxH * padY;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = thickness;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (selType) {
    case 'frame-select': {
      ctx.strokeRect(-hw, -hh, hw * 2, hh * 2);
      const hs = Math.max(4, thickness * 2.2);
      for (const [cx, cy] of [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]]) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cx - hs / 2, cy - hs / 2, hs, hs);
        ctx.strokeRect(cx - hs / 2, cy - hs / 2, hs, hs);
      }
      // Swash animated blinking perimeter specks
      ctx.fillStyle = color;
      for (let i = 0; i < 12; i++) {
        if (Math.sin(t * (3 + (i % 4) * 1.3) + i * 2.1) > 0.1) {
          const sx = -hw + ((i + 0.5) / 12) * hw * 2;
          ctx.fillRect(sx, (i & 1) ? -hh - 3 : hh + 1, 2, 2);
        }
      }
      break;
    }
    case 'phone-select': {
      ctx.globalAlpha = 0.28;
      ctx.fillRect(-hw, -hh, hw * 2, hh * 2);
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.moveTo(-hw, -hh); ctx.lineTo(-hw, hh);
      ctx.moveTo(hw, -hh); ctx.lineTo(hw, hh);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-hw, -hh, 4, 0, TAU);
      ctx.arc(hw, hh, 4, 0, TAU);
      ctx.fill();
      break;
    }
    case 'marker': {
      ctx.save();
      ctx.transform(1, 0, -0.08, 1, 0, 0);
      ctx.globalAlpha = 0.85;
      ctx.fillRect(-hw, -hh * 0.85, hw * 2, hh * 1.7);
      ctx.restore();
      ctx.restore();
      return true; // dark text contrast on yellow marker
    }
    case 'invert-select': {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-hw, -hh, hw * 2, hh * 2);
      ctx.restore();
      return true; // caller should invert text to #111111
    }
    case 'corners-select': {
      const len = Math.min(18, hw * 0.35);
      ctx.beginPath();
      ctx.moveTo(-hw, -hh + len); ctx.lineTo(-hw, -hh); ctx.lineTo(-hw + len, -hh);
      ctx.moveTo(hw - len, -hh); ctx.lineTo(hw, -hh); ctx.lineTo(hw, -hh + len);
      ctx.moveTo(hw, hh - len); ctx.lineTo(hw, hh); ctx.lineTo(hw - len, hh);
      ctx.moveTo(-hw + len, hh); ctx.lineTo(-hw, hh); ctx.lineTo(-hw, hh - len);
      ctx.stroke();
      break;
    }
    case 'marching-ants': {
      ctx.setLineDash([5, 4]);
      ctx.lineDashOffset = -t * 28;
      ctx.strokeRect(-hw, -hh, hw * 2, hh * 2);
      break;
    }
    case 'transform-select': {
      ctx.globalAlpha = 0.12;
      ctx.fillRect(-hw, -hh, hw * 2, hh * 2);
      ctx.globalAlpha = 1;
      ctx.strokeRect(-hw, -hh, hw * 2, hh * 2);
      ctx.beginPath();
      ctx.moveTo(0, -hh);
      ctx.lineTo(0, -hh - 14);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -hh - 16, 3.5, 0, TAU);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'caret-select': {
      const blink = Math.sin(t * 7) > 0 ? 1 : 0.15;
      ctx.globalAlpha = blink;
      ctx.beginPath();
      ctx.moveTo(hw + 4, -hh);
      ctx.lineTo(hw + 4, hh);
      ctx.stroke();
      break;
    }
    case 'circle-it': {
      ctx.beginPath();
      ctx.ellipse(0, 0, hw * 1.12, hh * 1.25, -0.05, 0, TAU);
      ctx.stroke();
      break;
    }
    case 'hand-underline': {
      ctx.beginPath();
      ctx.moveTo(-hw, hh * 0.9);
      ctx.quadraticCurveTo(0, hh * 1.25, hw, hh * 0.82);
      ctx.stroke();
      break;
    }
    case 'scribble-out': {
      ctx.beginPath();
      ctx.moveTo(-hw, 2);
      ctx.bezierCurveTo(-hw * 0.35, -hh * 0.7, hw * 0.35, hh * 0.7, hw, -2);
      ctx.stroke();
      break;
    }
    case 'hand-box': {
      ctx.beginPath();
      ctx.moveTo(-hw - 2, -hh + 1);
      ctx.lineTo(hw + 2, -hh - 2);
      ctx.lineTo(hw - 1, hh + 2);
      ctx.lineTo(-hw + 2, hh - 1);
      ctx.closePath();
      ctx.stroke();
      break;
    }
    case 'brackets': {
      const b = Math.min(12, hw * 0.25);
      ctx.beginPath();
      ctx.moveTo(-hw + b, -hh); ctx.lineTo(-hw, -hh); ctx.lineTo(-hw, hh); ctx.lineTo(-hw + b, hh);
      ctx.moveTo(hw - b, -hh); ctx.lineTo(hw, -hh); ctx.lineTo(hw, hh); ctx.lineTo(hw - b, hh);
      ctx.stroke();
      break;
    }
    case 'spotlight': {
      ctx.fillStyle = 'rgba(0,0,0,0.62)';
      ctx.beginPath();
      ctx.rect(-w / 2, -h / 2, w, h);
      ctx.rect(-hw, -hh, hw * 2, hh * 2);
      ctx.fill('evenodd');
      break;
    }
    case 'vector-scan': {
      const scanX = -hw + frac(t * 0.55) * hw * 2;
      ctx.strokeStyle = '#ffffff';
      ctx.strokeRect(scanX - 14, -hh, 28, hh * 2);
      break;
    }
    default:
      break;
  }
  ctx.restore();
  return false;
}

/**
 * High-fidelity Swash text renderer for all 203 presets across all 20 categories.
 * Returns true if it handled rendering the text layer, or false to fall back to default renderer.
 */
export function renderSwashTextLayer(
  ctx: CanvasRenderingContext2D,
  layer: ShotLayer,
  w: number,
  h: number,
  localTime: number,
  duration: number,
  audioLevel: number,
  overrideColor?: string,
): boolean {
  const tCfg = layer.text;
  if (!tCfg) return false;

  const presetId = tCfg.presetId;
  const preset = byTextPresetId(presetId);
  const params = tCfg.presetParams;
  const text = tCfg.content || 'Heading';
  const fontSize = Math.max(10, tCfg.size * Math.min(w, h));
  const weight = tCfg.axes?.wght ?? tCfg.weight ?? 700;
  const fontFamily = tCfg.font || 'Inter, system-ui, sans-serif';
  const baseColor = overrideColor || tCfg.color || '#ffffff';
  const fontStr = `${Math.round(weight)} ${fontSize.toFixed(1)}px ${fontFamily}`;

  // 0. Change Font & Anagram (exact Swash Group 1 port)
  if (presetId === 'change-font') {
    renderChangeFont(ctx, text, fontSize, fontFamily, weight, tCfg.letterSpacing, baseColor, localTime, duration, audioLevel, params);
    return true;
  }
  if (presetId === 'anagram') {
    renderAnagram(ctx, text, fontSize, fontStr, tCfg.letterSpacing, baseColor, localTime, duration, audioLevel, params);
    return true;
  }

  // 0b. Variable axes (exact Swash Group 2 port with 128-step quantization & dynamic reflow)
  if (preset?.category === 'variable-axes' && presetId) {
    renderVariableAxes(ctx, presetId, text, fontSize, fontFamily, weight, tCfg.letterSpacing, tCfg.align ?? 'center', baseColor, localTime, duration, audioLevel, params);
    return true;
  }

  // 0c. Motion group (exact Swash Group 3 port: Bounce/Jelly jump, Shake, Spacing wave, Orbit, Shake 2D, Strobe steps, Float, Smear, Boil)
  if (preset?.category === 'motion' && presetId) {
    renderMotionGroup(ctx, presetId, text, fontSize, fontStr, tCfg.letterSpacing, baseColor, w, h, localTime, duration, audioLevel, params);
    return true;
  }

  // 0d. Scale group (exact Swash Group 4 port with Zv/Xv Neighbours Push/Fit reflow)
  if (preset?.category === 'scale' && presetId) {
    renderScaleGroup(ctx, presetId, text, fontSize, fontStr, tCfg.letterSpacing, tCfg.align ?? 'center', baseColor, localTime, duration, audioLevel, params);
    return true;
  }

  // 0e. Rotate group (exact Swash Group 5 port: Rotate, 3D Flip X/Y + Full turn, Skew)
  if (preset?.category === 'rotate' && presetId) {
    renderRotateGroup(ctx, presetId, text, fontSize, fontStr, tCfg.letterSpacing, baseColor, localTime, duration, audioLevel, params);
    return true;
  }

  // 0f. Color group (exact Swash Group 6 port: Color wave/Scan, Flicker, Shift, Glow trail, Echo blur, Neon echo, Shine)
  if (preset?.category === 'color' && presetId) {
    renderColorGroup(ctx, presetId, text, fontSize, fontStr, tCfg.letterSpacing, baseColor, w, h, localTime, duration, audioLevel, params);
    return true;
  }

  // 0g. Fade group (exact Swash Group 7 port: Beat flash, Flicker, Fade pulse, Outline sweep w/ dashed fallback)
  if (preset?.category === 'fade' && presetId) {
    renderFadeGroup(ctx, presetId, layer, text, fontSize, fontStr, tCfg.letterSpacing, baseColor, localTime, duration, audioLevel, params);
    return true;
  }

  // 0h. Music group (exact Swash Group 8 port: C8e Hits/Level + Pattern + Attack/Decay/Dynamics)
  if (preset?.category === 'music' && presetId) {
    renderMusicGroup(ctx, presetId, text, fontSize, fontStr, tCfg.letterSpacing, baseColor, localTime, audioLevel, params);
    return true;
  }

  // 0i. Enter group (exact Swash Group 9 port: all 37 Enter presets)
  if (preset?.category === 'enter' && presetId) {
    renderEnterGroup(ctx, presetId, layer, text, fontSize, fontStr, tCfg.letterSpacing, baseColor, w, h, localTime, duration, audioLevel, params);
    return true;
  }

  // 0j. Exit group (exact Swash Group 10 port: all 23 Exit presets)
  if (preset?.category === 'exit' && presetId) {
    renderExitGroup(ctx, presetId, text, fontSize, fontStr, tCfg.letterSpacing, baseColor, w, h, localTime, duration, audioLevel, params);
    return true;
  }

  // 0k. Selection group (exact Swash Group 11 port: all 15 Selection presets w/ under/over layers, follow, labels & vector scan)
  if ((preset?.category === 'selection' && presetId) || (tCfg.selection && tCfg.selection.type !== 'none')) {
    const selType = tCfg.selection?.type && tCfg.selection.type !== 'none'
      ? tCfg.selection.type
      : (presetId?.replace(/^sel-/, '') ?? 'frame-select');
    renderSelectionGroup(ctx, selType, text, fontSize, fontStr, tCfg.letterSpacing, baseColor, w, h, localTime, duration, params);
    return true;
  }

  // 1. Pixel Assemble (5)
  if (preset?.category === 'pixel-assemble' && presetId) {
    renderPixelAssemble(ctx, presetId, text, fontStr, baseColor, w, h, localTime, duration, params);
    return true;
  }

  // 2. Transitions (19)
  if (preset?.category === 'transitions' && presetId) {
    renderTransitionPreset(ctx, presetId, text, fontStr, baseColor, w, h, localTime, duration, params);
    return true;
  }

  // 3. 3D (22)
  if ((preset?.category === '3d' && presetId) || (tCfg.shape3d && tCfg.shape3d.type !== 'none')) {
    render3DPreset(ctx, presetId ?? `3d-${tCfg.shape3d?.type ?? 'ring-tilt'}`, text, fontSize, fontFamily, weight, baseColor, w, h, localTime, params);
    return true;
  }

  // 4. Path (5)
  if ((preset?.category === 'path' && presetId) || (tCfg.path && tCfg.path.type !== 'none')) {
    renderPathPreset(ctx, presetId ?? `path-${tCfg.path?.type ?? 'wave'}`, text, fontSize, fontFamily, weight, baseColor, w, h, localTime, params);
    return true;
  }

  // 5. Word Cycler (13)
  if ((preset?.category === 'cycler' && presetId) || tCfg.cycler?.on) {
    renderWordCyclerPreset(
      ctx,
      presetId ?? `cyc-${tCfg.cycler?.preset ?? 'fade-titles'}`,
      tCfg.cycler?.words ?? ['MOTION', 'DESIGN'],
      fontSize,
      fontFamily,
      weight,
      baseColor,
      localTime,
      params,
    );
    return true;
  }

  // 6. Marquee (2)
  if ((preset?.category === 'marquee' && presetId) || (tCfg.marquee && tCfg.marquee !== 'none')) {
    const isCredits = presetId === 'marq-credits-roll' || tCfg.marquee === 'credits';
    const spd = getParamNum(params, 'speed', isCredits ? 0.55 : 0.3);
    const gapEm = getParamNum(params, 'gap', isCredits ? 0.1 : 0.4);
    ctx.save();
    ctx.font = fontStr;
    ctx.fillStyle = baseColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (isCredits) {
      const period = fontSize * (1.2 + gapEm);
      const count = Math.ceil(h / period) + 3;
      const off = ((localTime * spd * period * 1.4) % period);
      for (let i = -1; i <= count; i++) {
        ctx.fillText(text, 0, (i - count / 2) * period - off);
      }
    } else {
      const tw = ctx.measureText(text).width;
      const period = tw + fontSize * (0.4 + gapEm * 2);
      const count = Math.ceil(w / period) + 3;
      const off = ((localTime * spd * period * 0.9) % period);
      for (let i = -1; i <= count; i++) {
        ctx.fillText(text, (i - count / 2) * period - off, 0);
      }
    }
    ctx.restore();
    return true;
  }

  // 6b. Swash Deform (8 exact ktWarpOne WebGL vertex-warped presets)
  if (preset?.category === 'deform' && presetId) {
    const sw3d = getSwash3DModule();
    if (sw3d?.renderSwashDeformWebGL(ctx, presetId, text, fontSize, fontFamily, weight, baseColor, w, h, localTime, params)) {
      return true;
    }
  }

  // 7. Standard per-unit kinetic text (Change font, Variable axes, Motion, Scale, Rotate, Color, Fade, Music, Enter, Exit, Selection, Deform, Repeater, Movement)
  ctx.save();
  ctx.font = fontStr;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const splitMode = getParamStr(params, 'by', layer.animators[0]?.split ?? 'letters');
  const units = splitMode === 'whole'
    ? [text]
    : splitMode === 'lines'
      ? text.split('\n')
      : splitMode === 'words'
        ? text.split(/\s+/)
        : [...text];
  const n = Math.max(1, units.length);
  const totalW = ctx.measureText(text).width + Math.max(0, text.length - 1) * (tCfg.letterSpacing * fontSize);
  const lineH = fontSize * (tCfg.lineHeight || 1.1);

  // Selection overlay (15)
  let invertTextColor = false;
  if (tCfg.selection && tCfg.selection.type !== 'none') {
    const selCol = getParamStr(params, 'color', tCfg.selection.color || '#0d73ff');
    const selThick = getParamNum(params, 'thickness', tCfg.selection.thickness || 2.5);
    const padX = getParamNum(params, 'padX', 0.14);
    const padY = getParamNum(params, 'padY', 0.12);
    invertTextColor = drawSwashSelection(ctx, tCfg.selection.type, selCol, selThick, Math.max(40, totalW), lineH, padX, padY, localTime, w, h);
  }

  // Global clip masks for Wipe in / Circle reveal / Iris out / Bar reveal / Bar hide / Split / Slice
  const cycle = Math.max(0.8, duration);
  const pOnce = clamp01((localTime % cycle) / (cycle * 0.72));
  if (presetId === 'wipe-in') {
    const dir = getParamStr(params, 'direction', 'left');
    const e = evalAnimatorEasing(pOnce, 'ease-out');
    ctx.beginPath();
    if (dir === 'right') ctx.rect(w / 2 - w * e, -h / 2, w * e, h);
    else if (dir === 'up') ctx.rect(-w / 2, h / 2 - h * e, w, h * e);
    else if (dir === 'down') ctx.rect(-w / 2, -h / 2, w, h * e);
    else ctx.rect(-w / 2, -h / 2, w * e, h);
    ctx.clip();
  } else if (presetId === 'circle-reveal' || presetId === 'iris-out') {
    const e = evalAnimatorEasing(pOnce, 'cubic-out');
    const r = Math.hypot(totalW, lineH) * 0.65 * (presetId === 'iris-out' ? 1 - e : e);
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(0.5, r), 0, TAU);
    ctx.clip();
  } else if (presetId === 'bar-reveal' || presetId === 'bar-hide') {
    const e = evalAnimatorEasing(pOnce, 'ease-in-out');
    const hw = totalW * 0.58;
    const barX = -hw + e * hw * 2;
    ctx.save();
    ctx.beginPath();
    if (presetId === 'bar-reveal') ctx.rect(-hw, -lineH, Math.max(0, barX + hw), lineH * 2);
    else ctx.rect(barX, -lineH, Math.max(0, hw - barX), lineH * 2);
    ctx.clip();
    ctx.fillStyle = baseColor;
    ctx.fillText(text, 0, 0);
    ctx.restore();
    if (e > 0.02 && e < 0.98) {
      ctx.fillStyle = baseColor;
      ctx.fillRect(barX - 3, -lineH * 0.58, 6, lineH * 1.16);
    }
    ctx.restore();
    return true;
  } else if (presetId === 'split-in' || presetId === 'slice-in' || presetId === 'split-out' || presetId === 'split-open') {
    const bands = presetId === 'slice-in' ? 4 : 2;
    const isExit = presetId === 'split-out' || presetId === 'split-open';
    const e = evalAnimatorEasing(pOnce, 'cubic-out');
    const amt = isExit ? e : 1 - e;
    const bandH = (lineH * 1.3) / bands;
    for (let b = 0; b < bands; b++) {
      const sign = (b & 1) === 0 ? -1 : 1;
      ctx.save();
      ctx.beginPath();
      ctx.rect(-w / 2, -lineH * 0.65 + b * bandH, w, bandH);
      ctx.clip();
      ctx.globalAlpha *= isExit ? 1 - e : e;
      if (presetId === 'split-open') ctx.translate(0, sign * amt * lineH * 0.5);
      else ctx.translate(sign * amt * totalW * 0.45, 0);
      ctx.fillStyle = baseColor;
      ctx.fillText(text, 0, 0);
      ctx.restore();
    }
    ctx.restore();
    return true;
  }

  // Selector defaults from preset params
  const selector = getParamStr(params, 'selector', layer.animators[0]?.selector ?? 'wave');
  const easing = getParamStr(params, 'easing', layer.animators[0]?.easing ?? 'linear') as AnimatorEasing;
  const period = getParamNum(params, 'period', layer.animators[0]?.period ?? 6);
  const speed = getParamNum(params, 'speed', layer.animators[0]?.speed ?? 0.6);
  const phase = getParamNum(params, 'phase', layer.animators[0]?.phase ?? 0);
  const amount = getParamNum(params, 'amount', layer.animators[0]?.amount ?? 0.4);
  const stagger = getParamNum(params, 'stagger', 0.08);
  const order = getParamStr(params, 'unitOrder', 'forward');
  const invert = getParamBool(params, 'invert', layer.animators[0]?.invert ?? false);
  const freq = getParamNum(params, 'freq', speed);
  const pulseShape = getParamStr(params, 'pulseShape', 'sine');
  const jitterHz = getParamNum(params, 'jitterHz', 8);

  let cursorX = -totalW / 2;
  for (let i = 0; i < n; i++) {
    let ch = units[i];
    const unitW = ctx.measureText(ch).width + (splitMode === 'words' ? fontSize * 0.28 : 0);
    const uNorm = n > 1 ? (i / (n - 1)) * 2 - 1 : 0;
    let ux = cursorX + unitW / 2;
    let uy = 0;
    let dx = 0;
    let dy = 0;
    let sx = 1;
    let sy = 1;
    let rot = 0;
    let skewX = 0;
    let alpha = 1;
    let blur = 0;
    let glow = 0;
    let glowCol = baseColor;
    let fillCol = invertTextColor ? '#111111' : baseColor;
    let strokeOnly = false;
    let strokeDash = 0;
    let unitWeight = weight;
    let unitFont = fontFamily;
    let echoCount = 0;
    let echoTint = baseColor;
    let echoAdditive = false;

    const sw = evalSwashSelector(selector, i, n, localTime, duration, {
      period, speed, phase, freq, shape: pulseShape, jitterHz, stagger, order, invert, easing, audioLevel,
      peak: presetId === 'scale-wave' ? 0.35 : presetId === 'squeeze-wave' || presetId === 'flex' ? 0.5 : presetId === 'flip' || presetId === 'outline-sweep' ? 0.6 : 0,
      steps: presetId === 'strobe-steps' ? 3 : 0,
      duty: presetId === 'beat-flash' ? 0.15 : 0.5,
      pattern: presetId === 'music-step' ? 'step' : presetId === 'music-scatter' ? 'random' : presetId === 'music-wave' ? 'wave' : 'all',
    });

    // Apply exact Swash preset behaviors
    if (presetId === 'change-font') {
      if (sw > 0.5) unitFont = 'Georgia, "Times New Roman", serif';
      blur = Math.sin(sw * Math.PI) * 2.5;
    } else if (presetId === 'anagram') {
      const targetIdx = orderedIndex(i, n, 'random');
      const fromX = ((targetIdx / Math.max(1, n - 1)) - 0.5) * totalW;
      const arcH = getParamNum(params, 'arcHeight', 1) * fontSize * 0.9;
      dx = (fromX - ux) * (1 - sw);
      dy = -Math.sin(sw * Math.PI) * arcH;
      rot = Math.sin(sw * Math.PI) * 14 * ((i & 1) ? 1 : -1);
      alpha = 1 - Math.sin(sw * Math.PI) * getParamNum(params, 'fade', 0.4) * 0.5;
    } else if (preset?.category === 'variable-axes') {
      const fromW = getParamNum(params, 'from', 200);
      const toW = getParamNum(params, 'to', 900);
      unitWeight = fromW + (toW - fromW) * sw;
      sx = 0.88 + 0.24 * sw;
      if (presetId === 'axes-random') rot = -5 + 10 * sw;
    } else if (presetId === 'orbit') {
      const a = TAU * (i / Math.max(1, period) - speed * localTime + phase);
      dx = Math.cos(a) * fontSize * amount * 0.7;
      dy = Math.sin(a) * fontSize * amount * 0.7;
    } else if (presetId === 'bounce') {
      dy = -sw * fontSize * amount * 1.4;
    } else if (presetId === 'shake' || presetId === 'boil' || presetId === 'boil-settle') {
      const mult = presetId === 'boil-settle' ? (1 - sw) : 1;
      const step = Math.floor(localTime * (presetId === 'boil' ? 10 : 12));
      dx = (hash01(i * 17.3 + step * 5.1) - 0.5) * fontSize * 0.28 * mult;
      dy = (hash01(i * 31.7 + step * 9.3) - 0.5) * fontSize * 0.28 * mult;
      if (presetId === 'boil-settle') alpha = sw;
    } else if (presetId === 'spacing-wave') {
      dx = (sw - 0.5) * fontSize * amount * 1.8;
    } else if (presetId === 'shake-2d') {
      const ang = hash01(i * 11.3 + Math.floor(localTime * 8) * 3.7) * TAU;
      dx = Math.cos(ang) * sw * fontSize * 0.24;
      dy = Math.sin(ang) * sw * fontSize * 0.24;
    } else if (presetId === 'strobe-steps') {
      rot = (sw - 0.5) * 18;
    } else if (presetId === 'float') {
      dx = smoothNoise(localTime, 0.45, i + 1) * fontSize * 0.22;
      dy = smoothNoise(localTime, 0.45, i + 9) * fontSize * 0.28;
    } else if (presetId === 'smear') {
      const vel = Math.cos(localTime * 4 + i * 0.6);
      sx = 1 + Math.abs(vel) * 0.35;
      sy = 1 - Math.abs(vel) * 0.2;
      dx = Math.sin(localTime * 4 + i * 0.6) * fontSize * 0.22;
    } else if (presetId === 'scale-wave' || presetId === 'breathe' || presetId === 'breathe-uneven' || presetId === 'size-stairs') {
      const wVal = presetId === 'size-stairs' ? (n > 1 ? i / (n - 1) : 1) : sw;
      const sc = 1 + wVal * amount;
      sx = sc;
      sy = sc;
    } else if (presetId === 'squeeze-wave') {
      sx = Math.max(0.25, 1 - sw * 0.6);
    } else if (presetId === 'stretch-snap') {
      sy = 1 + sw * 0.7;
    } else if (presetId === 'flex') {
      sx = 1 + sw * 0.85;
      sy = 1 + sw * 0.5;
    } else if (presetId === 'rotate') {
      rot = -14 + sw * 28;
    } else if (presetId === 'flip' || presetId === '3d-flip-in') {
      const rad = (presetId === '3d-flip-in' ? (1 - sw) * 90 : sw * 180) * (Math.PI / 180);
      sy = Math.max(0.06, Math.abs(Math.cos(rad)));
      skewX = Math.sin(rad) * 0.22;
      if (presetId === '3d-flip-in') alpha = sw;
    } else if (presetId === 'skew') {
      skewX = Math.tan(((getParamNum(params, 'amount', 10)) * Math.PI) / 180);
    } else if (presetId === 'color-wave') {
      fillCol = mixHex(baseColor, '#ff3b3b', sw);
    } else if (presetId === 'color-flicker') {
      fillCol = mixHex(baseColor, '#ff3bd4', sw);
    } else if (presetId === 'color-shift') {
      fillCol = mixHex(baseColor, '#3bd4ff', sw);
    } else if (presetId === 'glow-trail') {
      glow = sw * 24;
      glowCol = '#60a5fa';
    } else if (presetId === 'echo-blur' || presetId === 'neon-echo') {
      dx = (sw - 0.5) * fontSize * 0.75;
      echoCount = 5;
      echoTint = presetId === 'neon-echo' ? '#00e5ff' : baseColor;
      echoAdditive = presetId === 'neon-echo';
    } else if (presetId === 'shine') {
      const bandPos = ((localTime * 1.4) % 1.8) - 0.4;
      const dist = Math.abs((i / Math.max(1, n - 1)) - bandPos);
      if (dist < 0.22) {
        glow = (1 - dist / 0.22) * 16;
        glowCol = '#ffffff';
        fillCol = '#ffffff';
      } else {
        alpha = 0.72;
      }
    } else if (presetId === 'beat-flash' || presetId === 'flicker' || presetId === 'fade-pulse') {
      alpha = 0.2 + 0.8 * sw;
    } else if (presetId === 'outline-sweep') {
      if (sw > 0.45) strokeOnly = true;
    } else if (presetId === 'outline-in' || presetId === 'outline-out') {
      const p = presetId === 'outline-out' ? 1 - sw : sw;
      if (p < 0.55) strokeOnly = true;
      alpha = clamp01(p * 1.8);
    } else if (presetId === 'draw-on' || presetId === 'draw-on-flat' || presetId === 'draw-off') {
      const p = presetId === 'draw-off' ? 1 - sw : sw;
      strokeOnly = p < 0.85;
      strokeDash = p;
      alpha = clamp01(p * 1.5);
    } else if (presetId === 'typewriter' || presetId === 'typewriter-fill' || presetId === 'typewriter-glow' || presetId === 'typewriter-delete') {
      const p = presetId === 'typewriter-delete' ? 1 - sw : sw;
      alpha = p > 0.5 ? 1 : 0;
      if (presetId === 'typewriter-glow' && p > 0.35 && p < 0.95) {
        fillCol = '#6ff0a8';
        glow = 18;
        glowCol = '#3dff8f';
      }
    } else if (presetId === 'decode' || presetId === 'decode-appear' || presetId === 'symbols-decode') {
      if (sw < 0.92 && ch.trim()) {
        const pool = presetId === 'symbols-decode' ? SCRAMBLE_SYMBOLS : (ch === ch.toUpperCase() ? SCRAMBLE_UPPER : SCRAMBLE_LOWER);
        ch = pool[Math.floor(localTime * 20 + i * 7) % pool.length];
      }
      if (presetId === 'decode-appear') alpha = clamp01(sw * 2.2);
    } else if (presetId === 'roll' || presetId === 'roll-out') {
      const p = presetId === 'roll-out' ? 1 - sw : sw;
      dy = (1 - p) * fontSize * 1.3;
      alpha = p;
    } else if (presetId === 'explode-in' || presetId === 'implode-in' || presetId === 'vortex-in' || presetId === 'vortex-out') {
      const isOut = presetId === 'vortex-out';
      const amt = isOut ? sw : 1 - sw;
      const ang = (i / n) * TAU + (presetId.includes('vortex') ? amt * (isOut ? -4.7 : 4.7) : 0);
      const dist = amt * fontSize * (presetId === 'implode-in' ? -1.4 : 2.1);
      dx = Math.cos(ang) * dist;
      dy = Math.sin(ang) * dist;
      if (presetId.includes('vortex')) rot = amt * 180;
      alpha = isOut ? 1 - sw : sw;
    } else if (presetId === 'drop-in') {
      const e = evalAnimatorEasing(sw, 'bounce-out');
      dy = -(1 - e) * fontSize * 2.1;
      alpha = clamp01(sw * 2.5);
    } else if (presetId === 'tilt-blur-in' || presetId === 'tilt-blur-out' || presetId === 'squash-blur-in' || presetId === 'squash-blur-out' || presetId === 'tumble-in' || presetId === 'tumble-out' || presetId === 'snap-in' || presetId === 'snap-out' || presetId === 'slide-echo' || presetId === 'neon-slide-echo') {
      const isOut = presetId.endsWith('-out');
      const amt = isOut ? sw : 1 - sw;
      dx = amt * fontSize * (presetId.includes('squash') ? 1.8 : -1.8);
      dy = presetId.includes('tilt') || presetId.includes('tumble') ? amt * fontSize * 1.1 : 0;
      rot = presetId.includes('tilt') ? -18 * amt : presetId.includes('tumble') ? -32 * amt : presetId.includes('snap') ? 20 * amt : 0;
      blur = presetId.includes('blur') || presetId.includes('tumble') || presetId.includes('snap') ? amt * 8 : 0;
      alpha = isOut ? 1 - sw : sw;
      echoCount = amt > 0.08 ? 4 : 0;
      echoTint = presetId.includes('neon') ? '#00e5ff' : presetId.includes('squash') ? '#b63bff' : presetId.includes('tumble') ? '#2fbf5a' : '#ff4d5e';
      echoAdditive = presetId.includes('neon');
    } else if (presetId === 'tracking-spread' || presetId === 'tracking-collapse') {
      const amt = presetId === 'tracking-collapse' ? sw : 1 - sw;
      dx = -uNorm * fontSize * 0.9 * amt;
      alpha = presetId === 'tracking-collapse' ? 1 - sw : sw;
    } else if (presetId === 'zoom-in' || presetId === 'zoom-out') {
      const isOut = presetId === 'zoom-out';
      const sc = isOut ? 1 - 0.7 * sw : 2.6 - 1.6 * sw;
      sx = sc;
      sy = sc;
      alpha = isOut ? 1 - sw : sw;
    } else if (presetId === 'blur-in' || presetId === 'blur-out' || presetId === 'focus-in' || presetId === 'focus-out') {
      const isOut = presetId.endsWith('-out');
      const amt = isOut ? sw : 1 - sw;
      blur = amt * 12;
      alpha = isOut ? 1 - sw : sw;
    } else if (presetId === 'elastic-pop' || presetId === 'elastic-shrink') {
      const isOut = presetId === 'elastic-shrink';
      const e = evalAnimatorEasing(sw, 'back-out');
      const sc = isOut ? Math.max(0.01, 1 - e) : Math.max(0.01, e);
      sx = sc;
      sy = sc;
      alpha = isOut ? 1 - sw : clamp01(sw * 2);
    } else if (presetId === 'spin-in' || presetId === 'spin-out') {
      const isOut = presetId === 'spin-out';
      const amt = isOut ? sw : 1 - sw;
      rot = amt * 24;
      const sc = Math.max(0.2, 1 - amt * 0.65);
      sx = sc;
      sy = sc;
      alpha = isOut ? 1 - sw : sw;
    } else if (presetId === 'scatter-resolve' || presetId === 'scatter-disperse') {
      const isOut = presetId === 'scatter-disperse';
      const amt = isOut ? sw : 1 - sw;
      const ang = hash01(i * 19.3) * TAU;
      dx = Math.cos(ang) * amt * fontSize * 1.4;
      dy = Math.sin(ang) * amt * fontSize * 1.4;
      alpha = isOut ? 1 - sw : sw;
    } else if (presetId === 'slide-in' || presetId === 'slide-out' || presetId === 'masked-reveal' || presetId === 'masked-hide') {
      const isOut = presetId === 'slide-out' || presetId === 'masked-hide';
      const amt = isOut ? sw : 1 - sw;
      dy = amt * fontSize * 0.85;
      alpha = isOut ? 1 - sw : sw;
    } else if (presetId === 'fade-in' || presetId === 'fade-out') {
      alpha = presetId === 'fade-out' ? 1 - sw : sw;
    } else if (preset?.category === 'music') {
      if (presetId === 'music-flash') alpha = 0.25 + 0.75 * sw;
      else if (presetId === 'music-step' || presetId === 'music-scatter') {
        dy = -sw * fontSize * 0.35;
        if (presetId === 'music-scatter') rot = (sw - 0.5) * 16;
      } else {
        const sc = 1 + sw * 0.2;
        sx = sc;
        sy = sc;
      }
    } else if (layer.animators.length > 0) {
      const fallback = evalUnitAnimators(layer.animators, i, n, localTime, duration, audioLevel);
      dx += fallback.dx;
      dy += fallback.dy;
      sx *= fallback.sx;
      sy *= fallback.sy;
      rot += fallback.rot;
      skewX += fallback.skewX;
      alpha *= fallback.opacity;
      blur = Math.max(blur, fallback.blur);
      glow = Math.max(glow, fallback.glow);
    }

    // Deform (8) warps
    if (tCfg.deform && tCfg.deform.type !== 'none') {
      const dAmt = getParamNum(params, 'amount', tCfg.deform.amount);
      const dSpd = getParamNum(params, 'speed', tCfg.deform.speed);
      if (presetId === 'deform-flag' || tCfg.deform.type === 'flag') {
        uy += Math.sin(uNorm * Math.PI * 2 - localTime * 3 * dSpd) * fontSize * 0.42 * dAmt;
      } else if (presetId === 'deform-arc' || tCfg.deform.type === 'arc') {
        uy += (uNorm * uNorm - 0.35) * fontSize * 1.15 * dAmt;
        rot += uNorm * 28 * dAmt;
      } else if (presetId === 'deform-arch' || tCfg.deform.type === 'arch') {
        uy += (uNorm * uNorm - 0.35) * fontSize * 1.15 * dAmt;
      } else if (presetId === 'deform-wedge' || tCfg.deform.type === 'wedge') {
        sy *= Math.max(0.35, 1 + uNorm * 0.55 * dAmt);
      } else if (presetId === 'deform-barrel' || presetId === 'deform-vertical-barrel' || tCfg.deform.type === 'barrel') {
        const bulge = 1 + (1 - uNorm * uNorm) * 0.6 * dAmt;
        if (presetId === 'deform-vertical-barrel') sy *= bulge;
        else { sx *= bulge; sy *= 0.85 + 0.35 * bulge; }
      } else if (presetId === 'deform-drip-row' || tCfg.deform.type === 'drip') {
        const drip = Math.pow(Math.max(0, Math.sin(i * 2.1 + localTime * 2 * dSpd)), 2);
        sy *= 1 + drip * 0.9 * dAmt;
        uy += drip * fontSize * 0.35 * dAmt;
      } else if (presetId === 'deform-shear' || tCfg.deform.type === 'shear') {
        skewX += 0.58 * dAmt;
      }
    }

    // Draw trailing echo copies if active
    for (let eIdx = echoCount; eIdx >= 1; eIdx--) {
      const fracE = eIdx / (echoCount + 1);
      ctx.save();
      ctx.translate(ux + dx * (1 + fracE * 0.7), uy + dy * (1 + fracE * 0.7));
      ctx.rotate((rot * Math.PI) / 180);
      ctx.transform(1, 0, skewX, 1, 0, 0);
      ctx.scale(sx, sy);
      ctx.globalAlpha *= alpha * (1 - fracE) * 0.45;
      if (echoAdditive) ctx.globalCompositeOperation = 'lighter';
      ctx.font = `${Math.round(unitWeight)} ${fontSize.toFixed(1)}px ${unitFont}`;
      ctx.fillStyle = echoTint;
      ctx.fillText(ch, 0, 0);
      ctx.restore();
    }

    ctx.save();
    ctx.translate(ux + dx, uy + dy);
    ctx.rotate((rot * Math.PI) / 180);
    ctx.transform(1, 0, skewX, 1, 0, 0);
    ctx.scale(sx, sy);
    ctx.globalAlpha *= clamp01(alpha);
    ctx.font = `${Math.round(unitWeight)} ${fontSize.toFixed(1)}px ${unitFont}`;

    if (blur > 0.25) ctx.filter = `blur(${blur.toFixed(1)}px)`;
    if (glow > 0.25) {
      ctx.shadowColor = glowCol;
      ctx.shadowBlur = glow;
    }

    if (strokeOnly) {
      ctx.strokeStyle = fillCol;
      ctx.lineWidth = Math.max(1.2, fontSize * 0.045);
      if (strokeDash > 0 && strokeDash < 1) {
        const dashLen = fontSize * 2.4;
        ctx.setLineDash([dashLen * strokeDash, dashLen]);
      }
      ctx.strokeText(ch, 0, 0);
    } else {
      ctx.fillStyle = fillCol;
      ctx.fillText(ch, 0, 0);
    }
    ctx.restore();

    cursorX += unitW + tCfg.letterSpacing * fontSize;
  }

  ctx.restore();
  return true;
}
