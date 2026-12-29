import type { ProjectState, ShotLayer } from '../state/types';
import { getActiveShot } from '../state/shots';
import { shotEffectiveDuration } from '../engine/timing';

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function hexToLottieRgb(hex: string): [number, number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean.padEnd(6, '0');
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  return [Number(r.toFixed(3)), Number(g.toFixed(3)), Number(b.toFixed(3)), 1];
}

function pathPointsToSvgD(points: Array<{ x: number; y: number }>, W: number, H: number, closed: boolean): string {
  if (points.length === 0) return '';
  const px = (p: { x: number; y: number }) => `${(p.x * W).toFixed(1)},${(p.y * H).toFixed(1)}`;
  if (points.length === 1) return `M ${px(points[0])}`;
  let d = `M ${px(points[0])}`;
  for (let i = 1; i < points.length - 1; i++) {
    const midX = ((points[i].x + points[i + 1].x) * 0.5 * W).toFixed(1);
    const midY = ((points[i].y + points[i + 1].y) * 0.5 * H).toFixed(1);
    d += ` Q ${px(points[i])} ${midX},${midY}`;
  }
  d += ` L ${px(points[points.length - 1])}`;
  if (closed) d += ' Z';
  return d;
}

function renderLayerSvg(layer: ShotLayer, W: number, H: number): string {
  const cx = (0.5 + layer.x) * W;
  const cy = (0.5 + layer.y) * H;
  const sx = (layer.flipX ? -1 : 1) * layer.scale;
  const sy = (layer.flipY ? -1 : 1) * layer.scale;
  const transform = `translate(${cx.toFixed(1)}, ${cy.toFixed(1)}) rotate(${(layer.rotation || 0).toFixed(1)}) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
  const op = Math.max(0, Math.min(1, layer.opacity));

  if (layer.kind === 'text' && layer.text) {
    const fs = Math.round(layer.text.size * Math.min(W, H));
    const anchor = layer.text.align === 'left' ? 'start' : layer.text.align === 'right' ? 'end' : 'middle';
    return `<g transform="${transform}" opacity="${op}"><text fill="${esc(layer.text.color)}" font-family="${esc(layer.text.font)}" font-size="${fs}" font-weight="${layer.text.weight}" text-anchor="${anchor}" dominant-baseline="central">${esc(layer.text.content)}</text></g>`;
  }

  if (layer.kind === 'shape' && layer.shape) {
    const sw = layer.shape.width * W;
    const sh = layer.shape.height * H;
    const fill = esc(layer.shape.color || '#ffffff');
    if (layer.shape.kind === 'circle') {
      return `<g transform="${transform}" opacity="${op}"><ellipse cx="0" cy="0" rx="${(sw / 2).toFixed(1)}" ry="${(sh / 2).toFixed(1)}" fill="${fill}" /></g>`;
    }
    const rx = layer.shape.kind === 'capsule'
      ? Math.min(sw, sh) / 2
      : Math.min(sw, sh) * 0.5 * layer.shape.cornerRadius;
    return `<g transform="${transform}" opacity="${op}"><rect x="${(-sw / 2).toFixed(1)}" y="${(-sh / 2).toFixed(1)}" width="${sw.toFixed(1)}" height="${sh.toFixed(1)}" rx="${rx.toFixed(1)}" fill="${fill}" /></g>`;
  }

  if (layer.kind === 'vector' && layer.vector) {
    const v = layer.vector;
    const size = Math.min(W, H) * 0.42;
    const half = size * 0.5;
    if (v.preset === 'path' && v.points && v.points.length > 1) {
      const d = pathPointsToSvgD(v.points, W, H, Boolean(v.closed));
      const fill = v.closed ? esc(v.accentColor || v.color) : 'none';
      return `<g transform="${transform}" opacity="${op}"><path d="${d}" fill="${fill}" stroke="${esc(v.color)}" stroke-width="${v.strokeWidth ?? 4}" stroke-linecap="round" stroke-linejoin="round" /></g>`;
    }
    if (v.preset === 'badge-new') {
      const bw = size * 1.15;
      const bh = size * 0.48;
      return `<g transform="${transform}" opacity="${op}"><rect x="${(-bw / 2).toFixed(1)}" y="${(-bh / 2).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="${(bh / 2).toFixed(1)}" fill="${esc(v.accentColor || '#0055ff')}" /><text fill="${esc(v.color)}" font-family="Host Grotesk, sans-serif" font-size="${Math.round(bh * 0.46)}" font-weight="700" text-anchor="middle" dominant-baseline="central">${esc((v.label || 'NEW').toUpperCase())}</text></g>`;
    }
    if (v.preset === 'sparkle') {
      const pts: string[] = [];
      for (let i = 0; i < 8; i++) {
        const r = i % 2 === 0 ? half : half * 0.24;
        const a = (i * Math.PI) / 4 - Math.PI / 2;
        pts.push(`${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`);
      }
      return `<g transform="${transform}" opacity="${op}"><polygon points="${pts.join(' ')}" fill="${esc(v.color)}" /><circle cx="${(half * 0.55).toFixed(1)}" cy="${(-half * 0.55).toFixed(1)}" r="${(half * 0.14).toFixed(1)}" fill="${esc(v.accentColor || '#0055ff')}" /></g>`;
    }
    return `<g transform="${transform}" opacity="${op}"><circle cx="0" cy="0" r="${half.toFixed(1)}" fill="${esc(v.accentColor || '#0055ff')}" /></g>`;
  }

  return '';
}

/** Export the active shot's background, title, overlays, and vector/text/shape layers as a clean SVG. */
export function buildShotSvg(state: ProjectState, W: number, H: number): string {
  const shot = getActiveShot(state);
  const parts: string[] = [];

  if (!state.style.bg.transparent) {
    parts.push(`<rect width="${W}" height="${H}" fill="${esc(state.style.bg.c[0] || '#09090a')}" />`);
  }

  if (state.style.title.on && state.style.title.text) {
    const fs = Math.round((state.style.title.size || 0.08) * Math.min(W, H));
    const tx = 0.5 * W;
    const ty = (0.5 + (state.style.title.y || 0)) * H;
    parts.push(
      `<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" fill="${esc(state.style.title.color)}" font-family="${esc(state.style.title.font)}" font-size="${fs}" font-weight="${state.style.title.weight}" text-anchor="middle" dominant-baseline="central">${esc(state.style.title.text)}</text>`,
    );
  }

  for (const layer of shot.layers ?? []) {
    if (!layer.visible) continue;
    const svg = renderLayerSvg(layer, W, H);
    if (svg) parts.push(svg);
  }

  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">\n  ${parts.join('\n  ')}\n</svg>\n`;
}

/** Export the active shot's vector, shape, and text layers as a Lottie v5.9.0 JSON animation. */
export function buildShotLottie(state: ProjectState, W: number, H: number): Record<string, unknown> {
  const shot = getActiveShot(state);
  const fps = state.export.fps || 30;
  const dur = Math.max(0.5, shotEffectiveDuration(shot));
  const totalFrames = Math.max(1, Math.round(dur * fps));
  const layers: Record<string, unknown>[] = [];
  let ind = 1;

  for (const layer of (shot.layers ?? []).slice().reverse()) {
    if (!layer.visible || (layer.kind !== 'shape' && layer.kind !== 'vector' && layer.kind !== 'text')) continue;
    const ip = Math.round(layer.start * totalFrames);
    const op = Math.max(ip + 1, Math.round(layer.end * totalFrames));
    const cx = (0.5 + layer.x) * W;
    const cy = (0.5 + layer.y) * H;
    const baseRot = layer.rotation || 0;
    const spinDeg = (layer.vector?.spin ?? 0) * dur;
    const rotProp = spinDeg !== 0
      ? { a: 1, k: [{ t: ip, s: [baseRot], e: [baseRot + spinDeg] }, { t: op, s: [baseRot + spinDeg] }] }
      : { a: 0, k: baseRot };

    const sx = (layer.flipX ? -100 : 100) * layer.scale;
    const sy = (layer.flipY ? -100 : 100) * layer.scale;
    const pulseAmp = layer.vector?.pulse ?? 0;
    const scaleProp = pulseAmp > 0
      ? {
          a: 1,
          k: [
            { t: ip, s: [sx, sy, 100], e: [sx * (1 + pulseAmp), sy * (1 + pulseAmp), 100] },
            { t: Math.round((ip + op) / 2), s: [sx * (1 + pulseAmp), sy * (1 + pulseAmp), 100], e: [sx, sy, 100] },
            { t: op, s: [sx, sy, 100] },
          ],
        }
      : { a: 0, k: [sx, sy, 100] };

    const ks = {
      o: { a: 0, k: Math.round(layer.opacity * 100) },
      r: rotProp,
      p: { a: 0, k: [cx, cy, 0] },
      a: { a: 0, k: [0, 0, 0] },
      s: scaleProp,
    };

    if (layer.kind === 'text' && layer.text) {
      layers.push({
        ddd: 0,
        ind: ind++,
        ty: 5,
        nm: layer.name,
        sr: 1,
        ks,
        ip,
        op,
        st: ip,
        t: {
          d: {
            k: [
              {
                s: {
                  s: Math.round(layer.text.size * Math.min(W, H)),
                  f: layer.text.font.split(',')[0].replace(/['"]/g, '').trim() || 'Host Grotesk',
                  t: layer.text.content,
                  j: layer.text.align === 'left' ? 0 : layer.text.align === 'right' ? 1 : 2,
                  fc: hexToLottieRgb(layer.text.color).slice(0, 3),
                },
                t: 0,
              },
            ],
          },
        },
      });
    } else {
      const sw = layer.shape ? layer.shape.width * W : Math.min(W, H) * 0.42;
      const sh = layer.shape ? layer.shape.height * H : Math.min(W, H) * 0.42;
      const color = layer.shape?.color ?? layer.vector?.accentColor ?? layer.vector?.color ?? '#ffffff';
      const isEllipse = layer.shape?.kind === 'circle' || layer.vector?.preset === 'vinyl' || layer.vector?.preset === 'arrow-burst';
      const shapes: Record<string, unknown>[] = [];

      if (layer.vector?.preset === 'path' && layer.vector.points && layer.vector.points.length > 1) {
        const verts = layer.vector.points.map(p => [p.x * W, p.y * H]);
        const zeros = verts.map(() => [0, 0]);
        shapes.push({
          ty: 'sh',
          ks: { a: 0, k: { c: Boolean(layer.vector.closed), v: verts, i: zeros, o: zeros } },
        });
        shapes.push({
          ty: 'st',
          c: { a: 0, k: hexToLottieRgb(layer.vector.color) },
          o: { a: 0, k: 100 },
          w: { a: 0, k: layer.vector.strokeWidth ?? 4 },
          lc: 2,
          lj: 2,
        });
      } else {
        shapes.push(
          isEllipse
            ? { ty: 'el', p: { a: 0, k: [0, 0] }, s: { a: 0, k: [sw, sh] } }
            : { ty: 'rc', p: { a: 0, k: [0, 0] }, s: { a: 0, k: [sw, sh] }, r: { a: 0, k: Math.min(sw, sh) * 0.25 } },
        );
        shapes.push({ ty: 'fl', c: { a: 0, k: hexToLottieRgb(color) }, o: { a: 0, k: 100 } });
      }

      layers.push({
        ddd: 0,
        ind: ind++,
        ty: 4,
        nm: layer.name,
        sr: 1,
        ks,
        ip,
        op,
        st: ip,
        shapes: [{ ty: 'gr', nm: 'Group', it: [...shapes, { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } }] }],
      });
    }
  }

  return {
    v: '5.9.0',
    fr: fps,
    ip: 0,
    op: totalFrames,
    w: W,
    h: H,
    nm: state.name || 'Align',
    ddd: 0,
    assets: [],
    layers,
  };
}
