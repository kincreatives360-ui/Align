import type { CardPose, Env, P } from '../templates/types';
import { mat4, TAU, D2R, clamp01 } from './math';
import { safeEase } from './safeEase';

/**
 * Layout utilities for computing per-card poses.
 * Ported from the reference engine.js layout logic.
 */

/** Get numeric value from ParamValue. */
function num(v: any, def = 0): number {
  return typeof v === 'number' ? v : def;
}

/** Compute the group matrix for pose/transform/pan. */
export function groupMatrix(P: P, p: number): Float32Array | null {
  const pan = Math.round(num(P.panSpeed)) * p * TAU;
  const x = num(P.offX) + (num(P.panX) ? num(P.panX) * Math.sin(pan) : 0);
  const z = num(P.offZ) + (num(P.panZ) ? num(P.panZ) * Math.sin(pan + Math.PI / 2) - num(P.panZ) : 0);

  const ry = num(P.poseRy) * D2R + (num(P.spin) ? Math.round(num(P.spin)) * p * TAU : 0);
  const rx = num(P.poseRx) * D2R;
  const rz = num(P.poseRz) * D2R;
  const s = num(P.scale, 1);

  if (!x && !num(P.offY) && !z && !rx && !ry && !rz && s === 1) return null;

  const m = mat4.model(x, num(P.offY), z, rx, ry, rz, 1, 1);
  return s === 1 ? m : mat4.mul(m, mat4.scaling(s, s, s));
}

/** Compute bend values for a card. */
export function bendFor(P: P, L: CardPose, p: number, k: number): { bend: number; bendY: number } {
  const flex = num(P.flex) ? num(P.flex) * Math.sin(TAU * (Math.round(num(P.flexSpeed)) * p + k * (num(P.flexOffset, 0.25)))) : 0;
  const extra = num(P.bend) + flex;
  const ax = typeof P.bendAxis === 'string' && P.bendAxis ? P.bendAxis : 'h';
  return {
    bend: (num(L.bend) || 0) + (ax === 'v' ? 0 : extra),
    bendY: (num(L.bendY) || 0) + (ax === 'h' ? 0 : extra),
  };
}

/** Animation in order. */
export function animOrder(P: P, n: number, E: Env): number[] {
  const idx = Array.from({ length: n }, (_, i) => i);
  if (String(P.animOrder) === 'center') return idx.map(i => Math.abs(i - (n - 1) / 2));
  if (String(P.animOrder) === 'random') {
    const r = idx.map(i => E.rnd(i, 21));
    const sorted = idx.slice().sort((a, b) => r[a] - r[b]);
    const slot: number[] = [];
    sorted.forEach((i, k) => { slot[i] = k; });
    return slot;
  }
  return idx;
}

/**
 * Apply animation-in effects to a card.
 * Returns { o0, blur0, ay, dz, local, sc0 }
 */
export function applyAnimIn(
  P: P,
  k: number,
  Tc: number,
  n: number,
  E: Env,
  o0: number,
  blur0: number,
  sc0: number
): { o0: number; blur0: number; ay: number; dz: number; local: Float32Array | null; sc0: number } {
  if (!num(P.animIn)) return { o0, blur0, ay: 0, dz: 0, local: null, sc0 };

  const anim = animOrder(P, n, E);
  const aEase = safeEase(String(P.animEase) || 'outQuint');
  const e = aEase(clamp01((Tc - anim[k % n] * num(P.animStagger)) / Math.max(0.01, num(P.animDur))));
  const q = 1 - e;
  const st2 = String(P.animStyle);

  let local: Float32Array | null = null;
  let ay = 0;
  let dz = 0;

  if (st2 === 'fade') o0 *= e;
  else if (st2 === 'rise') ay = -q * 1.1;
  else if (st2 === 'fall') ay = q * 1.6;
  else if (st2 === 'fly') dz += -q * 5;
  else if (st2 === 'scale') sc0 *= 0.35 + 0.65 * e;
  else if (st2 === 'spin') {
    local = mat4.rotY(q * Math.PI);
    sc0 *= 0.7 + 0.3 * e;
  }
  else if (st2 === 'pop') o0 *= clamp01(e * 2.2);
  blur0 += q * 0.5;

  return { o0, blur0, ay, dz, local, sc0 };
}

/** Apply per-card tilt (rx, ry, rz). */
export function applyTilt(P: P, k: number, E: Env, p: number): { tx: number; ty: number; tz: number } {
  const tx = num(P.tiltX) +
    (num(P.tiltRand) ? (E.rnd(k, 11) - 0.5) * 2 * num(P.tiltRand) : 0) +
    (num(P.tiltSway) ? Math.sin(TAU * Math.round(num(P.swaySpeed)) * p + k * 1.3) * num(P.tiltSway) : 0);

  const ty = num(P.tiltY) +
    (num(P.tiltRand) ? (E.rnd(k, 12) - 0.5) * 2 * num(P.tiltRand) : 0) +
    (num(P.tiltSway) ? Math.cos(TAU * Math.round(num(P.swaySpeed)) * p + k * 1.3) * num(P.tiltSway) * 0.6 : 0);

  const tz = num(P.tiltZ) +
    (num(P.tiltRand) ? (E.rnd(k, 13) - 0.5) * 2 * num(P.tiltRand) : 0);

  return { tx, ty, tz };
}

/** Apply shape (ramp, stagger). */
export function applyShape(P: P, k: number, n: number, h: number): { sY: number; sZ: number } {
  const odd = k % 2 ? 1 : -1;
  const sY = (num(P.ramp) ? num(P.ramp) * (n > 1 ? k / (n - 1) - 0.5 : 0) * h * 2 : 0) +
    (num(P.staggerY) ? odd * num(P.staggerY) * h * 0.5 : 0);
  const sZ = num(P.staggerZ) ? odd * num(P.staggerZ) * 0.5 : 0;
  return { sY, sZ };
}

/** Apply card spin. */
export function applySpin(P: P, k: number, p: number): number {
  return num(P.cardSpin) ? Math.round(num(P.cardSpin)) * p * TAU + (num(P.spinOffset) || 0) * k * TAU : 0;
}

/** Apply wave displacement. */
export function applyWave(P: P, px: number, py: number, p: number): { dz: number; ay: number; wave: Float32Array | null } {
  if (!num(P.waveDepth)) return { dz: 0, ay: 0, wave: null };

  const ripple = String(P.waveStyle) === 'ripple';
  const u = ripple ? Math.hypot(px, py) : String(P.waveDir) === 'v' ? py : px;
  const kf = (num(P.waveFreq) || 1) * Math.PI;
  const arg = u * kf - TAU * Math.round(num(P.waveSpeed)) * p;
  const A = num(P.waveDepth) * 0.5;
  const dz = A * Math.sin(arg);
  const slope = Math.atan(A * kf * Math.cos(arg)) * 0.8;

  let wave: Float32Array | null = null;
  if (ripple) {
    const d = Math.hypot(px, py) || 1;
    wave = mat4.mul(mat4.rotY(-slope * px / d), mat4.rotX(slope * py / d));
  } else {
    wave = String(P.waveDir) === 'v' ? mat4.rotX(slope) : mat4.rotY(-slope);
  }

  const ay = ripple ? 0 : (String(P.waveDir) === 'v' ? slope : 0);
  return { dz, ay, wave };
}

/** Apply displacement (dispZ, dispY). */
export function applyDisplacement(P: P, p: number, k: number, mode: 'normal' | 'organic' = 'normal'): { dz: number; ay: number } {
  let dz = 0;
  let ay = 0;
  const phase = TAU * (Math.round(num(P.dispSpeed)) * p + k * (num(P.dispOffset) || 0));
  if (mode === 'organic') {
    if (num(P.dispZ)) dz += num(P.dispZ) * (Math.sin(phase) * 0.68 + Math.sin(phase * 2 + k * 0.37) * 0.32);
    if (num(P.dispY)) ay += num(P.dispY) * (Math.sin(phase + 0.25) * 0.68 + Math.sin(phase * 2 + k * 0.61 + 0.25) * 0.32);
  } else {
    if (num(P.dispZ)) dz += num(P.dispZ) * Math.sin(phase);
    if (num(P.dispY)) ay += num(P.dispY) * Math.sin(phase + 0.25);
  }
  return { dz, ay };
}

/* ------------------------------------------------------------------ */
/* Labels, title, logo rendering                                      */
/* ------------------------------------------------------------------ */

import type { OverlayAnchor, OverlayLayer, ProjectState } from '../state/types';
import { Renderer } from '../render/Renderer';
import { hexToRgb } from './math';
import { clipLength } from './timing';
import { canvasContentBounds } from './composition';
import { isTextAnimation } from '../templates/textAnimations';
import { drawKineticTitle } from './kineticText';

interface SyncLabelsApp {
  state: ProjectState;
  logos: Map<string, HTMLImageElement>;
  labelCanvas?: HTMLCanvasElement | null;
  textOverlay?: HTMLCanvasElement | null;
  renderer: Renderer;
}

let labelKeyMap = new WeakMap<Renderer, string>();
let labelCanvasMap = new WeakMap<Renderer, HTMLCanvasElement>();

function luminance(rgb: number[]): number {
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

const easeOut = (t: number) => t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.pow(1 - t, 3);

function animAt(st: ProjectState, T: number) {
  const A = st.style.anim;
  if (!A?.on) return null;
  const len = clipLength(st);
  const t = ((T % len) + len) % len;
  const sp = A.speed || 1;
  const din = Math.min(0.9, len * 0.18) / sp;
  const dout = Math.min(0.6, len * 0.12) / sp;
  const gap = Math.min(0.18, len * 0.03) / sp;
  return (k: number) => Math.min(easeOut((t - k * gap) / din), easeOut((len - t - (2 - k) * gap * 0.5) / dout));
}

function anchorCoords(anchor: OverlayAnchor, content: { x: number; y: number; width: number; height: number }, margin: number): { x: number; y: number } {
  const col = anchor.endsWith('l') ? 0 : anchor.endsWith('r') ? 2 : 1;
  const row = anchor.startsWith('t') ? 0 : anchor.startsWith('b') ? 2 : 1;
  const x = col === 0 ? content.x + margin : col === 2 ? content.x + content.width - margin : content.x + content.width / 2;
  const y = row === 0 ? content.y + margin : row === 2 ? content.y + content.height - margin : content.y + content.height / 2;
  return { x, y };
}

/** Normalized [0..1] bounding box for an overlay layer, shared by renderer and canvas transform handles. */
export function overlayLayerBox(
  layer: OverlayLayer,
  W: number,
  H: number,
  padding = 0,
): { cx: number; cy: number; w: number; h: number } {
  const content = canvasContentBounds(W, H, padding);
  const u = Math.min(content.width, content.height);
  const m = u * 0.06;
  const base = anchorCoords(layer.anchor, content, m);
  const cx = (base.x + layer.x * content.width) / W;
  const cy = (base.y + layer.y * content.height) / H;
  const sc = Math.max(0.25, Math.min(3, layer.scale || 1));

  let bw = u * 0.14 * sc;
  let bh = u * 0.06 * sc;
  if (layer.kind === 'text') {
    const fs = u * 0.042 * sc;
    bw = Math.max(fs * 2, (layer.text?.length || 4) * fs * 0.56);
    bh = fs * 1.35;
  } else if (layer.kind === 'pill') {
    const fs = u * 0.022 * sc;
    bw = Math.max(u * 0.12 * sc, (layer.text?.length || 4) * fs * 0.58 + fs * 2.2);
    bh = fs * 2.1;
  } else if (layer.kind === 'shape') {
    bw = u * 0.12 * sc;
    bh = layer.shape === 'line' ? Math.max(6, u * 0.015 * sc) : bw;
  } else if (layer.kind === 'logo') {
    bw = u * 0.14 * sc;
    bh = bw;
  }

  return { cx, cy, w: bw / W, h: bh / H };
}

export function syncLabels(app: SyncLabelsApp, W: number, H: number, T = 0): void {
  const st = app.state;
  const L = st.style.labels;
  const Ti = st.style.title;
  const Lg = st.style.logo;
  const overlays = st.style.overlays ?? [];
  const hasActiveOverlays = overlays.some(o => o.on);
  const logo = Lg.on && Lg.id ? app.logos?.get(Lg.id) : null;
  
  if (!L.on && !Ti.on && !logo && !app.textOverlay && !hasActiveOverlays) {
    if (labelKeyMap.has(app.renderer)) {
      app.renderer.setLabels(null);
      labelKeyMap.delete(app.renderer);
    }
    return;
  }
  
  const an = animAt(st, T);
  const kind = st.style.anim?.kind || 'rise';
  const v = an ? [0, 1, 2].map(k => Math.round(an(k) * 400) / 400) : [1, 1, 1];
  const overlayAnimTick = overlays.some(o => o.on && o.anim !== 'none') ? Math.round(T * 30) : 0;
  const kineticActive = Boolean(st.style.anim?.on && (st.style.anim.splitMode ?? 'none') !== 'none' && Ti.on && Ti.text && !isTextAnimation(kind));
  const kineticTick = kineticActive ? Math.round(T * 60) : 0;
  
  const bgColor = st.style.bg.c[0];
  const bgMode = st.style.bg.mode;
  const bgTransparent = st.style.bg.transparent;
  const content = canvasContentBounds(W, H, st.composition.padding);
  const key = JSON.stringify([L, Ti, Lg, !!logo, v, kind, st.style.anim, W, H, bgColor, bgMode, bgTransparent, content.scale, !!app.textOverlay, overlays, overlayAnimTick, kineticTick]);
  
  const prevKey = labelKeyMap.get(app.renderer);
  if (key === prevKey && !app.textOverlay) return;
  labelKeyMap.set(app.renderer, key);
  
  let c = app.labelCanvas ?? labelCanvasMap.get(app.renderer);
  if (!c) {
    c = document.createElement('canvas');
    labelCanvasMap.set(app.renderer, c);
  }
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  
  const x = c.getContext('2d')!;
  const u = Math.min(content.width, content.height);
  x.clearRect(0, 0, W, H);
  if (app.textOverlay) x.drawImage(app.textOverlay, 0, 0, W, H);
  
  const enter = (a: number, cx: number, cy: number, dir = 1) => {
    if (a >= 1) return;
    x.globalAlpha *= kind === 'type' ? Math.min(1, a * 3) : a;
    if (kind === 'rise') x.translate(0, (1 - a) * u * 0.045 * dir);
    if (kind === 'slide') x.translate((1 - a) * -u * 0.06, 0);
    if (kind === 'pop') { const s = 0.82 + 0.18 * a; x.translate(cx, cy); x.scale(s, s); x.translate(-cx, -cy); }
  };
  
  const typed = (s: string, a: number) => kind === 'type' && a < 1 ? s.slice(0, Math.round(s.length * a)) : s;
  
  if (logo && v[0] > 0) {
    const lw = u * (Lg.size || 0.14);
    const lh = lw * (logo.height || 1) / (logo.width || 1);
    const m = u * 0.045;
    const pos = Lg.pos || 'br';
    const lx = pos === 'center' ? content.x + (content.width - lw) / 2 : pos.endsWith('l') ? content.x + m : content.x + content.width - m - lw;
    const ly = pos === 'center' ? content.y + (content.height - lh) / 2 : pos.startsWith('t') ? content.y + m : content.y + content.height - m - lh;
    x.save();
    x.globalAlpha = Lg.opacity ?? 1;
    enter(v[0], lx + lw / 2, ly + lh / 2, pos.startsWith('t') ? -1 : 1);
    x.drawImage(logo, lx, ly, lw, lh);
    x.restore();
  }
  
  const dark = luminance(hexToRgb(bgColor)) < 0.5 && !st.style.bg.transparent;
  const ink = L.color && L.color !== 'auto' ? L.color : dark ? 'rgba(255,255,255,.62)' : 'rgba(25,25,28,.78)';
  
  if (Ti.on && Ti.text && !isTextAnimation(kind)) {
    if (kineticActive) {
      drawKineticTitle(x, Ti, st.style.anim, content, u, T, clipLength(st));
    } else if (v[1] > 0) {
      x.save();
      x.fillStyle = Ti.color || '#ffffff';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      const tf = u * 0.075 * (Ti.size || 1);
      const ty = content.y + content.height * (Ti.y ?? 0.5);
      x.font = `${Ti.weight || 400} ${tf}px "${Ti.font || 'Inter'}"`;
      if ('letterSpacing' in x) (x as any).letterSpacing = (-tf * 0.02) + 'px';
      enter(v[1], content.x + content.width / 2, ty);
      x.fillText(typed(Ti.text, v[1]), content.x + content.width / 2, ty);
      x.restore();
    }
  }
  
  if (L.on && v[2] > 0) {
    const m = Math.round(u * 0.035);
    const fs = Math.max(9, u * 0.019 * (L.size || 1));
    x.save();
    x.fillStyle = ink;
    x.textBaseline = 'middle';
    enter(v[2], W / 2, H / 2);
    let lx = content.x + m;
    const ty = content.y + m + fs * 0.6;
    const by = content.y + content.height - m - fs * 0.6;
    
    if (L.mark) {
      const r = fs * 0.8;
      x.beginPath();
      x.arc(lx + r, ty, r, 0, Math.PI * 2);
      x.fill();
      x.save();
      x.globalCompositeOperation = 'destination-out';
      x.beginPath();
      x.moveTo(lx + r * 0.5, ty + r * 0.45);
      x.lineTo(lx + r * 1.5, ty + r * 0.45);
      x.lineTo(lx + r, ty - r * 0.5);
      x.closePath();
      x.fill();
      x.restore();
      lx += r * 2 + fs * 0.5;
    }
    
    const head = L.font || 'Inter';
    const mono = L.font || 'JetBrains Mono';
    x.font = `600 ${fs}px "${head}"`;
    x.textAlign = 'left';
    x.fillText(typed((L.tl || '').toUpperCase(), v[2]), lx, ty);
    
    x.font = `400 ${fs}px "${mono}"`;
    if ('letterSpacing' in x) (x as any).letterSpacing = (fs * 0.06) + 'px';
    x.textAlign = 'right';
    x.fillText(typed((L.tr || '').toUpperCase(), v[2]), content.x + content.width - m, ty);
    
    x.textAlign = 'left';
    x.fillText(typed((L.bl || '').toUpperCase(), v[2]), m, by);
    
    x.textAlign = 'right';
    x.fillText(typed((L.br || '').toUpperCase(), v[2]), content.x + content.width - m, by);
    x.restore();
  }

  for (let i = 0; i < overlays.length; i++) {
    const ov = overlays[i];
    if (!ov.on) continue;
    const box = overlayLayerBox(ov, W, H, st.composition.padding);
    const ox = box.cx * W;
    const oy = box.cy * H;
    const sc = Math.max(0.25, Math.min(3, ov.scale || 1));

    const enterP = easeOut(Math.min(1, Math.max(0, (T - i * 0.08) / 0.65)));
    x.save();
    x.globalAlpha = Math.max(0, Math.min(1, ov.opacity ?? 1));
    if (ov.anim === 'fade') x.globalAlpha *= enterP;
    else if (ov.anim === 'rise') {
      x.globalAlpha *= enterP;
      x.translate(0, (1 - enterP) * u * 0.04);
    } else if (ov.anim === 'slide') {
      x.globalAlpha *= enterP;
      x.translate((1 - enterP) * -u * 0.06, 0);
    } else if (ov.anim === 'pop') {
      const s = 0.72 + 0.28 * enterP;
      x.translate(ox, oy);
      x.scale(s, s);
      x.translate(-ox, -oy);
    } else if (ov.anim === 'float') {
      x.translate(0, Math.sin(T * 2.2 + i * 1.1) * u * 0.012);
    }

    if (ov.kind === 'text') {
      const fs = u * 0.042 * sc;
      x.fillStyle = ov.color || '#ffffff';
      x.font = `600 ${fs}px "${Ti.font || 'Inter'}"`;
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText(ov.text || 'Overlay', ox, oy);
    } else if (ov.kind === 'pill') {
      const fs = u * 0.022 * sc;
      x.font = `600 ${fs}px "${Ti.font || 'Inter'}"`;
      const textW = x.measureText(ov.text || 'Badge').width;
      const pw = Math.max(u * 0.1 * sc, textW + fs * 2.2);
      const ph = fs * 2.1;
      const r = ph / 2;
      x.beginPath();
      x.roundRect(ox - pw / 2, oy - ph / 2, pw, ph, r);
      x.fillStyle = ov.bgColor || 'rgba(255,255,255,0.16)';
      x.fill();
      x.strokeStyle = 'rgba(255,255,255,0.3)';
      x.lineWidth = Math.max(1, u * 0.002);
      x.stroke();
      x.fillStyle = ov.color || '#ffffff';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText(ov.text || 'Badge', ox, oy + 0.5);
    } else if (ov.kind === 'shape') {
      const sz = u * 0.11 * sc;
      x.fillStyle = ov.bgColor || 'rgba(255,255,255,0.22)';
      x.strokeStyle = ov.color || '#ffffff';
      x.lineWidth = Math.max(1.5, u * 0.004 * sc);
      if (ov.shape === 'circle') {
        x.beginPath();
        x.arc(ox, oy, sz / 2, 0, Math.PI * 2);
        x.fill();
        x.stroke();
      } else if (ov.shape === 'ring') {
        x.beginPath();
        x.arc(ox, oy, sz / 2, 0, Math.PI * 2);
        x.stroke();
      } else if (ov.shape === 'line') {
        x.beginPath();
        x.moveTo(ox - sz / 2, oy);
        x.lineTo(ox + sz / 2, oy);
        x.stroke();
      } else {
        x.beginPath();
        x.roundRect(ox - sz / 2, oy - sz / 2, sz, sz, sz * 0.14);
        x.fill();
        x.stroke();
      }
    } else if (ov.kind === 'logo') {
      const img = app.logos?.get(ov.logoId || Lg.id || '');
      if (img) {
        const lw = u * 0.14 * sc;
        const lh = lw * (img.height || 1) / (img.width || 1);
        x.drawImage(img, ox - lw / 2, oy - lh / 2, lw, lh);
      }
    }
    x.restore();
  }
  
  app.renderer.setLabels(c);
}

export const resetLabels = () => {
  labelKeyMap = new WeakMap<Renderer, string>();
  labelCanvasMap = new WeakMap<Renderer, HTMLCanvasElement>();
};
