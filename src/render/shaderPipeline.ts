import type { ParamValue, ShaderRegion, ShotLayer } from '../state/types';
import type { GpuFxPass } from './Renderer';
import { GPU_FX_ID } from './shaders/fx.glsl';

export interface ShaderDef {
  id: string;
  name: string;
  category: 'film' | 'retro' | 'optics' | 'distort' | 'stylize' | 'color';
}

export interface ShaderRecipeDef {
  id: string;
  name: string;
  stack: Array<{ shaderId: string; intensity: number }>;
}

/** 58 Post-Processing Shaders */
export const SHADER_CATALOG: ShaderDef[] = [
  { id: 'grain', name: 'Grain', category: 'film' },
  { id: 'bloom', name: 'Bloom', category: 'optics' },
  { id: 'crt', name: 'CRT', category: 'retro' },
  { id: 'chromatic', name: 'Chromatic', category: 'optics' },
  { id: 'vhs', name: 'VHS', category: 'retro' },
  { id: 'halftone', name: 'Halftone', category: 'stylize' },
  { id: 'dither', name: 'Dither', category: 'retro' },
  { id: 'glyph-dither', name: 'Glyph Dither', category: 'stylize' },
  { id: 'pixelate', name: 'Pixelate', category: 'retro' },
  { id: 'glitch', name: 'Glitch', category: 'distort' },
  { id: 'pixel-sort', name: 'Pixel Sort', category: 'distort' },
  { id: 'gradient-map', name: 'Gradient Map', category: 'color' },
  { id: 'risograph', name: 'Risograph', category: 'stylize' },
  { id: 'blur', name: 'Blur', category: 'optics' },
  { id: 'lens-distortion', name: 'Lens Distortion', category: 'optics' },
  { id: 'edge-lens', name: 'Edge Lens', category: 'optics' },
  { id: 'trails', name: 'Trails', category: 'distort' },
  { id: 'outlines', name: 'Outlines', category: 'stylize' },
  { id: 'edge-detect', name: 'Edge Detect', category: 'stylize' },
  { id: 'scatter', name: 'Scatter', category: 'distort' },
  { id: 'emboss', name: 'Emboss', category: 'stylize' },
  { id: 'water', name: 'Water', category: 'distort' },
  { id: 'shatter', name: 'Shatter', category: 'distort' },
  { id: 'bokeh-blur', name: 'Bokeh Blur', category: 'optics' },
  { id: 'gooey-merge', name: 'Gooey Merge', category: 'distort' },
  { id: 'turbulence', name: 'Turbulence', category: 'distort' },
  { id: 'hatching', name: 'Hatching', category: 'stylize' },
  { id: 'light-rays', name: 'Light Rays', category: 'optics' },
  { id: 'light-leak', name: 'Light Leak', category: 'film' },
  { id: 'dust-scratches', name: 'Dust & Scratches', category: 'film' },
  { id: 'paper-texture', name: 'Paper Texture', category: 'film' },
  { id: 'cyanotype', name: 'Cyanotype', category: 'color' },
  { id: 'tone-layers', name: 'Tone Layers', category: 'color' },
  { id: 'kaleidoscope', name: 'Kaleidoscope', category: 'distort' },
  { id: 'posterize', name: 'Posterize', category: 'color' },
  { id: 'slice-shift', name: 'Slice Shift', category: 'distort' },
  { id: 'slice-stretch', name: 'Slice Stretch', category: 'distort' },
  { id: 'blob-tracking', name: 'Blob Tracking', category: 'stylize' },
  { id: 'block-swap', name: 'Block Swap', category: 'distort' },
  { id: 'mosaic', name: 'Mosaic', category: 'stylize' },
  { id: 'pixel-stretch', name: 'Pixel Stretch', category: 'distort' },
  { id: 'warp', name: 'Warp', category: 'distort' },
  { id: 'paper-cutout', name: 'Paper Cutout', category: 'stylize' },
  { id: 'ink-bleed', name: 'Ink Bleed', category: 'stylize' },
  { id: 'apple-ii', name: 'Apple II', category: 'retro' },
  { id: 'ntsc', name: 'NTSC', category: 'retro' },
  { id: 'jpeg-glitch', name: 'JPEG Glitch', category: 'retro' },
  { id: 'modulation', name: 'Modulation', category: 'distort' },
  { id: 'grid-split', name: 'Grid Split', category: 'distort' },
  { id: 'crystal-prism', name: 'Crystal Prism', category: 'optics' },
  { id: 'cubify', name: 'Cubify', category: 'stylize' },
  { id: 'elastic-grid', name: 'Elastic Grid', category: 'distort' },
  { id: 'star-glow', name: 'Star Glow', category: 'optics' },
  { id: 'camera-shake', name: 'Camera Shake', category: 'distort' },
  { id: 'pattern-refraction', name: 'Pattern Refraction', category: 'optics' },
  { id: 'progressive-blur', name: 'Progressive Blur', category: 'optics' },
  { id: 'vignette', name: 'Vignette', category: 'film' },
  { id: 'adjust', name: 'Adjust', category: 'color' },
];

/** 40 Multi-Shader Recipes */
export const SHADER_RECIPES: ShaderRecipeDef[] = [
  { id: 'grainy-riso', name: 'Grainy Riso', stack: [{ shaderId: 'risograph', intensity: 0.75 }, { shaderId: 'grain', intensity: 0.45 }, { shaderId: 'paper-texture', intensity: 0.35 }] },
  { id: 'figure-in-blue', name: 'Figure in Blue', stack: [{ shaderId: 'cyanotype', intensity: 0.85 }, { shaderId: 'bloom', intensity: 0.4 }] },
  { id: 'thermal-scan', name: 'Thermal Scan', stack: [{ shaderId: 'gradient-map', intensity: 0.9 }, { shaderId: 'crt', intensity: 0.4 }] },
  { id: 'thermal-camera', name: 'Thermal Camera', stack: [{ shaderId: 'gradient-map', intensity: 1.0 }, { shaderId: 'blur', intensity: 0.2 }, { shaderId: 'vignette', intensity: 0.5 }] },
  { id: 'bad-signal', name: 'Bad Signal', stack: [{ shaderId: 'vhs', intensity: 0.8 }, { shaderId: 'glitch', intensity: 0.65 }, { shaderId: 'chromatic', intensity: 0.5 }] },
  { id: 'star-burst', name: 'Star Burst', stack: [{ shaderId: 'star-glow', intensity: 0.85 }, { shaderId: 'bloom', intensity: 0.5 }] },
  { id: 'line-halftone', name: 'Line Halftone', stack: [{ shaderId: 'halftone', intensity: 0.85 }, { shaderId: 'adjust', intensity: 0.3 }] },
  { id: 'cotton-halftone', name: 'Cotton Halftone', stack: [{ shaderId: 'halftone', intensity: 0.7 }, { shaderId: 'paper-texture', intensity: 0.5 }] },
  { id: 'cyberpunk', name: 'Cyberpunk', stack: [{ shaderId: 'chromatic', intensity: 0.75 }, { shaderId: 'bloom', intensity: 0.7 }, { shaderId: 'crt', intensity: 0.45 }] },
  { id: 'led-dots', name: 'LED Dots', stack: [{ shaderId: 'pixelate', intensity: 0.65 }, { shaderId: 'halftone', intensity: 0.7 }, { shaderId: 'bloom', intensity: 0.4 }] },
  { id: 'teleshopping', name: 'Teleshopping', stack: [{ shaderId: 'ntsc', intensity: 0.75 }, { shaderId: 'vhs', intensity: 0.55 }] },
  { id: 'xerox', name: 'Xerox', stack: [{ shaderId: 'posterize', intensity: 0.85 }, { shaderId: 'grain', intensity: 0.65 }, { shaderId: 'paper-texture', intensity: 0.4 }] },
  { id: 'gameboy-camera', name: 'Gameboy Camera', stack: [{ shaderId: 'pixelate', intensity: 0.75 }, { shaderId: 'dither', intensity: 0.85 }] },
  { id: 'nokia-3310', name: 'Nokia 3310', stack: [{ shaderId: 'pixelate', intensity: 0.8 }, { shaderId: 'dither', intensity: 0.95 }] },
  { id: 'ps1', name: 'PS1', stack: [{ shaderId: 'pixelate', intensity: 0.55 }, { shaderId: 'posterize', intensity: 0.6 }, { shaderId: 'dither', intensity: 0.5 }] },
  { id: 'old-tape', name: 'Old Tape', stack: [{ shaderId: 'vhs', intensity: 0.75 }, { shaderId: 'dust-scratches', intensity: 0.55 }, { shaderId: 'vignette', intensity: 0.5 }] },
  { id: 'phosphor-ascii', name: 'Phosphor ASCII', stack: [{ shaderId: 'glyph-dither', intensity: 0.85 }, { shaderId: 'bloom', intensity: 0.55 }] },
  { id: 'ascii-cut', name: 'ASCII Cut', stack: [{ shaderId: 'glyph-dither', intensity: 0.9 }, { shaderId: 'posterize', intensity: 0.4 }] },
  { id: 'light-streaks', name: 'Light Streaks', stack: [{ shaderId: 'light-rays', intensity: 0.8 }, { shaderId: 'bloom', intensity: 0.6 }] },
  { id: 'y2k-ghost-glow', name: 'Y2K Ghost Glow', stack: [{ shaderId: 'bloom', intensity: 0.8 }, { shaderId: 'chromatic', intensity: 0.45 }, { shaderId: 'trails', intensity: 0.5 }] },
  { id: 'face-spin', name: 'Face Spin', stack: [{ shaderId: 'kaleidoscope', intensity: 0.65 }, { shaderId: 'chromatic', intensity: 0.4 }] },
  { id: 'acid-gradient', name: 'Acid Gradient', stack: [{ shaderId: 'gradient-map', intensity: 0.9 }, { shaderId: 'turbulence', intensity: 0.45 }] },
  { id: 'y2k-flash', name: 'Y2K Flash', stack: [{ shaderId: 'star-glow', intensity: 0.7 }, { shaderId: 'light-leak', intensity: 0.6 }, { shaderId: 'grain', intensity: 0.3 }] },
  { id: 'cute-fungus', name: 'Cute Fungus', stack: [{ shaderId: 'gooey-merge', intensity: 0.6 }, { shaderId: 'bloom', intensity: 0.55 }] },
  { id: 'a-kind-of-blue', name: 'A Kind of Blue', stack: [{ shaderId: 'cyanotype', intensity: 0.7 }, { shaderId: 'grain', intensity: 0.45 }, { shaderId: 'vignette', intensity: 0.45 }] },
  { id: 'grunge', name: 'Grunge', stack: [{ shaderId: 'dust-scratches', intensity: 0.8 }, { shaderId: 'grain', intensity: 0.75 }, { shaderId: 'ink-bleed', intensity: 0.5 }] },
  { id: 'blue-steel', name: 'Blue Steel', stack: [{ shaderId: 'cyanotype', intensity: 0.5 }, { shaderId: 'emboss', intensity: 0.55 }] },
  { id: 'glitch-blur', name: 'Glitch Blur', stack: [{ shaderId: 'glitch', intensity: 0.6 }, { shaderId: 'bokeh-blur', intensity: 0.55 }] },
  { id: 'luma-pulse', name: 'Luma Pulse', stack: [{ shaderId: 'bloom', intensity: 0.75 }, { shaderId: 'tone-layers', intensity: 0.6 }] },
  { id: 'cyanotype-print', name: 'Cyanotype Print', stack: [{ shaderId: 'cyanotype', intensity: 0.95 }, { shaderId: 'paper-texture', intensity: 0.55 }] },
  { id: 'newsprint', name: 'Newsprint', stack: [{ shaderId: 'halftone', intensity: 0.75 }, { shaderId: 'paper-texture', intensity: 0.65 }, { shaderId: 'dither', intensity: 0.35 }] },
  { id: 'comic-book', name: 'Comic Book', stack: [{ shaderId: 'outlines', intensity: 0.8 }, { shaderId: 'halftone', intensity: 0.6 }, { shaderId: 'posterize', intensity: 0.65 }] },
  { id: 'blueprint', name: 'Blueprint', stack: [{ shaderId: 'edge-detect', intensity: 0.85 }, { shaderId: 'cyanotype', intensity: 0.9 }] },
  { id: 'super-8', name: 'Super 8', stack: [{ shaderId: 'grain', intensity: 0.7 }, { shaderId: 'light-leak', intensity: 0.5 }, { shaderId: 'vignette', intensity: 0.65 }] },
  { id: 'cctv', name: 'CCTV', stack: [{ shaderId: 'crt', intensity: 0.7 }, { shaderId: 'pixelate', intensity: 0.35 }, { shaderId: 'vignette', intensity: 0.7 }] },
  { id: 'night-vision', name: 'Night Vision', stack: [{ shaderId: 'apple-ii', intensity: 0.8 }, { shaderId: 'grain', intensity: 0.65 }, { shaderId: 'vignette', intensity: 0.75 }] },
  { id: 'datamosh', name: 'Datamosh', stack: [{ shaderId: 'pixel-sort', intensity: 0.75 }, { shaderId: 'jpeg-glitch', intensity: 0.8 }, { shaderId: 'block-swap', intensity: 0.5 }] },
  { id: 'hologram', name: 'Hologram', stack: [{ shaderId: 'crt', intensity: 0.6 }, { shaderId: 'chromatic', intensity: 0.7 }, { shaderId: 'bloom', intensity: 0.6 }] },
  { id: 'dreamy-bokeh', name: 'Dreamy Bokeh', stack: [{ shaderId: 'bokeh-blur', intensity: 0.65 }, { shaderId: 'bloom', intensity: 0.65 }, { shaderId: 'light-leak', intensity: 0.4 }] },
  { id: 'kaleido-trip', name: 'Kaleido Trip', stack: [{ shaderId: 'kaleidoscope', intensity: 0.85 }, { shaderId: 'crystal-prism', intensity: 0.65 }, { shaderId: 'chromatic', intensity: 0.5 }] },
];

let workCanvas: HTMLCanvasElement | null = null;
let workCtx: CanvasRenderingContext2D | null = null;

function ensureWork(w: number, h: number): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  if (!workCanvas) {
    workCanvas = document.createElement('canvas');
    workCtx = workCanvas.getContext('2d', { willReadFrequently: true });
  }
  if (!workCtx) return null;
  if (workCanvas.width !== w || workCanvas.height !== h) {
    workCanvas.width = w;
    workCanvas.height = h;
  }
  return workCtx;
}

function applySingleShader(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  shaderId: string,
  intensity: number,
  time: number,
  _params: Record<string, ParamValue>,
): void {
  const amt = Math.max(0, Math.min(1.5, intensity));
  if (amt <= 0.01) return;

  switch (shaderId) {
    case 'blur':
    case 'bokeh-blur':
    case 'progressive-blur':
    case 'gooey-merge': {
      const px = Math.max(1, amt * (shaderId === 'bokeh-blur' ? 10 : 7));
      const wCtx = ensureWork(w, h);
      if (!wCtx || !workCanvas) break;
      wCtx.clearRect(0, 0, w, h);
      wCtx.filter = `blur(${px.toFixed(1)}px)`;
      wCtx.drawImage(ctx.canvas, 0, 0);
      wCtx.filter = 'none';
      ctx.save();
      ctx.globalAlpha = Math.min(1, amt);
      ctx.drawImage(workCanvas, 0, 0);
      ctx.restore();
      break;
    }
    case 'bloom':
    case 'star-glow':
    case 'light-rays': {
      const wCtx = ensureWork(w, h);
      if (!wCtx || !workCanvas) break;
      wCtx.clearRect(0, 0, w, h);
      wCtx.filter = `blur(${(6 + amt * 12).toFixed(1)}px) brightness(1.35)`;
      wCtx.drawImage(ctx.canvas, 0, 0);
      wCtx.filter = 'none';
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = Math.min(0.85, amt * 0.65);
      ctx.drawImage(workCanvas, 0, 0);
      ctx.restore();
      break;
    }
    case 'pixelate':
    case 'mosaic':
    case 'cubify': {
      const step = Math.max(2, Math.round(2 + amt * 18));
      const sw = Math.max(1, Math.floor(w / step));
      const sh = Math.max(1, Math.floor(h / step));
      const wCtx = ensureWork(w, h);
      if (!wCtx || !workCanvas) break;
      wCtx.clearRect(0, 0, w, h);
      wCtx.imageSmoothingEnabled = false;
      wCtx.drawImage(ctx.canvas, 0, 0, sw, sh);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(workCanvas, 0, 0, sw, sh, 0, 0, w, h);
      ctx.restore();
      break;
    }
    case 'chromatic':
    case 'crystal-prism':
    case 'pattern-refraction': {
      const shift = Math.max(1, Math.round(amt * 8));
      const wCtx = ensureWork(w, h);
      if (!wCtx || !workCanvas) break;
      wCtx.clearRect(0, 0, w, h);
      wCtx.drawImage(ctx.canvas, 0, 0);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.25 * Math.min(1, amt);
      ctx.drawImage(workCanvas, shift, 0);
      ctx.drawImage(workCanvas, -shift, 0);
      ctx.restore();
      break;
    }
    case 'glitch':
    case 'slice-shift':
    case 'slice-stretch':
    case 'block-swap':
    case 'jpeg-glitch':
    case 'vhs':
    case 'ntsc': {
      const slices = Math.max(4, Math.round(6 + amt * 14));
      const wCtx = ensureWork(w, h);
      if (!wCtx || !workCanvas) break;
      wCtx.clearRect(0, 0, w, h);
      wCtx.drawImage(ctx.canvas, 0, 0);
      const tick = Math.floor(time * 12);
      for (let i = 0; i < slices; i++) {
        const sy = Math.floor(((Math.sin(i * 17.3 + tick * 3.1) * 0.5 + 0.5) * h));
        const sh = Math.max(2, Math.floor((h / slices) * 0.45));
        const dx = Math.round(Math.sin(i * 9.7 + tick * 5.3) * amt * 24);
        ctx.drawImage(workCanvas, 0, sy, w, sh, dx, sy, w, sh);
      }
      if (shaderId === 'vhs' || shaderId === 'ntsc') {
        ctx.save();
        ctx.fillStyle = `rgba(255,255,255,${(0.06 * amt).toFixed(3)})`;
        for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1);
        ctx.restore();
      }
      break;
    }
    case 'crt':
    case 'apple-ii': {
      ctx.save();
      // Subtle phosphor glow + visible scanlines (works on both dark and light backgrounds)
      ctx.fillStyle = `rgba(0,0,0,${(0.35 * amt).toFixed(3)})`;
      for (let y = 0; y < h; y += 3) ctx.fillRect(0, y, w, 1);
      ctx.fillStyle = shaderId === 'apple-ii'
        ? `rgba(56,255,120,${(0.14 * amt).toFixed(3)})`
        : `rgba(120,210,255,${(0.08 * amt).toFixed(3)})`;
      for (let y = 1; y < h; y += 3) ctx.fillRect(0, y, w, 1);
      if (shaderId === 'apple-ii') {
        ctx.globalCompositeOperation = 'color';
        ctx.fillStyle = `rgba(40,255,110,${(0.72 * amt).toFixed(3)})`;
        ctx.fillRect(0, 0, w, h);
      }
      ctx.restore();
      break;
    }
    case 'halftone':
    case 'risograph':
    case 'hatching':
    case 'glyph-dither': {
      const cell = Math.max(6, Math.round(12 - amt * 4));
      const img = ctx.getImageData(0, 0, w, h);
      const data = img.data;
      ctx.save();
      if (shaderId === 'glyph-dither') {
        const glyphs = ' .:-=+*#%@';
        ctx.fillStyle = `rgba(10,12,16,${Math.min(0.92, 0.55 + amt * 0.35).toFixed(3)})`;
        ctx.fillRect(0, 0, w, h);
        ctx.font = `700 ${cell}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (let y = 0; y < h; y += cell) {
          for (let x = 0; x < w; x += cell) {
            const idx = (y * w + x) * 4;
            const r0 = data[idx], g0 = data[idx + 1], b0 = data[idx + 2];
            const lum = (r0 * 0.299 + g0 * 0.587 + b0 * 0.114) / 255;
            const ch = glyphs[Math.min(glyphs.length - 1, Math.floor(lum * glyphs.length))];
            ctx.fillStyle = `rgb(${Math.min(255, r0 + 40)},${Math.min(255, g0 + 55)},${Math.min(255, b0 + 40)})`;
            ctx.fillText(ch, x + cell * 0.5, y + cell * 0.5);
          }
        }
      } else if (shaderId === 'hatching') {
        ctx.strokeStyle = `rgba(240,244,255,${Math.min(0.85, 0.3 + amt * 0.5).toFixed(3)})`;
        ctx.lineWidth = 1.2;
        for (let y = 0; y < h; y += cell) {
          for (let x = 0; x < w; x += cell) {
            const idx = (y * w + x) * 4;
            const lum = (data[idx] * 0.299 + data[idx + 1] * 0.587 + data[idx + 2] * 0.114) / 255;
            if (lum > 0.15) {
              ctx.beginPath();
              ctx.moveTo(x, y + cell);
              ctx.lineTo(x + cell * lum, y + cell * (1 - lum));
              ctx.stroke();
            }
          }
        }
      } else {
        // Halftone / Risograph: luminous colored dots scaled by brightness so they pop on dark AND light scenes
        ctx.fillStyle = `rgba(10,10,14,${Math.min(0.82, amt * 0.65).toFixed(3)})`;
        ctx.fillRect(0, 0, w, h);
        for (let y = 0; y < h; y += cell) {
          for (let x = 0; x < w; x += cell) {
            const idx = (y * w + x) * 4;
            const r0 = data[idx], g0 = data[idx + 1], b0 = data[idx + 2];
            const lum = (r0 * 0.299 + g0 * 0.587 + b0 * 0.114) / 255;
            const rad = Math.max(0.8, (0.15 + lum * 0.42) * cell);
            ctx.fillStyle = shaderId === 'risograph'
              ? (lum > 0.45 ? '#ff4d6d' : '#38bdf8')
              : `rgb(${r0},${g0},${b0})`;
            ctx.beginPath();
            ctx.arc(x + cell * 0.5, y + cell * 0.5, rad, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.restore();
      break;
    }
    case 'dither':
    case 'posterize':
    case 'tone-layers': {
      const img = ctx.getImageData(0, 0, w, h);
      const d = img.data;
      const levels = shaderId === 'dither' ? 3 : Math.max(2, Math.round(8 - amt * 5));
      const step = 255 / (levels - 1);
      for (let i = 0; i < d.length; i += 4) {
        const bias = shaderId === 'dither' ? (((i >> 2) % 4) - 1.5) * 24 * amt : 0;
        d[i] = Math.max(0, Math.min(255, Math.round((d[i] + bias) / step) * step));
        d[i + 1] = Math.max(0, Math.min(255, Math.round((d[i + 1] + bias) / step) * step));
        d[i + 2] = Math.max(0, Math.min(255, Math.round((d[i + 2] + bias) / step) * step));
      }
      ctx.putImageData(img, 0, 0);
      break;
    }
    case 'cyanotype':
    case 'gradient-map': {
      const img = ctx.getImageData(0, 0, w, h);
      const d = img.data;
      const mix = Math.min(1, amt);
      for (let i = 0; i < d.length; i += 4) {
        const lum = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) / 255;
        const tr = shaderId === 'cyanotype' ? lum * 185 : Math.min(255, lum * 320);
        const tg = shaderId === 'cyanotype' ? 40 + lum * 200 : Math.sin(lum * Math.PI) * 210;
        const tb = shaderId === 'cyanotype' ? 95 + lum * 160 : (1 - lum) * 220 + 35;
        d[i] = d[i] * (1 - mix) + tr * mix;
        d[i + 1] = d[i + 1] * (1 - mix) + tg * mix;
        d[i + 2] = d[i + 2] * (1 - mix) + tb * mix;
      }
      ctx.putImageData(img, 0, 0);
      break;
    }
    case 'edge-detect':
    case 'outlines':
    case 'emboss': {
      const img = ctx.getImageData(0, 0, w, h);
      const src = new Uint8ClampedArray(img.data);
      const dst = img.data;
      const mix = Math.min(1, amt);
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const i = (y * w + x) * 4;
          const iR = i + 4;
          const iD = i + w * 4;
          const gx = (src[iR] - src[i]) * 0.299 + (src[iR + 1] - src[i + 1]) * 0.587 + (src[iR + 2] - src[i + 2]) * 0.114;
          const gy = (src[iD] - src[i]) * 0.299 + (src[iD + 1] - src[i + 1]) * 0.587 + (src[iD + 2] - src[i + 2]) * 0.114;
          if (shaderId === 'emboss') {
            const v = Math.max(0, Math.min(255, 128 + (gx + gy) * 2.2));
            dst[i] = src[i] * (1 - mix) + v * mix;
            dst[i + 1] = src[i + 1] * (1 - mix) + v * mix;
            dst[i + 2] = src[i + 2] * (1 - mix) + v * mix;
          } else {
            const mag = Math.min(255, Math.hypot(gx, gy) * 3.4);
            const inv = shaderId === 'outlines' ? 255 - mag : mag;
            dst[i] = src[i] * (1 - mix) + inv * mix;
            dst[i + 1] = src[i + 1] * (1 - mix) + inv * mix;
            dst[i + 2] = src[i + 2] * (1 - mix) + inv * mix;
          }
        }
      }
      ctx.putImageData(img, 0, 0);
      break;
    }
    case 'water':
    case 'turbulence':
    case 'warp':
    case 'modulation':
    case 'elastic-grid': {
      const wCtx = ensureWork(w, h);
      if (!wCtx || !workCanvas) break;
      wCtx.clearRect(0, 0, w, h);
      wCtx.drawImage(ctx.canvas, 0, 0);
      const stripH = 4;
      const amp = amt * (shaderId === 'water' ? 14 : 20);
      const freq = shaderId === 'modulation' ? 0.08 : 0.035;
      ctx.clearRect(0, 0, w, h);
      for (let y = 0; y < h; y += stripH) {
        const dx = Math.sin(y * freq + time * 4.2) * amp;
        ctx.drawImage(workCanvas, 0, y, w, stripH, dx, y, w, stripH);
      }
      break;
    }
    case 'lens-distortion':
    case 'edge-lens': {
      const wCtx = ensureWork(w, h);
      if (!wCtx || !workCanvas) break;
      wCtx.clearRect(0, 0, w, h);
      wCtx.drawImage(ctx.canvas, 0, 0);
      const zoom = 1 + amt * 0.16;
      ctx.save();
      ctx.translate(w * 0.5, h * 0.5);
      ctx.scale(zoom, zoom);
      ctx.drawImage(workCanvas, -w * 0.5, -h * 0.5);
      ctx.restore();
      break;
    }
    case 'trails': {
      const wCtx = ensureWork(w, h);
      if (!wCtx || !workCanvas) break;
      wCtx.clearRect(0, 0, w, h);
      wCtx.drawImage(ctx.canvas, 0, 0);
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (let i = 1; i <= 4; i++) {
        ctx.globalAlpha = Math.max(0.08, (0.35 * amt) / i);
        ctx.drawImage(workCanvas, i * 8 * amt, i * 3 * amt);
      }
      ctx.restore();
      break;
    }
    case 'pixel-sort':
    case 'pixel-stretch': {
      const wCtx = ensureWork(w, h);
      if (!wCtx || !workCanvas) break;
      wCtx.clearRect(0, 0, w, h);
      wCtx.drawImage(ctx.canvas, 0, 0);
      const band = Math.max(3, Math.round(6 - amt * 2));
      const stretch = Math.round(amt * w * 0.18);
      for (let y = 0; y < h; y += band) {
        const s = Math.sin(y * 0.13 + time * 2.5) * 0.5 + 0.5;
        if (s > 0.35) {
          const sx = Math.floor(s * (w - 8));
          ctx.drawImage(workCanvas, sx, y, 2, band, sx, y, stretch, band);
        }
      }
      break;
    }
    case 'scatter':
    case 'shatter':
    case 'grid-split': {
      const wCtx = ensureWork(w, h);
      if (!wCtx || !workCanvas) break;
      wCtx.clearRect(0, 0, w, h);
      wCtx.drawImage(ctx.canvas, 0, 0);
      const cols = shaderId === 'grid-split' ? 4 : 7;
      const rows = shaderId === 'grid-split' ? 4 : 6;
      const cw = w / cols;
      const ch = h / rows;
      ctx.clearRect(0, 0, w, h);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const seed = r * 31 + c * 17;
          const dx = Math.sin(seed + time * 2) * amt * 18;
          const dy = Math.cos(seed * 1.3 + time * 2) * amt * 18;
          ctx.drawImage(workCanvas, c * cw, r * ch, cw, ch, c * cw + dx, r * ch + dy, cw, ch);
        }
      }
      break;
    }
    case 'camera-shake': {
      const wCtx = ensureWork(w, h);
      if (!wCtx || !workCanvas) break;
      wCtx.clearRect(0, 0, w, h);
      wCtx.drawImage(ctx.canvas, 0, 0);
      const dx = Math.sin(time * 37.3) * amt * 14;
      const dy = Math.cos(time * 29.1) * amt * 10;
      ctx.save();
      ctx.translate(dx, dy);
      ctx.drawImage(workCanvas, 0, 0);
      ctx.restore();
      break;
    }
    case 'blob-tracking':
    case 'paper-cutout':
    case 'ink-bleed':
    case 'adjust': {
      const wCtx = ensureWork(w, h);
      if (!wCtx || !workCanvas) break;
      wCtx.clearRect(0, 0, w, h);
      const filterStr =
        shaderId === 'ink-bleed'
          ? `blur(${(1.5 * amt).toFixed(1)}px) contrast(${(1.4 + amt * 0.8).toFixed(2)})`
          : shaderId === 'paper-cutout'
            ? `contrast(${(1.6 + amt).toFixed(2)}) saturate(${(1.2 + amt * 0.4).toFixed(2)})`
            : `contrast(${(1.15 + amt * 0.45).toFixed(2)}) saturate(${(1.25 + amt * 0.6).toFixed(2)})`;
      wCtx.filter = filterStr;
      wCtx.drawImage(ctx.canvas, 0, 0);
      wCtx.filter = 'none';
      ctx.drawImage(workCanvas, 0, 0);
      break;
    }
    case 'light-leak': {
      ctx.save();
      const grad = ctx.createRadialGradient(w * 0.15, h * 0.2, 0, w * 0.15, h * 0.2, Math.max(w, h) * 0.75);
      grad.addColorStop(0, `rgba(255,140,60,${(0.42 * amt).toFixed(3)})`);
      grad.addColorStop(0.5, `rgba(255,60,150,${(0.2 * amt).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
      break;
    }
    case 'vignette': {
      ctx.save();
      const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.25, w * 0.5, h * 0.5, Math.max(w, h) * 0.7);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, `rgba(0,0,0,${(0.65 * Math.min(1, amt)).toFixed(3)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
      break;
    }
    case 'kaleidoscope': {
      const wCtx = ensureWork(w, h);
      if (!wCtx || !workCanvas) break;
      wCtx.clearRect(0, 0, w, h);
      wCtx.drawImage(ctx.canvas, 0, 0);
      ctx.save();
      ctx.globalAlpha = Math.min(0.85, amt);
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(workCanvas, 0, 0, w * 0.5, h, 0, 0, w * 0.5, h);
      ctx.restore();
      break;
    }
    case 'grain':
    case 'dust-scratches':
    case 'paper-texture':
    default: {
      const img = ctx.getImageData(0, 0, w, h);
      const d = img.data;
      const strength = (shaderId === 'paper-texture' ? 28 : 44) * Math.min(1.2, amt);
      let seed = Math.floor(time * 24) * 2654435761 + 1013904223;
      for (let i = 0; i < d.length; i += 4) {
        seed = (seed * 1664525 + 1013904223) | 0;
        const n = ((seed >>> 16) / 65535 - 0.5) * 2 * strength;
        d[i] = Math.max(0, Math.min(255, d[i] + n));
        d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
        d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
      }
      ctx.putImageData(img, 0, 0);
      if (shaderId === 'dust-scratches') {
        ctx.save();
        ctx.strokeStyle = `rgba(255,255,255,${(0.28 * amt).toFixed(3)})`;
        ctx.lineWidth = 1;
        for (let k = 0; k < 6; k++) {
          const sx = ((Math.sin(k * 73.1 + Math.floor(time * 8)) * 0.5 + 0.5) * w);
          ctx.beginPath();
          ctx.moveTo(sx, 0);
          ctx.lineTo(sx + (k % 2 === 0 ? 2 : -2), h);
          ctx.stroke();
        }
        ctx.restore();
      }
      break;
    }
  }
}

/**
 * Apply a Shader or Recipe layer onto a target 2D canvas, optionally clipped to a rounded ShaderRegion.
 */
export function applyShaderLayerToCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  shaderId: string,
  isRecipe: boolean,
  intensity: number,
  time: number,
  params: Record<string, ParamValue>,
  region?: ShaderRegion,
): void {
  const stack = isRecipe
    ? (SHADER_RECIPES.find(r => r.id === shaderId)?.stack ?? [{ shaderId: 'grain', intensity: 0.5 }])
    : [{ shaderId, intensity }];

  const hasSubRegion = region && (region.w < 0.99 || region.h < 0.99 || region.radius > 0);
  if (hasSubRegion && region) {
    ctx.save();
    const rw = region.w * w;
    const rh = region.h * h;
    const rx = region.x * w - rw * 0.5;
    const ry = region.y * h - rh * 0.5;
    const r = Math.min(rw, rh) * 0.5 * Math.max(0, Math.min(1, region.radius));
    ctx.beginPath();
    ctx.roundRect(rx, ry, rw, rh, r);
    ctx.clip();
  }

  for (const step of stack) {
    applySingleShader(ctx, w, h, step.shaderId, step.intensity * intensity, time, params);
  }

  if (hasSubRegion) {
    ctx.restore();
  }
}

/**
 * Partition active visible shot layers into leading GPU-accelerated shader passes
 * and any remaining 2D layers (text/shape/media/vector or `glyph-dither`).
 * When `remainingLayers` is empty, the entire shot layer stack runs 100% on the GPU
 * with zero GPU -> CPU -> GPU round-trip.
 */
export function splitGpuShaderLayers(
  layers: ShotLayer[] | undefined,
  localTime: number,
  duration: number,
): { gpuPasses: GpuFxPass[]; remainingLayers: ShotLayer[] } {
  if (!layers || layers.length === 0) return { gpuPasses: [], remainingLayers: [] };
  const normT = duration > 0 ? (localTime % duration) / duration : 0;
  const active = layers.filter(l => l.visible && normT >= l.start && normT <= l.end);
  if (active.length === 0) return { gpuPasses: [], remainingLayers: [] };

  const gpuPasses: GpuFxPass[] = [];
  let splitIdx = active.length;

  for (let i = 0; i < active.length; i++) {
    const layer = active[i];
    if (layer.kind !== 'style' && layer.kind !== 'shader') {
      splitIdx = i;
      break;
    }
    const stack = Array.isArray(layer.styles)
      ? layer.styles
      : layer.shader
        ? [layer.shader]
        : [];
    const layerPasses: GpuFxPass[] = [];
    let allGpu = true;
    for (const entry of stack) {
      if ((entry as { isLookSection?: boolean }).isLookSection || entry.id.startsWith('v-')) continue;
      const steps = entry.isRecipe
        ? (SHADER_RECIPES.find(r => r.id === entry.id)?.stack ?? [{ shaderId: 'grain', intensity: 0.5 }])
        : [{ shaderId: entry.id, intensity: 1 }];
      for (const step of steps) {
        const effectId = GPU_FX_ID[step.shaderId];
        if (!effectId) {
          allGpu = false;
          break;
        }
        layerPasses.push({
          effectId,
          intensity: step.intensity * entry.intensity,
          time: localTime * (entry.speed || 1),
          opacity: Math.max(0, Math.min(1, layer.opacity)),
          region: layer.shader?.region,
        });
      }
      if (!allGpu) break;
    }
    if (!allGpu) {
      splitIdx = i;
      break;
    }
    gpuPasses.push(...layerPasses);
  }

  return {
    gpuPasses,
    remainingLayers: active.slice(splitIdx),
  };
}
