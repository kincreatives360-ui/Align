import type {
  CardMaterial,
  MediaItem,
  ShapeKind,
  ShotLayer,
} from '../state/types';
import {
  evalMovementPath,
  evalRepeaterInstances,
  evalUnitAnimators,
} from './layerAnimators';
import { applyShaderLayerToCanvas } from '../render/shaderPipeline';
import { elementFor } from '../media/mediaSource';
import { renderSwashTextLayer } from './swashTextEngine';
import { drawVectorNetwork2D } from './vectorNetwork';

export const MATERIAL_CATALOG: Array<{ id: CardMaterial; label: string; group: string }> = [
  { id: 'none', label: 'None', group: 'Basic' },
  { id: 'frosted', label: 'Frosted Glass', group: 'Glass' },
  { id: 'acrylic', label: 'Acrylic', group: 'Glass' },
  { id: 'liquid-chrome', label: 'Liquid Chrome', group: 'Metal' },
  { id: 'metal', label: 'Brushed Metal', group: 'Metal' },
  { id: 'mercury', label: 'Mercury', group: 'Metal' },
  { id: 'holographic-foil', label: 'Holographic Foil', group: 'Iridescent' },
  { id: 'holographic', label: 'Holographic', group: 'Iridescent' },
  { id: 'neon', label: 'Neon', group: 'Glow' },
  { id: 'neon-sign', label: 'Neon Sign', group: 'Glow' },
  { id: 'fire', label: 'Fire', group: 'Glow' },
  { id: 'fireflies', label: 'Fireflies', group: 'Glow' },
  { id: 'inflated', label: 'Inflated', group: '3D Tactile' },
  { id: 'balloon', label: 'Balloon', group: '3D Tactile' },
  { id: 'vinyl-toy', label: 'Vinyl Toy', group: '3D Tactile' },
  { id: 'clay', label: 'Clay', group: '3D Tactile' },
  { id: 'ceramic', label: 'Ceramic', group: '3D Tactile' },
  { id: 'jelly', label: 'Jelly', group: '3D Tactile' },
  { id: 'fluffy', label: 'Fluffy', group: 'Organic' },
  { id: 'cloud', label: 'Cloud', group: 'Organic' },
  { id: 'cotton-candy', label: 'Cotton Candy', group: 'Organic' },
  { id: 'grass', label: 'Grass', group: 'Organic' },
  { id: 'wildflowers', label: 'Wildflowers', group: 'Organic' },
  { id: 'pearls', label: 'Pearls', group: 'Organic' },
  { id: 'cross-stitch', label: 'Cross Stitch', group: 'Craft' },
  { id: 'charcoal', label: 'Charcoal', group: 'Craft' },
  { id: 'pencil', label: 'Pencil', group: 'Craft' },
  { id: 'risograph', label: 'Risograph', group: 'Craft' },
  { id: 'crt', label: 'CRT', group: 'Digital' },
  { id: 'particles', label: 'Particles', group: 'Digital' },
  { id: 'acid-blur', label: 'Acid Blur', group: 'Digital' },
  { id: 'ice', label: 'Ice', group: 'Elemental' },
];

const SCRAMBLE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%&*';

const svgImageCache = new Map<string, HTMLImageElement>();

function getSvgImage(markup: string): HTMLImageElement | null {
  if (typeof Image === 'undefined' || !markup.trim()) return null;
  const cached = svgImageCache.get(markup);
  if (cached) return cached.complete && cached.naturalWidth > 0 ? cached : null;
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
  svgImageCache.set(markup, img);
  return null;
}

function drawVectorLayerInstance(
  ctx: CanvasRenderingContext2D,
  layer: ShotLayer,
  w: number,
  h: number,
  tInst: number,
): void {
  const vec = layer.vector;
  if (!vec) return;
  const size = Math.min(w, h) * 0.42;
  const half = size * 0.5;
  const spinDeg = (vec.spin ?? 0) * tInst;
  const pulseAmp = vec.pulse ?? 0;
  const pulseScale = pulseAmp > 0 ? 1 + Math.sin(tInst * Math.PI * 2.2) * pulseAmp : 1;

  ctx.save();
  if (spinDeg !== 0) ctx.rotate((spinDeg * Math.PI) / 180);
  if (pulseScale !== 1) ctx.scale(pulseScale, pulseScale);

  const primary = vec.color || '#ffffff';
  const accent = vec.accentColor || '#0055ff';
  const primaryFill = applyMaterialFill(ctx, layer.material, primary, size, size, tInst);

  if (vec.preset === 'path' && vec.network && vec.network.segments.length > 0) {
    drawVectorNetwork2D(
      ctx,
      vec.network,
      w,
      h,
      primary,
      accent,
      Math.max(1, (vec.strokeWidth ?? 4) * (Math.min(w, h) / 600)),
      Boolean(vec.closed),
    );
    ctx.restore();
    return;
  }

  if (vec.preset === 'custom' && vec.svgMarkup) {
    const img = getSvgImage(vec.svgMarkup);
    if (img) {
      ctx.drawImage(img, -half, -half, size, size);
    }
    ctx.restore();
    return;
  }

  switch (vec.preset) {
    case 'sparkle': {
      ctx.fillStyle = primaryFill;
      ctx.beginPath();
      const spikes = 4;
      for (let i = 0; i < spikes * 2; i++) {
        const r = i % 2 === 0 ? half : half * 0.24;
        const a = (i * Math.PI) / spikes - Math.PI / 2;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(half * 0.55, -half * 0.55, half * 0.14, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'badge-new': {
      const bw = size * 1.15;
      const bh = size * 0.48;
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.roundRect(-bw / 2, -bh / 2, bw, bh, bh / 2);
      ctx.fill();
      ctx.fillStyle = primary;
      ctx.font = `700 ${Math.round(bh * 0.46)}px "Host Grotesk", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText((vec.label || 'NEW').toUpperCase(), 0, 1);
      break;
    }
    case 'arrow-burst': {
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(0, 0, half, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = primary;
      ctx.lineWidth = Math.max(3, size * 0.08);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-half * 0.36, half * 0.36);
      ctx.lineTo(half * 0.32, -half * 0.32);
      ctx.moveTo(-half * 0.08, -half * 0.32);
      ctx.lineTo(half * 0.32, -half * 0.32);
      ctx.lineTo(half * 0.32, half * 0.08);
      ctx.stroke();
      break;
    }
    case 'vinyl': {
      ctx.fillStyle = '#141418';
      ctx.beginPath();
      ctx.arc(0, 0, half, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = Math.max(1.5, size * 0.015);
      for (const frac of [0.82, 0.68, 0.54]) {
        ctx.beginPath();
        ctx.arc(0, 0, half * frac, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(0, 0, half * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.arc(0, 0, half * 0.09, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'star-seal': {
      const pts = 12;
      ctx.fillStyle = accent;
      ctx.beginPath();
      for (let i = 0; i < pts * 2; i++) {
        const r = i % 2 === 0 ? half : half * 0.8;
        const a = (i * Math.PI) / pts;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      if (vec.label) {
        ctx.fillStyle = primary;
        ctx.font = `700 ${Math.round(size * 0.2)}px "Host Grotesk", system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(vec.label.toUpperCase(), 0, 1);
      }
      break;
    }
  }
  ctx.restore();
}

function traceShapePath(
  ctx: CanvasRenderingContext2D,
  kind: ShapeKind,
  w: number,
  h: number,
  cornerRadius: number,
): void {
  const hw = w / 2;
  const hh = h / 2;
  ctx.beginPath();
  switch (kind) {
    case 'circle': {
      ctx.ellipse(0, 0, hw, hh, 0, 0, Math.PI * 2);
      break;
    }
    case 'capsule': {
      const r = Math.min(hw, hh);
      ctx.roundRect(-hw, -hh, w, h, r);
      break;
    }
    case 'triangle': {
      ctx.moveTo(0, -hh);
      ctx.lineTo(hw, hh);
      ctx.lineTo(-hw, hh);
      ctx.closePath();
      break;
    }
    case 'diamond': {
      ctx.moveTo(0, -hh);
      ctx.lineTo(hw, 0);
      ctx.lineTo(0, hh);
      ctx.lineTo(-hw, 0);
      ctx.closePath();
      break;
    }
    case 'pentagon':
    case 'hexagon': {
      const sides = kind === 'pentagon' ? 5 : 6;
      for (let i = 0; i < sides; i++) {
        const a = (i / sides) * Math.PI * 2 - Math.PI / 2;
        const px = Math.cos(a) * hw;
        const py = Math.sin(a) * hh;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      break;
    }
    case 'star': {
      const spikes = 5;
      for (let i = 0; i < spikes * 2; i++) {
        const a = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
        const rScale = i % 2 === 0 ? 1 : 0.45;
        const px = Math.cos(a) * hw * rScale;
        const py = Math.sin(a) * hh * rScale;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      break;
    }
    case 'rectangle':
    default: {
      const r = Math.min(hw, hh) * Math.max(0, Math.min(1, cornerRadius));
      ctx.roundRect(-hw, -hh, w, h, r);
      break;
    }
  }
}

function applyMaterialFill(
  ctx: CanvasRenderingContext2D,
  material: CardMaterial | undefined,
  baseColor: string,
  w: number,
  h: number,
  time: number,
): string | CanvasGradient {
  if (!material || material === 'none') return baseColor;
  const g = ctx.createLinearGradient(-w * 0.5, -h * 0.5, w * 0.5, h * 0.5);
  const shift = (Math.sin(time * 1.4) * 0.5 + 0.5) * 0.35;
  switch (material) {
    case 'liquid-chrome':
    case 'mercury':
    case 'metal':
      g.addColorStop(0, '#eef2f7');
      g.addColorStop(0.35 + shift * 0.2, '#64748b');
      g.addColorStop(0.65, '#f8fafc');
      g.addColorStop(1, '#334155');
      return g;
    case 'holographic-foil':
    case 'holographic':
      g.addColorStop(0, '#f472b6');
      g.addColorStop(0.33, '#60a5fa');
      g.addColorStop(0.66, '#34d399');
      g.addColorStop(1, '#c084fc');
      return g;
    case 'fire':
      g.addColorStop(0, '#fef08a');
      g.addColorStop(0.5, '#f97316');
      g.addColorStop(1, '#dc2626');
      return g;
    case 'ice':
      g.addColorStop(0, '#e0f2fe');
      g.addColorStop(0.5, '#7dd3fc');
      g.addColorStop(1, '#0284c7');
      return g;
    case 'neon':
    case 'neon-sign':
      ctx.shadowColor = baseColor;
      ctx.shadowBlur = 18;
      return baseColor;
    case 'frosted':
      ctx.shadowColor = 'rgba(224,242,254,0.55)';
      ctx.shadowBlur = 10;
      g.addColorStop(0, 'rgba(255,255,255,0.92)');
      g.addColorStop(0.5, baseColor);
      g.addColorStop(1, 'rgba(203,213,225,0.85)');
      return g;
    case 'acrylic':
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.22 + shift * 0.3, baseColor);
      g.addColorStop(0.6, '#ffffff');
      g.addColorStop(1, baseColor);
      return g;
    case 'ceramic':
      g.addColorStop(0, '#f8fafc');
      g.addColorStop(0.4, baseColor);
      g.addColorStop(1, '#94a3b8');
      return g;
    case 'fluffy':
    case 'cloud':
      ctx.shadowColor = 'rgba(255,255,255,0.65)';
      ctx.shadowBlur = 14;
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.6, '#e2e8f0');
      g.addColorStop(1, '#cbd5e1');
      return g;
    case 'cotton-candy':
      g.addColorStop(0, '#fbcfe8');
      g.addColorStop(0.5, '#c4b5fd');
      g.addColorStop(1, '#bae6fd');
      return g;
    case 'grass':
      g.addColorStop(0, '#86efac');
      g.addColorStop(0.55, '#22c55e');
      g.addColorStop(1, '#14532d');
      return g;
    case 'wildflowers':
      g.addColorStop(0, '#fde047');
      g.addColorStop(0.35, '#fb7185');
      g.addColorStop(0.7, '#a78bfa');
      g.addColorStop(1, '#34d399');
      return g;
    case 'pearls':
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.4 + shift * 0.2, '#f5d0fe');
      g.addColorStop(0.75, '#e0f2fe');
      g.addColorStop(1, '#e2e8f0');
      return g;
    case 'cross-stitch':
    case 'risograph':
      g.addColorStop(0, baseColor);
      g.addColorStop(0.5, '#fb7185');
      g.addColorStop(1, '#1d4ed8');
      return g;
    case 'charcoal':
    case 'pencil':
      g.addColorStop(0, '#52525b');
      g.addColorStop(0.5, '#27272a');
      g.addColorStop(1, '#09090b');
      return g;
    case 'crt':
      ctx.shadowColor = 'rgba(56,189,248,0.6)';
      ctx.shadowBlur = 10;
      g.addColorStop(0, '#38bdf8');
      g.addColorStop(0.5, '#4ade80');
      g.addColorStop(1, '#f43f5e');
      return g;
    case 'particles':
    case 'fireflies':
      ctx.shadowColor = '#fde047';
      ctx.shadowBlur = 16;
      g.addColorStop(0, '#fef9c3');
      g.addColorStop(0.5, '#facc15');
      g.addColorStop(1, '#f97316');
      return g;
    case 'acid-blur':
      ctx.filter = 'blur(2.5px)';
      g.addColorStop(0, '#a3e635');
      g.addColorStop(0.5, '#22d3ee');
      g.addColorStop(1, '#e879f9');
      return g;
    case 'clay':
    case 'inflated':
    case 'balloon':
    case 'vinyl-toy':
    case 'jelly':
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.28, baseColor);
      g.addColorStop(1, '#111827');
      return g;
    default:
      return baseColor;
  }
}

function drawSelectionAnnotation(
  ctx: CanvasRenderingContext2D,
  sel: NonNullable<NonNullable<ShotLayer['text']>['selection']>,
  boxW: number,
  boxH: number,
  time: number,
): void {
  if (!sel || sel.type === 'none') return;
  const hw = boxW * 0.55;
  const hh = boxH * 0.65;
  ctx.save();
  ctx.strokeStyle = sel.color || '#3b82f6';
  ctx.fillStyle = sel.color || '#3b82f6';
  ctx.lineWidth = sel.thickness || 2.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (sel.type) {
    case 'frame-select':
    case 'transform-select':
    case 'phone-select': {
      ctx.strokeRect(-hw, -hh, hw * 2, hh * 2);
      const hs = 5;
      for (const [cx, cy] of [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]]) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cx - hs / 2, cy - hs / 2, hs, hs);
        ctx.strokeRect(cx - hs / 2, cy - hs / 2, hs, hs);
      }
      break;
    }
    case 'corners-select':
    case 'brackets': {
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
      ctx.setLineDash([6, 4]);
      ctx.lineDashOffset = -time * 24;
      ctx.strokeRect(-hw, -hh, hw * 2, hh * 2);
      break;
    }
    case 'hand-underline': {
      ctx.beginPath();
      ctx.moveTo(-hw, hh);
      ctx.quadraticCurveTo(0, hh + 6, hw, hh - 2);
      ctx.stroke();
      break;
    }
    case 'scribble-out': {
      ctx.beginPath();
      ctx.moveTo(-hw, 2);
      ctx.bezierCurveTo(-hw * 0.3, -10, hw * 0.3, 12, hw, -3);
      ctx.stroke();
      break;
    }
    case 'circle-it':
    case 'hand-box': {
      ctx.beginPath();
      ctx.ellipse(0, 0, hw * 1.08, hh * 1.15, -0.03, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'marker': {
      ctx.globalAlpha = 0.28;
      ctx.fillRect(-hw, -hh * 0.75, hw * 2, hh * 1.5);
      break;
    }
    case 'caret-select': {
      const blink = Math.sin(time * 6) > 0 ? 1 : 0.2;
      ctx.globalAlpha = blink;
      ctx.beginPath();
      ctx.moveTo(hw + 6, -hh);
      ctx.lineTo(hw + 6, hh);
      ctx.stroke();
      break;
    }
    case 'spotlight': {
      const grad = ctx.createRadialGradient(0, 0, hw * 0.2, 0, 0, hw * 1.3);
      grad.addColorStop(0, 'rgba(255,255,255,0.28)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(-hw * 1.3, -hh * 1.5, hw * 2.6, hh * 3);
      break;
    }
    case 'vector-scan':
    default: {
      const scanY = -hh + ((time * 0.7) % 1) * (hh * 2);
      ctx.strokeRect(-hw, -hh, hw * 2, hh * 2);
      ctx.beginPath();
      ctx.moveTo(-hw, scanY);
      ctx.lineTo(hw, scanY);
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

function drawTextLayerInstance(
  ctx: CanvasRenderingContext2D,
  layer: ShotLayer,
  w: number,
  h: number,
  localTime: number,
  duration: number,
  audioLevel: number,
  overrideColor?: string,
): void {
  const tCfg = layer.text;
  if (!tCfg) return;

  if (
    tCfg.presetId ||
    (tCfg.shape3d && tCfg.shape3d.type !== 'none') ||
    (tCfg.path && tCfg.path.type !== 'none') ||
    (tCfg.deform && tCfg.deform.type !== 'none') ||
    (tCfg.selection && tCfg.selection.type !== 'none') ||
    tCfg.cycler?.on ||
    (tCfg.marquee && tCfg.marquee !== 'none')
  ) {
    if (renderSwashTextLayer(ctx, layer, w, h, localTime, duration, audioLevel, overrideColor)) {
      return;
    }
  }

  // Word Cycler resolution
  let activeText = tCfg.content || 'Kinetic Type';
  if (tCfg.cycler?.on && tCfg.cycler.words.length > 0) {
    const stepDur = Math.max(0.2, tCfg.cycler.hold + tCfg.cycler.transition);
    const idx = Math.floor(localTime / stepDur) % tCfg.cycler.words.length;
    activeText = tCfg.cycler.words[idx] || activeText;
  }

  const fontSize = Math.max(10, tCfg.size * Math.min(w, h));
  const wght = tCfg.axes?.wght ?? tCfg.weight ?? 700;
  ctx.font = `${Math.round(wght)} ${fontSize.toFixed(1)}px ${tCfg.font || 'Inter, system-ui, sans-serif'}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';

  const splitMode = layer.animators[0]?.split ?? 'letters';
  const units =
    splitMode === 'whole'
      ? [activeText]
      : splitMode === 'lines'
        ? activeText.split('\n')
        : splitMode === 'words'
          ? activeText.split(/\s+/)
          : [...activeText];

  const totalW = ctx.measureText(activeText).width + Math.max(0, activeText.length - 1) * (tCfg.letterSpacing * fontSize);
  const lineH = fontSize * (tCfg.lineHeight || 1.1);

  if (tCfg.selection && tCfg.selection.type !== 'none') {
    drawSelectionAnnotation(ctx, tCfg.selection, Math.max(80, totalW), lineH, localTime);
  }

  // Marquee offset
  let marqueeDx = 0;
  let marqueeDy = 0;
  if (tCfg.marquee === 'ticker') {
    marqueeDx = (((localTime * 0.25) % 1) - 0.5) * w * 1.4;
  } else if (tCfg.marquee === 'credits') {
    marqueeDy = (0.5 - ((localTime * 0.18) % 1)) * h * 1.2;
  }

  let cursorX = -totalW / 2 + marqueeDx;
  const totalUnits = Math.max(1, units.length);

  for (let i = 0; i < totalUnits; i++) {
    let unitStr = units[i];
    const anim = evalUnitAnimators(layer.animators, i, totalUnits, localTime, duration, audioLevel);

    if (anim.scrambleAmt > 0.05 && unitStr.trim()) {
      const charIdx = Math.floor(localTime * 20 + i * 7) % SCRAMBLE_CHARS.length;
      if (Math.sin(i * 13.7 + localTime * 15) * 0.5 + 0.5 < anim.scrambleAmt) {
        unitStr = SCRAMBLE_CHARS[charIdx];
      }
    }

    const unitW = ctx.measureText(unitStr).width + (splitMode === 'words' ? fontSize * 0.28 : 0);
    let ux = cursorX + unitW / 2;
    let uy = marqueeDy;

    // Text Path offsets
    if (tCfg.path && tCfg.path.type !== 'none') {
      const uNorm = totalUnits > 1 ? i / (totalUnits - 1) : 0.5;
      const amp = tCfg.path.amplitude * h;
      const freq = tCfg.path.frequency;
      if (tCfg.path.type === 'wave') {
        uy += Math.sin(uNorm * Math.PI * 2 * freq + localTime * 3) * amp;
      } else if (tCfg.path.type === 'arc') {
        uy -= Math.sin(uNorm * Math.PI) * amp;
      } else if (tCfg.path.type === 'serpentine') {
        uy += Math.cos(uNorm * Math.PI * 3 * freq + localTime * 2.5) * amp;
      }
    }

    // Text Deform offsets
    if (tCfg.deform && tCfg.deform.type !== 'none') {
      const uNorm = totalUnits > 1 ? (i / (totalUnits - 1)) * 2 - 1 : 0;
      const amt = tCfg.deform.amount;
      if (tCfg.deform.type === 'flag') {
        uy += Math.sin(uNorm * Math.PI * 2 + localTime * 3 * tCfg.deform.speed) * fontSize * 0.45 * amt;
      } else if (tCfg.deform.type === 'arc' || tCfg.deform.type === 'arch') {
        uy += (uNorm * uNorm - 0.35) * fontSize * 1.2 * amt;
      } else if (tCfg.deform.type === 'drip') {
        uy += Math.max(0, Math.sin(i * 4.7 + localTime * 2)) * fontSize * 0.8 * amt;
      }
    }

    // 3D Text Shape projection
    let zScale = 1;
    let zAlpha = 1;
    if (tCfg.shape3d && tCfg.shape3d.type !== 'none') {
      const angle = (i / totalUnits) * Math.PI * 2 + localTime * tCfg.shape3d.speed;
      const rad = Math.min(w, h) * 0.28;
      if (tCfg.shape3d.type === 'ring' || tCfg.shape3d.type === 'sphere' || tCfg.shape3d.type === 'helix') {
        ux = Math.sin(angle) * rad;
        uy += tCfg.shape3d.type === 'helix' ? ((i / totalUnits) - 0.5) * h * 0.45 : Math.cos(angle) * rad * Math.sin((tCfg.shape3d.tiltX * Math.PI) / 180);
        const depth = Math.cos(angle);
        zScale = 0.72 + (depth * 0.5 + 0.5) * 0.45;
        zAlpha = 1 - Math.max(0, -depth) * tCfg.shape3d.depthTint;
      }
    }

    ctx.save();
    ctx.translate(ux + anim.dx, uy + anim.dy);
    ctx.rotate((anim.rot * Math.PI) / 180);
    ctx.transform(1, 0, anim.skewX, 1, 0, 0);
    ctx.scale(anim.sx * zScale, anim.sy * zScale);
    ctx.globalAlpha *= Math.max(0, Math.min(1, anim.opacity * zAlpha));

    if (anim.blur > 0.2) ctx.filter = `blur(${anim.blur.toFixed(1)}px)`;
    if (anim.glow > 0.2) {
      ctx.shadowColor = overrideColor || tCfg.color;
      ctx.shadowBlur = anim.glow;
    }

    const baseFill = overrideColor || tCfg.color || '#ffffff';
    ctx.fillStyle = applyMaterialFill(ctx, layer.material, baseFill, unitW, fontSize, localTime);

    if (layer.decorations?.shadow?.on) {
      ctx.shadowColor = layer.decorations.shadow.color;
      ctx.shadowBlur = layer.decorations.shadow.blur;
      ctx.shadowOffsetX = layer.decorations.shadow.offsetX;
      ctx.shadowOffsetY = layer.decorations.shadow.offsetY;
    }

    if (layer.decorations?.outline?.on) {
      ctx.strokeStyle = layer.decorations.outline.color;
      ctx.lineWidth = layer.decorations.outline.width;
      ctx.strokeText(unitStr, 0, 0);
    }

    ctx.fillText(unitStr, 0, 0);
    ctx.restore();

    cursorX += unitW + tCfg.letterSpacing * fontSize + anim.trackingOffset * fontSize;
  }
}

let layerCanvas: HTMLCanvasElement | null = null;
let layerCtx: CanvasRenderingContext2D | null = null;

/**
 * Composite all visible ShotLayer entries (text, shape, media, shader/recipe)
 * onto an output HTMLCanvasElement matching `(w, h)`.
 * Returns null if the shot has no visible layers.
 */
export function renderShotLayers(
  layers: ShotLayer[] | undefined,
  baseCanvas: HTMLCanvasElement | null,
  w: number,
  h: number,
  localTime: number,
  duration: number,
  mediaItems: MediaItem[],
  audioLevel = 0,
): HTMLCanvasElement | null {
  if (!layers || layers.length === 0 || typeof document === 'undefined') return null;
  const normT = duration > 0 ? (localTime % duration) / duration : 0;
  const active = layers.filter(l => l.visible && normT >= l.start && normT <= l.end);
  if (active.length === 0) return null;

  if (!layerCanvas) {
    layerCanvas = document.createElement('canvas');
    layerCtx = layerCanvas.getContext('2d', { willReadFrequently: true });
  }
  if (!layerCtx) return null;
  if (layerCanvas.width !== w || layerCanvas.height !== h) {
    layerCanvas.width = w;
    layerCanvas.height = h;
  }

  const ctx = layerCtx;
  ctx.clearRect(0, 0, w, h);
  if (baseCanvas) {
    ctx.drawImage(baseCanvas, 0, 0, w, h);
  }

  for (const layer of active) {
    if (layer.kind === 'style' || layer.kind === 'shader') {
      const stack = Array.isArray(layer.styles)
        ? layer.styles
        : layer.shader
          ? [layer.shader]
          : [];
      for (const entry of stack) {
        if ((entry as { isLookSection?: boolean }).isLookSection || entry.id.startsWith('v-')) continue;
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity));
        applyShaderLayerToCanvas(
          ctx,
          w,
          h,
          entry.id,
          Boolean(entry.isRecipe),
          entry.intensity,
          localTime * (entry.speed || 1),
          entry.params,
          layer.shader?.region,
        );
        ctx.restore();
      }
      continue;
    }

    const instances = evalRepeaterInstances(layer.repeater, localTime);
    for (let idx = instances.length - 1; idx >= 0; idx--) {
      const inst = instances[idx];
      const tInst = Math.max(0, localTime + inst.timeOffset);
      const mov = evalMovementPath(layer.movement, tInst);

      ctx.save();
      const rawBlend = inst.blendMode || layer.blendMode || 'normal';
      const canvasBlend = rawBlend === 'add' ? 'lighter' : rawBlend === 'normal' ? 'source-over' : rawBlend;
      ctx.globalCompositeOperation = canvasBlend as GlobalCompositeOperation;
      ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity * inst.opacity));

      const cx = (0.5 + layer.x) * w + (inst.dx + mov.dx) * w;
      const cy = (0.5 + layer.y) * h + (inst.dy + mov.dy) * h;
      ctx.translate(cx, cy);
      ctx.rotate(((layer.rotation + inst.rot + mov.rotDelta) * Math.PI) / 180);
      if (inst.skew !== 0) ctx.transform(1, 0, Math.tan((inst.skew * Math.PI) / 180), 1, 0, 0);
      const sx = (layer.flipX ? -1 : 1) * layer.scale * inst.scale;
      const sy = (layer.flipY ? -1 : 1) * (inst.mirrorY ?? 1) * layer.scale * inst.scale;
      ctx.scale(sx, sy);

      if (layer.kind === 'text' && layer.text) {
        drawTextLayerInstance(ctx, layer, w, h, tInst, duration, audioLevel, inst.color);
      } else {
        const anim = layer.animators.length > 0
          ? evalUnitAnimators(layer.animators, 0, 1, tInst, duration, audioLevel)
          : null;
        if (anim) {
          ctx.translate(anim.dx, anim.dy);
          ctx.rotate((anim.rot * Math.PI) / 180);
          if (anim.skewX !== 0) ctx.transform(1, 0, anim.skewX, 1, 0, 0);
          ctx.scale(anim.sx, anim.sy);
          ctx.globalAlpha *= Math.max(0, Math.min(1, anim.opacity));
          if (anim.blur > 0.2) ctx.filter = `blur(${anim.blur.toFixed(1)}px)`;
          if (anim.glow > 0.2) {
            ctx.shadowColor = inst.color || layer.shape?.color || layer.vector?.color || '#ffffff';
            ctx.shadowBlur = anim.glow;
          }
        }
        if (layer.kind === 'shape' && layer.shape) {
          const sw = layer.shape.width * w;
          const sh = layer.shape.height * h;
          traceShapePath(ctx, layer.shape.kind, sw, sh, layer.shape.cornerRadius);
          const fillCol = inst.color || layer.shape.color || '#eac1ff';
          ctx.fillStyle = applyMaterialFill(ctx, layer.material, fillCol, sw, sh, tInst);
          if (layer.decorations?.shadow?.on) {
            ctx.shadowColor = layer.decorations.shadow.color;
            ctx.shadowBlur = layer.decorations.shadow.blur;
            ctx.shadowOffsetX = layer.decorations.shadow.offsetX;
            ctx.shadowOffsetY = layer.decorations.shadow.offsetY;
          }
          ctx.fill();
          if (layer.decorations?.outline?.on) {
            ctx.strokeStyle = layer.decorations.outline.color;
            ctx.lineWidth = layer.decorations.outline.width;
            ctx.stroke();
          }
        } else if (layer.kind === 'media' && layer.media) {
          const item = mediaItems.find(m => m.id === layer.media?.mediaId);
          const el = item ? elementFor(item) : null;
          if (el) {
            const mw = w * 0.6;
            const mh = h * 0.6;
            ctx.save();
            ctx.beginPath();
            ctx.roundRect(-mw / 2, -mh / 2, mw, mh, Math.min(mw, mh) * 0.5 * layer.media.cornerRadius);
            ctx.clip();
            ctx.drawImage(el, -mw / 2, -mh / 2, mw, mh);
            ctx.restore();
          }
        } else if (layer.kind === 'vector' && layer.vector) {
          drawVectorLayerInstance(ctx, layer, w, h, tInst);
        }
      }

      ctx.restore();
    }
  }

  return layerCanvas;
}
