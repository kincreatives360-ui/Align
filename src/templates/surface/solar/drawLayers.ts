import { shapeSvgDataUrl } from './shapes';
import { getImg, isImgFailed } from './imageCache';
import { DEFAULT_SOLAR_IMAGES } from './constants';
import type { UniLayerSpec } from './types';

function drawBuiltinShape(
  ctx: CanvasRenderingContext2D,
  opts: Record<string, unknown>,
  cx: number,
  cy: number,
  size: number,
  fillStyle: string,
  isGlass: boolean,
  onImgLoad?: () => void,
) {
  const shapeName = typeof opts.visualShape === 'string' ? opts.visualShape : null;
  if (shapeName) {
    const url = shapeSvgDataUrl(shapeName, isGlass ? 'rgba(255,255,255,0.45)' : fillStyle);
    const im = getImg(url, onImgLoad);
    if (im) {
      ctx.drawImage(im, cx - size / 2, cy - size / 2, size, size);
      return;
    }
  }
  const src = String(opts.src || 'builtin:circle');
  if (src.startsWith('builtin:')) {
    const mapBuiltin: Record<string, string> = {
      'builtin:spoke': 'Spoke',
      'builtin:star': 'Star disc',
      'builtin:ring': 'Ring',
      'builtin:sparkle': 'Sparkle',
      'builtin:plus': 'Plus',
      'builtin:asterisk': 'Asterisk',
      'builtin:sun': 'Sun',
      'builtin:flower': 'Flower',
      'builtin:arrow': 'Arrow',
    };
    const mapped = mapBuiltin[src];
    if (mapped) {
      const url = shapeSvgDataUrl(mapped, isGlass ? 'rgba(255,255,255,0.45)' : fillStyle);
      const im = getImg(url, onImgLoad);
      if (im) {
        ctx.drawImage(im, cx - size / 2, cy - size / 2, size, size);
        return;
      }
    }
  }
  ctx.save();
  ctx.translate(cx, cy);
  const r = size / 2;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
  ctx.fillStyle = isGlass ? 'rgba(255,255,255,0.2)' : fillStyle;
  ctx.fill();
  if (isGlass) {
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = 'rgba(255,255,255,0.42)';
    ctx.stroke();
  }
  ctx.restore();
}

function isNearWhite(col: string): boolean {
  const c = col.trim().toLowerCase();
  return c === '#fff' || c === '#ffffff' || c === 'white' || c === 'rgb(255,255,255)' || c === 'rgb(255, 255, 255)';
}

export function drawUniLayerItem(
  ctx: CanvasRenderingContext2D,
  L: UniLayerSpec,
  cx: number,
  cy: number,
  U: number,
  alpha: number,
  onImgLoad?: () => void,
  isLightBg = false,
) {
  const opts = L.o || {};
  ctx.save();
  ctx.globalAlpha = alpha;

  if (L.kind === 'text') {
    const roleMul = opts.role === 'hero' ? 1.5 : opts.role === 'body' ? 0.58 : 1;
    const px = Math.max(8, 0.095 * U * roleMul);
    const font = String(opts.font || 'Inter');
    const weight = String(opts.weight || '500');
    ctx.font = `${weight} ${px}px "${font}", Inter, sans-serif`;
    const rawColor = String(opts.color || '#ffffff');
    ctx.fillStyle = isLightBg && isNearWhite(rawColor) ? '#111827' : rawColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const lines = String(opts.text || 'Surface').split('\n');
    const lh = px * Number(opts.leading || 1.1);
    lines.forEach((ln, li) => {
      ctx.fillText(ln, cx, cy + (li - (lines.length - 1) / 2) * lh);
    });
  } else if (L.kind === 'pill') {
    const text = String(opts.text || 'Surface');
    const px = Math.max(9, 0.052 * U);
    const font = String(opts.font || 'Inter');
    const weight = String(opts.weight || '500');
    ctx.font = `${weight} ${px}px "${font}", Inter, sans-serif`;
    const tw = ctx.measureText(text).width;
    const hasIcon = Boolean(opts.iconOn && opts.icon);
    const iconW = hasIcon ? px * 1.15 : 0;
    const padX = px * 0.85;
    const pw = tw + padX * 2 + (hasIcon ? iconW + px * 0.45 : 0);
    const ph = px * 1.95;
    const rad = Math.min(ph / 2, ((Number(opts.radius ?? 100) / 100) * ph) / 2);

    const x0 = cx - pw / 2;
    const y0 = cy - ph / 2;
    ctx.beginPath();
    ctx.roundRect(x0, y0, pw, ph, rad);

    const isGlass = opts.fill === 'glass';
    const gradCfg = opts.fillGrad as { g?: boolean; c1?: string; c2?: string } | undefined;
    if (isGlass) {
      ctx.fillStyle = isLightBg ? 'rgba(15, 23, 42, 0.08)' : 'rgba(255, 255, 255, 0.14)';
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = isLightBg ? 'rgba(15, 23, 42, 0.22)' : 'rgba(255, 255, 255, 0.35)';
      ctx.stroke();
    } else if (gradCfg?.g) {
      const g = ctx.createLinearGradient(x0, y0, x0 + pw, y0 + ph);
      g.addColorStop(0, gradCfg.c1 || '#7ee8a2');
      g.addColorStop(1, gradCfg.c2 || '#21bdff');
      ctx.fillStyle = g;
      ctx.fill();
    } else {
      ctx.fillStyle = String(opts.fillColor || '#ffffff');
      ctx.fill();
    }

    if (hasIcon) {
      const ic = getImg(String(opts.icon), onImgLoad);
      if (ic) {
        ctx.drawImage(ic, x0 + padX, cy - iconW / 2, iconW, iconW);
      }
    }

    const rawTextCol = String(opts.color || '#ffffff');
    ctx.fillStyle = isLightBg && isGlass && isNearWhite(rawTextCol) ? '#111827' : rawTextCol;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x0 + padX + (hasIcon ? iconW + px * 0.45 : 0), cy + 0.5);
  } else if (L.kind === 'image') {
    const rawSrc = String(opts.src || '');
    const src = !rawSrc || isImgFailed(rawSrc) ? DEFAULT_SOLAR_IMAGES[0] : rawSrc;
    const im = getImg(src, onImgLoad);
    const box = Math.max(24, 0.22 * U);
    if (im) {
      const ar = im.naturalWidth / Math.max(1, im.naturalHeight);
      const bw = ar >= 1 ? box : box * ar;
      const bh = ar >= 1 ? box / ar : box;
      const r = (Math.min(bw, bh) / 2) * (Math.min(100, Number(opts.radius ?? 10)) / 100);
      ctx.beginPath();
      ctx.roundRect(cx - bw / 2, cy - bh / 2, bw, bh, r);
      ctx.clip();
      ctx.drawImage(im, cx - bw / 2, cy - bh / 2, bw, bh);
    }
  } else if (L.kind === 'shape') {
    const sz = Math.max(16, 0.15 * U);
    const isGlass = opts.fill === 'glass';
    const fillCol = String(opts.fillColor || '#ffffff');
    drawBuiltinShape(ctx, opts, cx, cy, sz, fillCol, isGlass, onImgLoad);
  } else if (L.kind === 'logo') {
    const im = getImg(String(opts.src || '/surface-mark.svg'), onImgLoad);
    const sz = Math.max(16, 0.12 * U);
    if (im) {
      const ar = im.naturalWidth / Math.max(1, im.naturalHeight);
      ctx.drawImage(im, cx - (sz * ar) / 2, cy - sz / 2, sz * ar, sz);
    }
  }

  ctx.restore();
}

export function estimateHalfBox(L: UniLayerSpec, U: number): [number, number] {
  if (L.kind === 'image') {
    const b = Math.max(24, 0.22 * U) * 0.62 + 12;
    return [b, b];
  }
  if (L.kind === 'pill') {
    const px = Math.max(9, 0.052 * U);
    const len = String(L.o?.text || 'Surface').length;
    return [Math.max(48, len * px * 0.42 + px * 2.4) + 14, px * 1.4 + 12];
  }
  if (L.kind === 'text') {
    const roleMul = L.o?.role === 'hero' ? 1.5 : L.o?.role === 'body' ? 0.58 : 1;
    const px = Math.max(8, 0.095 * U * roleMul);
    const lines = String(L.o?.text || 'Surface').split('\n');
    const maxLen = Math.max(...lines.map((ln) => ln.length), 1);
    return [Math.max(40, maxLen * px * 0.42) + 16, Math.max(24, lines.length * px * 0.7) + 14];
  }
  const sz = Math.max(18, 0.16 * U) * 0.65 + 12;
  return [sz, sz];
}
