import { useEffect, useRef, useState } from 'react';
import { applyShaderLayerToCanvas } from '../../render/shaderPipeline';
import { byTextPresetId } from '../../templates/textPresets';
import { createDefaultAnimator, createTextLayer } from '../../state/layerDefaults';
import { renderShotLayers } from '../../engine/kineticLayerRenderer';
import type { ShotLayer } from '../../state/types';

interface Props {
  kind: 'style' | 'recipe' | 'look' | 'material' | 'text-preset';
  id: string;
  label: string;
  subtitle?: string;
  active?: boolean;
  onClick: () => void;
}

const MATERIAL_GRADIENTS: Record<string, [string, string, string]> = {
  'liquid-chrome': ['#f8fafc', '#64748b', '#1e293b'],
  mercury: ['#e2e8f0', '#94a3b8', '#334155'],
  metal: ['#cbd5e1', '#475569', '#0f172a'],
  'holographic-foil': ['#f472b6', '#60a5fa', '#34d399'],
  holographic: ['#c084fc', '#38bdf8', '#f472b6'],
  neon: ['#22d3ee', '#0055ff', '#09090a'],
  'neon-sign': ['#f472b6', '#db2777', '#18181b'],
  fire: ['#fef08a', '#f97316', '#991b1b'],
  fireflies: ['#fde047', '#65a30d', '#14532d'],
  ice: ['#e0f2fe', '#38bdf8', '#0369a1'],
  frosted: ['#f8fafc', '#cbd5e1', '#94a3b8'],
  acrylic: ['#e0e7ff', '#818cf8', '#312e81'],
  inflated: ['#fbcfe8', '#ec4899', '#831843'],
  balloon: ['#bfdbfe', '#3b82f6', '#1e3a8a'],
  'vinyl-toy': ['#fde68a', '#f59e0b', '#78350f'],
  clay: ['#fed7aa', '#ea580c', '#431407'],
  ceramic: ['#f5f5f4', '#a8a29e', '#44403c'],
  jelly: ['#a7f3d0', '#10b981', '#064e3b'],
  fluffy: ['#fce7f3', '#f9a8d4', '#be185d'],
  cloud: ['#ffffff', '#dbeafe', '#93c5fd'],
  'cotton-candy': ['#fbcfe8', '#c4b5fd', '#93c5fd'],
  grass: ['#bbf7d0', '#22c55e', '#14532d'],
  wildflowers: ['#fde047', '#4ade80', '#ec4899'],
  pearls: ['#ffffff', '#f3e8ff', '#cbd5e1'],
  'cross-stitch': ['#fca5a5', '#ef4444', '#7f1d1d'],
  charcoal: ['#71717a', '#27272a', '#09090b'],
  pencil: ['#e4e4e7', '#a1a1aa', '#3f3f46'],
  risograph: ['#93c5fd', '#f43f5e', '#1e1b4b'],
  crt: ['#4ade80', '#166534', '#052e16'],
  particles: ['#c084fc', '#6366f1', '#0f172a'],
  'acid-blur': ['#bef264', '#22d3ee', '#7e22ce'],
};

function buildPreviewTextLayer(id: string): { layer: ShotLayer; restTime: number; duration: number } {
  const preset = byTextPresetId(id);
  const cat = preset?.category;
  const previewText = cat === '3d' || cat === 'path' ? 'KINETIC' : 'Kinetic';
  const base = createTextLayer(previewText);
  if (base.text) {
    base.text.size = cat === '3d' || cat === 'path' ? 0.17 : 0.22;
    base.text.weight = 700;
    base.text.presetId = id;
    if (preset) {
      const initParams: Record<string, number | string | boolean> = {};
      for (const p of preset.params) initParams[p.key] = p.def;
      base.text.presetParams = initParams;
    }
  }
  if (preset) {
    base.animators = (preset.animators ?? []).map(a => createDefaultAnimator(a));
    if (preset.repeater) {
      base.repeater = {
        copies: 4,
        distribution: 'stack',
        offsetX: 0.04,
        offsetY: 0.04,
        scaleStep: -0.04,
        rotateStep: 0,
        skewStep: 0,
        fadeStep: 0.14,
        delaySpread: 0.12,
        mirror: 'none',
        ...preset.repeater,
        on: true,
      };
    }
    if (preset.movement) {
      base.movement = {
        path: 'none',
        turnsPerSec: 0.25,
        radius: 0.2,
        phase: 0,
        ...preset.movement,
      };
    }
    if (base.text && preset.textPatch) {
      base.text = {
        ...base.text,
        ...preset.textPatch,
        ...(preset.textPatch.cycler
          ? { cycler: { ...preset.textPatch.cycler, words: ['MOTION', 'DESIGN'] } }
          : {}),
      };
    }
  }

  // Pick a representative mid-action resting frame per category so each tile is visually distinct at rest
  const restTime =
    cat === 'enter' || cat === 'pixel-assemble' || cat === 'transitions'
      ? 0.55
      : cat === 'exit'
        ? 0.45
        : cat === 'cycler'
          ? 1.28
          : cat === '3d' || cat === 'path' || cat === 'marquee'
            ? 0.85
            : 0.65;

  return { layer: base, restTime, duration: 2.4 };
}

/** Live Canvas 2D preview tile for Styles, Recipes, Materials, and Text Presets. */
export function EffectPreviewCard({ kind, id, label, subtitle, active = false, onClick }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    if (kind === 'material') {
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#121318');
      bg.addColorStop(1, '#1e2028');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const cols = MATERIAL_GRADIENTS[id] ?? ['#e2e8f0', '#64748b', '#1e293b'];
      const r = Math.min(w, h) * 0.34;
      const g = ctx.createRadialGradient(w * 0.42, h * 0.38, r * 0.1, w * 0.5, h * 0.5, r);
      g.addColorStop(0, cols[0]);
      g.addColorStop(0.55, cols[1]);
      g.addColorStop(1, cols[2]);
      ctx.save();
      if (id === 'neon' || id === 'neon-sign' || id === 'fireflies') {
        ctx.shadowColor = cols[0];
        ctx.shadowBlur = 14;
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (kind === 'text-preset') {
      const { layer: previewLayer, restTime, duration } = buildPreviewTextLayer(id);
      const drawAt = (t: number) => {
        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = '#131316';
        ctx.fillRect(0, 0, w, h);
        try {
          const rendered = renderShotLayers([previewLayer], null, w, h, t, duration, [], 0.65);
          if (rendered) ctx.drawImage(rendered, 0, 0);
        } catch {
          ctx.fillStyle = '#f4f5f6';
          ctx.font = '700 18px Inter, system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('Kinetic', w * 0.5, h * 0.5);
        }
      };

      if (!hovered) {
        drawAt(restTime);
        return;
      }

      let raf = 0;
      const start = performance.now();
      const tick = (now: number) => {
        const elapsed = ((now - start) / 1000) % duration;
        drawAt(elapsed);
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(raf);
    }

    // Style / Recipe / Look base card artwork
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#1e3a8a');
    grad.addColorStop(0.5, '#7c3aed');
    grad.addColorStop(1, '#ec4899');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath();
    ctx.roundRect(w * 0.24, h * 0.22, w * 0.52, h * 0.56, 8);
    ctx.fill();

    ctx.fillStyle = '#111827';
    ctx.font = '700 14px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Ag', w * 0.5, h * 0.5);

    if (kind === 'style' || kind === 'recipe') {
      try {
        applyShaderLayerToCanvas(ctx, w, h, id, kind === 'recipe', 0.85, 0.5, {});
      } catch { /* ignore in non-canvas environments */ }
    } else if (kind === 'look') {
      const mapId = id === 's-shadow' ? 'vignette'
        : id === 's-blur' || id === 's-glass' || id === 's-cglass' || id === 's-lens' ? 'blur'
        : id.replace(/^fx-/, '');
      try {
        applyShaderLayerToCanvas(ctx, w, h, mapId, false, 0.8, 0.5, {});
      } catch { /* ignore */ }
    }
  }, [kind, id, hovered]);

  return (
    <button
      type="button"
      className={`tpl eff-card${active ? ' on' : ''}`}
      title={subtitle ? `${label} — ${subtitle}` : label}
      aria-pressed={active}
      onClick={onClick}
      onMouseEnter={() => kind === 'text-preset' && setHovered(true)}
      onMouseLeave={() => kind === 'text-preset' && setHovered(false)}
    >
      <span className="th">
        <canvas ref={canvasRef} width={160} height={128} />
      </span>
      <span className="nm">{label}</span>
    </button>
  );
}
