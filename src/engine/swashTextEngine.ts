import type { AnimatorEasing, ParamValue, ShotLayer } from '../state/types';
import { byTextPresetId } from '../templates/textPresets';
import { evalAnimatorEasing, evalUnitAnimators } from './layerAnimators';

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

  const defaultPx = presetId === 'px-dust' ? 7 : presetId === 'px-led-board' ? 12 : presetId === 'px-swarm' ? 16 : presetId === 'px-scatter-out' ? 8 : 14;
  const rawPx = getParamNum(params, 'pixelSize', defaultPx);
  const cell = Math.max(3, Math.round((rawPx / 24) * (rw / 24)));
  const shape = getParamStr(params, 'shape', presetId === 'px-dust' || presetId === 'px-led-board' ? 'dot' : 'square');
  const isOut = presetId === 'px-scatter-out';
  const isInplace = presetId === 'px-led-board';
  const isWind = presetId === 'px-dust' || presetId === 'px-scatter-out';
  const isSwarm = presetId === 'px-swarm';

  const cycle = Math.max(0.8, duration);
  const rawP = clamp01((t % cycle) / (cycle * 0.8));
  const p = isOut ? 1 - rawP : rawP;

  if (p > 0.96 && !isInplace) {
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
  for (let y = 0; y < rh; y += cell) {
    for (let x = 0; x < rw; x += cell) {
      const cx = Math.min(rw - 1, x + (cell >> 1));
      const cy = Math.min(rh - 1, y + (cell >> 1));
      const a = data[(cy * rw + cx) * 4 + 3] / 255;
      if (a < 0.15) continue;

      const seed = x * 13.37 + y * 29.71;
      const r1 = hash01(seed);
      const r2 = hash01(seed + 11.3);
      const r3 = hash01(seed + 23.7);

      const orderVal = isInplace
        ? x / rw
        : isSwarm
          ? Math.hypot((x - rw / 2) / rw, (y - rh / 2) / rh) * 1.3
          : r3;
      const localP = clamp01((p * 1.45 - orderVal * 0.45) / 0.65);
      const eased = evalAnimatorEasing(localP, 'cubic-out');

      if (isInplace) {
        if (localP <= 0.02) continue;
        const flicker = localP < 0.85 ? (hash01(seed + Math.floor(t * 14)) > 0.3 ? 1 : 0.2) : 1;
        const dx = (x - rw / 2) * scaleX;
        const dy = (y - rh / 2) * scaleY;
        const sz = cell * scaleX * 0.82;
        ctx.globalAlpha = a * flicker;
        ctx.beginPath();
        ctx.arc(dx + sz / 2, dy + sz / 2, sz * 0.45, 0, TAU);
        ctx.fill();
        continue;
      }

      const inv = 1 - eased;
      const spreadX = (r1 - 0.5) * w * (isSwarm ? 0.95 : 0.65) + (isWind ? w * 0.45 * (isOut ? 1 : -1) : 0);
      const spreadY = (r2 - 0.5) * h * (isSwarm ? 0.95 : 0.65);
      const curl = Math.sin(eased * Math.PI) * (r1 - 0.5) * (isSwarm ? 36 : 16);

      const px = (x - rw / 2) * scaleX + spreadX * inv + curl;
      const py = (y - rh / 2) * scaleY + spreadY * inv;
      const sz = Math.max(1.5, cell * scaleX * (0.45 + 0.55 * eased));

      ctx.globalAlpha = a * clamp01(eased * 1.4);
      if (shape === 'dot') {
        ctx.beginPath();
        ctx.arc(px + sz / 2, py + sz / 2, sz * 0.46, 0, TAU);
        ctx.fill();
      } else {
        ctx.fillRect(px, py, sz, sz);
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

  const trDur = Math.max(0.3, getParamNum(params, 'duration', Math.min(1.4, duration)));
  const p = evalAnimatorEasing(clamp01((t % Math.max(trDur * 1.4, 1.2)) / trDur), 'ease-in-out');

  ctx.save();
  switch (presetId) {
    case 'tr-wipe': {
      ctx.beginPath();
      ctx.rect(-w / 2, -h / 2, w * p, h);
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
      const on = (Math.floor(Math.min(p, 0.99) * 8) & 1) === 1 || p >= 0.95;
      if (on) ctx.drawImage(srcCanvas, -w / 2, -h / 2, w, h);
      break;
    }
    case 'tr-rgb-split': {
      const off = (1 - p) * w * 0.08;
      ctx.globalAlpha = 0.85 * p;
      ctx.globalCompositeOperation = 'lighter';
      ctx.filter = 'drop-shadow(0 0 0 #ff2b2b)';
      ctx.drawImage(srcCanvas, -w / 2 - off, -h / 2, w, h);
      ctx.filter = 'drop-shadow(0 0 0 #2b6bff)';
      ctx.drawImage(srcCanvas, -w / 2 + off, -h / 2, w, h);
      ctx.filter = 'none';
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = p;
      ctx.drawImage(srcCanvas, -w / 2, -h / 2, w, h);
      break;
    }
    case 'tr-glitch-slices':
    case 'tr-glitch-jitter': {
      const slices = presetId === 'tr-glitch-jitter' ? 14 : 9;
      const sliceH = rh / slices;
      const outSliceH = h / slices;
      const jitterAmt = (1 - p) * w * (presetId === 'tr-glitch-jitter' ? 0.14 : 0.1);
      for (let i = 0; i < slices; i++) {
        const step = Math.floor(t * (presetId === 'tr-glitch-jitter' ? 18 : 10));
        const dx = (hash01(i * 11.3 + step * 5.7) - 0.5) * 2 * jitterAmt;
        ctx.drawImage(
          srcCanvas,
          0, i * sliceH, rw, sliceH,
          -w / 2 + dx, -h / 2 + i * outSliceH, w, outSliceH,
        );
      }
      break;
    }
    case 'tr-stretch-in': {
      const sx = 1 + (1 - p) * 2.2;
      const sy = Math.max(0.15, p);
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
      const cols = presetId === 'tr-tiles' ? 8 : presetId === 'tr-grid' ? 10 : presetId === 'tr-glow-blocks' ? 12 : 18;
      const rows = Math.max(6, Math.round(cols * (rh / rw)));
      const cw = rw / cols;
      const ch = rh / rows;
      const ocw = w / cols;
      const och = h / rows;

      for (let gy = 0; gy < rows; gy++) {
        for (let gx = 0; gx < cols; gx++) {
          const u = gx / Math.max(1, cols - 1);
          const v = gy / Math.max(1, rows - 1);
          const hVal = hash01(gx * 19.7 + gy * 37.3);
          const thresh = presetId === 'tr-pixel-wipe' || presetId === 'tr-burn' || presetId === 'tr-glow-dots' || presetId === 'tr-pixel-sort'
            ? u * 0.7 + hVal * 0.3
            : presetId === 'tr-grid' || presetId === 'tr-tiles'
              ? ((gx + gy) % 2) * 0.25 + u * 0.55
              : hVal;
          const cellP = clamp01((p * 1.35 - thresh * 0.65) / 0.35);
          if (cellP <= 0.01) continue;

          const ox = -w / 2 + gx * ocw;
          const oy = -h / 2 + gy * och;

          if (presetId === 'tr-burn' && cellP < 0.82) {
            ctx.fillStyle = cellP < 0.35 ? '#2a120a' : cellP < 0.6 ? '#ff3b1a' : '#ffd34d';
            ctx.globalAlpha = 0.9;
            ctx.fillRect(ox, oy, ocw + 0.5, och + 0.5);
          } else if (presetId === 'tr-glow-dots' && cellP < 0.85) {
            ctx.fillStyle = '#24ff84';
            ctx.shadowColor = '#24ff84';
            ctx.shadowBlur = 8;
            ctx.globalAlpha = cellP;
            ctx.beginPath();
            ctx.arc(ox + ocw / 2, oy + och / 2, Math.min(ocw, och) * 0.36 * cellP, 0, TAU);
            ctx.fill();
            ctx.shadowBlur = 0;
          } else if (presetId === 'tr-glow-blocks' && cellP < 0.85) {
            ctx.fillStyle = '#d4ff3a';
            ctx.globalAlpha = 0.85 * cellP;
            ctx.fillRect(ox + 1, oy + 1, Math.max(1, ocw - 2), Math.max(1, och - 2));
          } else if (presetId === 'tr-halftone') {
            ctx.save();
            ctx.beginPath();
            ctx.arc(ox + ocw / 2, oy + och / 2, Math.hypot(ocw, och) * 0.55 * cellP, 0, TAU);
            ctx.clip();
            ctx.drawImage(srcCanvas, gx * cw, gy * ch, cw, ch, ox, oy, ocw, och);
            ctx.restore();
          } else if (presetId === 'tr-pixel-sort') {
            const streak = (1 - cellP) * h * 0.22;
            ctx.globalAlpha = cellP;
            ctx.drawImage(srcCanvas, gx * cw, gy * ch, cw, ch, ox, oy - streak, ocw, och + streak);
          } else if (presetId === 'tr-morph') {
            const waveX = Math.sin(v * 8 + t * 4) * (1 - p) * 14;
            const waveY = Math.cos(u * 8 + t * 4) * (1 - p) * 10;
            ctx.globalAlpha = cellP;
            ctx.drawImage(srcCanvas, gx * cw, gy * ch, cw, ch, ox + waveX, oy + waveY, ocw, och);
          } else if (presetId === 'tr-tiles') {
            ctx.save();
            ctx.translate(ox + ocw / 2, oy + och / 2);
            ctx.scale(cellP, 1);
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
  const speed = getParamNum(params, 'speed', 0.22);
  const tiltX = (getParamNum(params, 'tiltX', 18) * Math.PI) / 180;
  const depthTint = getParamNum(params, 'depthTint', 0.65);
  const repeats = Math.max(1, Math.round(getParamNum(params, 'repeats', 4)));
  const minSide = Math.min(w, h);
  const rot = t * speed * TAU;
  const cleanText = (text.trim() || 'KINETIC').toUpperCase();

  interface Glyph3D {
    ch: string;
    x: number;
    y: number;
    z: number;
    rotZ: number;
    sx: number;
    sy: number;
    scale: number;
  }

  const items: Glyph3D[] = [];
  const rad = minSide * 0.3;

  if (presetId === '3d-text-tunnel') {
    const rings = Math.min(8, Math.max(4, repeats));
    const str = `${cleanText} • `.repeat(2);
    for (let r = 0; r < rings; r++) {
      const zFrac = frac(r / rings + t * speed * 0.45);
      const z = -1 + zFrac * 2;
      const ringR = minSide * (0.1 + zFrac * 0.36);
      for (let i = 0; i < str.length; i++) {
        const a = (i / str.length) * TAU + rot * 0.6 + r * 0.2;
        items.push({
          ch: str[i],
          x: Math.cos(a) * ringR,
          y: Math.sin(a) * ringR,
          z,
          rotZ: a + Math.PI / 2,
          sx: 1,
          sy: 1,
          scale: 0.32 + zFrac * 0.55,
        });
      }
    }
  } else if (presetId === '3d-twin-rings') {
    const str = `${cleanText}  `.repeat(2);
    for (const sign of [-1, 1]) {
      for (let i = 0; i < str.length; i++) {
        const a = (i / str.length) * TAU + rot * sign;
        const x0 = Math.sin(a) * rad;
        const z0 = Math.cos(a);
        const y0 = Math.sin(a) * rad * 0.35 * sign + sign * minSide * 0.04;
        items.push({ ch: str[i], x: x0, y: y0, z: z0, rotZ: 0.25 * sign, sx: Math.max(0.25, Math.abs(z0)), sy: 1, scale: 0.72 });
      }
    }
  } else if (presetId === '3d-cylinder' || presetId === '3d-belt' || presetId === '3d-poster' || presetId === '3d-room') {
    const rows = presetId === '3d-poster' ? 4 : 6;
    for (let r = 0; r < rows; r++) {
      const a = (r / rows) * TAU + rot;
      const z = Math.cos(a);
      const y = Math.sin(a) * rad * 0.85;
      const str = cleanText;
      for (let i = 0; i < str.length; i++) {
        const u = (i - (str.length - 1) / 2) / Math.max(1, str.length);
        items.push({
          ch: str[i],
          x: u * minSide * 0.75,
          y,
          z,
          rotZ: 0,
          sx: 1,
          sy: Math.max(0.2, Math.abs(z)),
          scale: 0.8,
        });
      }
    }
  } else if (presetId === '3d-sphere-axis' || presetId === '3d-torus' || presetId === '3d-hole') {
    const bands = 5;
    const str = `${cleanText} `.repeat(2);
    for (let b = 0; b < bands; b++) {
      const lat = ((b / (bands - 1)) - 0.5) * Math.PI * 0.72;
      const bandR = presetId === '3d-hole' ? rad * (0.35 + (b / bands) * 0.7) : Math.cos(lat) * rad;
      for (let i = 0; i < str.length; i++) {
        const lon = (i / str.length) * TAU + rot + b * 0.3;
        const x = Math.sin(lon) * bandR;
        const z = Math.cos(lon) * Math.cos(lat);
        const y = Math.sin(lat) * rad * 0.85;
        items.push({ ch: str[i], x, y, z, rotZ: 0, sx: Math.max(0.25, Math.abs(Math.cos(lon))), sy: 1, scale: 0.64 });
      }
    }
  } else if (presetId === '3d-helix' || presetId === '3d-m-bius' || presetId === '3d-twisted-bar' || presetId === '3d-a-twist') {
    const str = `${cleanText} • `.repeat(2);
    for (let i = 0; i < str.length; i++) {
      const u = i / Math.max(1, str.length - 1);
      const a = u * TAU * 1.5 + rot;
      const x = presetId === '3d-twisted-bar' || presetId === '3d-a-twist'
        ? (u - 0.5) * minSide * 0.82
        : Math.sin(a) * rad;
      const y = presetId === '3d-helix'
        ? (u - 0.5) * minSide * 0.65
        : Math.sin(a * 0.5) * rad * 0.45;
      const z = Math.cos(a);
      items.push({
        ch: str[i],
        x,
        y,
        z,
        rotZ: Math.sin(a) * 0.35,
        sx: 1,
        sy: Math.max(0.25, Math.abs(z)),
        scale: 0.72,
      });
    }
  } else if (presetId === '3d-banner' || presetId === '3d-next-wave' || presetId === '3d-cloth' || presetId === '3d-ribbon' || presetId === '3d-terrace' || presetId === '3d-tangle' || presetId === '3d-bricks' || presetId === '3d-tiles') {
    const rows = presetId === '3d-bricks' || presetId === '3d-tiles' || presetId === '3d-terrace' ? 4 : 3;
    const str = cleanText;
    for (let r = 0; r < rows; r++) {
      const rowOff = (r - (rows - 1) / 2) * fontSize * 0.92;
      const staggerX = (presetId === '3d-bricks' && (r & 1)) ? fontSize * 0.35 : 0;
      for (let i = 0; i < str.length; i++) {
        const u = (i - (str.length - 1) / 2) / Math.max(1, str.length);
        const wave = Math.sin(u * TAU * 1.3 + rot + r * 0.6);
        const z = Math.cos(u * TAU * 1.3 + rot + r * 0.6);
        items.push({
          ch: str[i],
          x: u * minSide * 0.78 + staggerX,
          y: rowOff + wave * fontSize * 0.42,
          z,
          rotZ: wave * 0.22,
          sx: 1,
          sy: 1,
          scale: 0.72,
        });
      }
    }
  } else {
    // Ring tilt default
    const str = `${cleanText} • `.repeat(2);
    for (let i = 0; i < str.length; i++) {
      const a = (i / str.length) * TAU + rot;
      const x = Math.sin(a) * rad;
      const z = Math.cos(a);
      const y = Math.cos(a) * rad * Math.sin(tiltX);
      items.push({ ch: str[i], x, y, z, rotZ: 0, sx: Math.max(0.22, Math.abs(z)), sy: 1, scale: 0.75 });
    }
  }

  // Depth sort back-to-front
  items.sort((a, b) => a.z - b.z);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const g of items) {
    const persp = 0.72 + (g.z * 0.5 + 0.5) * 0.45;
    const alpha = clamp01(1 - Math.max(0, -g.z) * depthTint);
    if (alpha < 0.04) continue;
    ctx.save();
    ctx.translate(g.x, g.y);
    ctx.rotate(g.rotZ);
    ctx.scale(g.sx * persp * g.scale, g.sy * persp * g.scale);
    ctx.globalAlpha *= alpha;
    ctx.font = `${Math.round(weight)} ${fontSize.toFixed(1)}px ${fontFamily}`;
    ctx.fillStyle = color;
    ctx.fillText(g.ch, 0, 0);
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
  const speed = getParamNum(params, 'speed', 0.25);
  const amp = getParamNum(params, 'amplitude', 0.1) * h;
  const freq = getParamNum(params, 'frequency', 1.4);
  const str = `${(text.trim() || 'KINETIC').toUpperCase()}  •  `.repeat(2).trim();
  const minSide = Math.min(w, h);

  const samplePath = (uRaw: number): { x: number; y: number; angle: number } => {
    const u = frac(uRaw + t * speed * 0.35);
    if (presetId === 'path-frame') {
      const hw = w * 0.34;
      const hh = h * 0.28;
      const p = u * 4;
      if (p < 1) return { x: -hw + p * 2 * hw, y: -hh, angle: 0 };
      if (p < 2) return { x: hw, y: -hh + (p - 1) * 2 * hh, angle: Math.PI / 2 };
      if (p < 3) return { x: hw - (p - 2) * 2 * hw, y: hh, angle: Math.PI };
      return { x: -hw, y: hh - (p - 3) * 2 * hh, angle: -Math.PI / 2 };
    }
    if (presetId === 'path-arc') {
      const r = minSide * 0.34;
      const a = -Math.PI * 0.8 + u * Math.PI * 1.6;
      return { x: Math.cos(a) * r, y: Math.sin(a) * r + r * 0.35, angle: a + Math.PI / 2 };
    }
    if (presetId === 'path-serpentine') {
      const x = (u - 0.5) * w * 0.78;
      const y = Math.sin(u * TAU * freq) * amp * 1.25;
      const dy = Math.cos(u * TAU * freq) * TAU * freq * amp * 1.25 / (w * 0.78);
      return { x, y, angle: Math.atan(dy) };
    }
    if (presetId === 'path-custom') {
      const x = (u - 0.5) * w * 0.78;
      const y = Math.sin(u * Math.PI * 2) * amp * 1.15 - Math.cos(u * Math.PI) * amp * 0.35;
      const dy = (Math.cos(u * TAU) * TAU * amp * 1.15 + Math.sin(u * Math.PI) * Math.PI * amp * 0.35) / (w * 0.78);
      return { x, y, angle: Math.atan(dy) };
    }
    // path-wave
    const x = (u - 0.5) * w * 0.82;
    const y = Math.sin(u * TAU * freq) * amp;
    const dy = Math.cos(u * TAU * freq) * TAU * freq * amp / (w * 0.82);
    return { x, y, angle: Math.atan(dy) };
  };

  // Serpentine draws a dark ribbon strip under the text (Swash exact behavior)
  if (presetId === 'path-serpentine') {
    ctx.save();
    ctx.strokeStyle = '#1c1c1f';
    ctx.lineWidth = fontSize * 1.35;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let s = 0; s <= 40; s++) {
      const pt = samplePath(s / 40);
      if (s === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.font = `${Math.round(weight)} ${(fontSize * 0.72).toFixed(1)}px ${fontFamily}`;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < str.length; i++) {
    const pt = samplePath(i / str.length);
    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.rotate(pt.angle);
    ctx.fillText(str[i], 0, 0);
    ctx.restore();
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
  const list = words.length > 0 ? words : ['MOTION', 'DESIGN'];
  const hold = Math.max(0.25, getParamNum(params, 'hold', 1.1));
  const trans = Math.max(0.15, getParamNum(params, 'transition', 0.45));
  const stepDur = hold + trans;
  const idx = Math.floor(t / stepDur) % list.length;
  const nextIdx = (idx + 1) % list.length;
  const inStep = t % stepDur;
  const inTrans = inStep > hold;
  const p = inTrans ? clamp01((inStep - hold) / trans) : 0;
  const curWord = list[idx];
  const nextWord = list[nextIdx];

  ctx.save();
  ctx.font = `${Math.round(weight)} ${fontSize.toFixed(1)}px ${fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;

  if (presetId === 'cyc-typewriter-loop') {
    const phase = inStep / stepDur;
    const vis = phase < 0.45
      ? Math.ceil((phase / 0.45) * curWord.length)
      : phase < 0.75
        ? curWord.length
        : Math.max(0, Math.ceil(((1 - phase) / 0.25) * curWord.length));
    const shown = curWord.slice(0, vis);
    ctx.fillText(shown, 0, 0);
    if (Math.sin(t * 10) > 0) {
      const tw = ctx.measureText(shown).width;
      ctx.fillRect(tw / 2 + 2, -fontSize * 0.48, Math.max(2, fontSize * 0.08), fontSize * 0.96);
    }
    ctx.restore();
    return;
  }

  if (presetId === 'cyc-decode-words') {
    const chars = [...(inTrans ? nextWord : curWord)];
    const out = chars.map((ch, i) => {
      if (!inTrans || ch === ' ') return ch;
      const settle = (i + 1) / chars.length;
      if (p >= settle) return ch;
      return SCRAMBLE_UPPER[Math.floor(t * 22 + i * 7) % SCRAMBLE_UPPER.length];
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

  const drawWord = (word: string, enter: boolean, u: number) => {
    const e = evalAnimatorEasing(u, presetId === 'cyc-pop-words' ? 'back-out' : 'cubic-out');
    ctx.save();
    switch (presetId) {
      case 'cyc-slide-manifesto':
      case 'cyc-masked-roll':
      case 'cyc-letter-cascade': {
        const dir = presetId === 'cyc-slide-manifesto' ? 0 : 1;
        const dist = fontSize * 1.15;
        if (presetId === 'cyc-masked-roll') {
          ctx.beginPath();
          ctx.rect(-fontSize * 6, -fontSize * 0.62, fontSize * 12, fontSize * 1.24);
          ctx.clip();
        }
        const off = enter ? (1 - e) * dist : -e * dist;
        ctx.translate(dir === 0 ? off : 0, dir === 1 ? off : 0);
        ctx.globalAlpha *= enter ? e : 1 - e;
        break;
      }
      case 'cyc-pop-words': {
        const sc = enter ? 0.4 + 0.6 * e : 1 - 0.6 * e;
        ctx.scale(sc, sc);
        ctx.globalAlpha *= enter ? clamp01(u * 2) : 1 - u;
        break;
      }
      case 'cyc-flip-cards': {
        const sy = enter ? Math.max(0.01, Math.sin(e * Math.PI * 0.5)) : Math.max(0.01, Math.cos(e * Math.PI * 0.5));
        ctx.scale(1, sy);
        ctx.globalAlpha *= enter ? (u > 0.45 ? 1 : 0) : (u < 0.55 ? 1 : 0);
        break;
      }
      case 'cyc-zoom-punch': {
        const sc = enter ? 2.1 - 1.1 * e : 1 - 0.55 * e;
        ctx.scale(sc, sc);
        ctx.globalAlpha *= enter ? e : 1 - e;
        break;
      }
      case 'cyc-spin-in': {
        ctx.rotate((enter ? (1 - e) : -e) * Math.PI);
        const sc = enter ? 0.4 + 0.6 * e : 1 - 0.6 * e;
        ctx.scale(sc, sc);
        ctx.globalAlpha *= enter ? e : 1 - e;
        break;
      }
      case 'cyc-shake': {
        const j = Math.sin(u * Math.PI) * fontSize * 0.25;
        ctx.translate((hash01(Math.floor(t * 24)) - 0.5) * j * 2, (hash01(Math.floor(t * 24) + 9) - 0.5) * j);
        ctx.globalAlpha *= enter ? e : 1 - e;
        break;
      }
      case 'cyc-glitch-title': {
        const j = Math.sin(u * Math.PI) * fontSize * 0.22;
        ctx.fillStyle = '#ff2b2b';
        ctx.globalAlpha = 0.65 * (enter ? e : 1 - e);
        ctx.fillText(word, -j, 0);
        ctx.fillStyle = '#2b6bff';
        ctx.fillText(word, j, 0);
        ctx.fillStyle = color;
        ctx.globalAlpha = enter ? e : 1 - e;
        break;
      }
      case 'cyc-focus-swap': {
        const blur = (enter ? 1 - e : e) * 10;
        if (blur > 0.3) ctx.filter = `blur(${blur.toFixed(1)}px)`;
        ctx.globalAlpha *= enter ? e : 1 - e;
        break;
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
