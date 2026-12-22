import type { KineticSplitMode, KineticSplitOrder, StyleTree } from '../state/types';

interface KineticUnit {
  text: string;
  x: number;
  y: number;
  orderIdx: number;
}

const clamp01 = (v: number) => (v <= 0 ? 0 : v >= 1 ? 1 : v);
const easeOut = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);

function hash01(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function splitLine(line: string, mode: KineticSplitMode): string[] {
  if (mode === 'chars') return Array.from(line);
  if (mode === 'words') {
    return line.split(/(\s+)/).filter(token => token.length > 0);
  }
  return [line];
}

function computeOrderIndices(count: number, order: KineticSplitOrder): number[] {
  if (count <= 1) return [0];
  const indices = Array.from({ length: count }, (_, i) => i);
  if (order === 'reverse') return indices.map(i => count - 1 - i);
  if (order === 'center') {
    const mid = (count - 1) / 2;
    const ranked = indices.slice().sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid));
    const out = new Array<number>(count);
    ranked.forEach((orig, rank) => { out[orig] = rank; });
    return out;
  }
  if (order === 'edges') {
    const mid = (count - 1) / 2;
    const ranked = indices.slice().sort((a, b) => Math.abs(b - mid) - Math.abs(a - mid));
    const out = new Array<number>(count);
    ranked.forEach((orig, rank) => { out[orig] = rank; });
    return out;
  }
  if (order === 'random') {
    const ranked = indices.slice().sort((a, b) => hash01(a + 1) - hash01(b + 1));
    const out = new Array<number>(count);
    ranked.forEach((orig, rank) => { out[orig] = rank; });
    return out;
  }
  return indices;
}

/**
 * Draw split kinetic title typography (per-character, per-word, or per-line)
 * onto a 2D label canvas context.
 */
export function drawKineticTitle(
  ctx: CanvasRenderingContext2D,
  title: StyleTree['title'],
  anim: StyleTree['anim'],
  content: { x: number; y: number; width: number; height: number },
  u: number,
  T: number,
  clipDur: number,
): void {
  const mode = anim.splitMode ?? 'none';
  const order = anim.splitOrder ?? 'forward';
  const stagger = anim.stagger ?? 0.04;
  const waveAmp = anim.waveAmp ?? 0;
  const skewDeg = anim.skew ?? 0;
  const speed = Math.max(0.05, anim.speed || 1);

  const tf = u * 0.075 * (title.size || 1);
  const lineH = tf * 1.15;
  const lines = (title.text || '').split(/\r?\n/);
  const baseY = content.y + content.height * (title.y ?? 0.5) - ((lines.length - 1) * lineH) / 2;
  const centerX = content.x + content.width / 2;

  ctx.save();
  ctx.fillStyle = title.color || '#ffffff';
  ctx.font = `${title.weight || 400} ${tf}px "${title.font || 'Inter'}"`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  if ('letterSpacing' in ctx) (ctx as unknown as { letterSpacing: string }).letterSpacing = `${(-tf * 0.02).toFixed(2)}px`;

  const rawUnits: Array<{ text: string; x: number; y: number }> = [];
  for (let li = 0; li < lines.length; li++) {
    const line = lines[li];
    const lineW = ctx.measureText(line).width;
    let cursorX = centerX - lineW / 2;
    const ly = baseY + li * lineH;
    const tokens = splitLine(line, mode);
    for (const tok of tokens) {
      const w = ctx.measureText(tok).width;
      if (!/^\s+$/.test(tok)) {
        rawUnits.push({ text: tok, x: cursorX + w / 2, y: ly });
      }
      cursorX += w;
    }
  }

  const orderIndices = computeOrderIndices(rawUnits.length, order);
  const units: KineticUnit[] = rawUnits.map((unit, i) => ({
    ...unit,
    orderIdx: orderIndices[i] ?? i,
  }));

  const len = Math.max(0.5, clipDur);
  const loopT = ((T % len) + len) % len;
  const din = Math.min(0.8, len * 0.2) / speed;
  const dout = Math.min(0.55, len * 0.14) / speed;
  const skewRad = (skewDeg * Math.PI) / 180;

  ctx.textAlign = 'center';
  for (let i = 0; i < units.length; i++) {
    const unit = units[i];
    const delay = unit.orderIdx * (stagger / speed);
    const enterP = easeOut((loopT - delay) / din);
    const exitP = easeOut((len - loopT - delay * 0.35) / dout);
    const p = Math.min(enterP, exitP);
    if (p <= 0.002) continue;

    let dx = 0;
    let dy = 0;
    let sc = 1;
    let alpha = p;

    if (anim.kind === 'rise') {
      dy = (1 - p) * u * 0.045;
    } else if (anim.kind === 'slide') {
      dx = (1 - p) * -u * 0.055;
    } else if (anim.kind === 'pop') {
      sc = 0.65 + 0.35 * p;
    } else if (anim.kind === 'type') {
      alpha = p > 0.2 ? 1 : 0;
    }

    if (waveAmp > 0) {
      dy += Math.sin(T * 3.2 * speed - i * 0.55) * u * 0.018 * waveAmp;
    }

    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.translate(unit.x + dx, unit.y + dy);
    if (Math.abs(skewRad) > 0.001 && p < 0.999) {
      ctx.transform(1, 0, Math.tan(skewRad * (1 - p)), 1, 0, 0);
    }
    if (sc !== 1) ctx.scale(sc, sc);
    ctx.fillText(unit.text, 0, 0);
    ctx.restore();
  }

  ctx.restore();
}
