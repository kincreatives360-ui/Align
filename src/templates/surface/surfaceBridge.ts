import type {
  ComponentDefinition,
  QuintComponentInstance,
} from './quintComponent';
import { DEFS, PARAM_FIELD, TPL_FILES, VARIANTS, clone } from './definitions';
import type { MediaState, ProjectState } from '../../state/types';
import { elementFor, mediaPicker } from '../../media/mediaSource';
import { paintPlaceholder } from '../../render/placeholder';
import { byId } from '../registry';
import { buildUniTargets } from './solar/orbitGeometry';
import { renderSolarLayers } from './solar/renderSolar';
import { DEFAULT_SOLAR_IMAGES } from './solar/constants';

const jsonCache = new Map<string, ComponentDefinition>();
const failedFetches = new Set<string>();
const pendingFetches = new Map<string, Promise<void>>();
const listeners = new Set<() => void>();

export function onSurfaceTemplateLoaded(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function notifyLoaded(): void {
  for (const cb of listeners) cb();
}

/**
 * Look up the preset JSON filename for a Surface template ID
 * (e.g. `surface-universe-solar-01` -> `solar-01.json`).
 */
function findPresetFile(familyId: string, name: string): string | undefined {
  const list = TPL_FILES[familyId];
  if (!list) return undefined;
  const hit = list.find(entry => entry[0].toLowerCase() === name.toLowerCase());
  return hit && typeof hit[1] === 'string' ? hit[1] : undefined;
}

function findPresetOverride(familyId: string, name: string): Record<string, unknown> | undefined {
  const list = VARIANTS[familyId];
  if (!list) return undefined;
  const hit = list.find(entry => entry[0].toLowerCase() === name.toLowerCase());
  if (hit && hit[1] && typeof hit[1] === 'object') {
    return hit[1];
  }
  return undefined;
}

function applyInlinePresetOverride(
  def: ComponentDefinition,
  overrides: Record<string, unknown> | undefined,
): ComponentDefinition {
  if (!overrides) return def;
  if (!def.params) def.params = {};
  for (const [k, v] of Object.entries(overrides)) {
    if (def.layout && k in def.layout) {
      def.layout[k] = v;
    } else if (def.behaviour && k in def.behaviour) {
      def.behaviour[k] = v;
    } else if (def.timing && k in def.timing && !(k in def.params)) {
      def.timing[k] = v;
    } else if (def.params[k] && typeof def.params[k] === 'object') {
      def.params[k].value = v;
    } else {
      def.params[k] = { value: v };
    }
  }
  return def;
}

/**
 * Return the cached `ComponentDefinition` for a Surface template, kicking off
 * an async fetch for its `/templates/<family>/<file>` JSON if not yet loaded
 * and falling back to `DEFS[familyId]` in the meantime.
 */
export function resolveSurfaceDefinition(
  _templateId: string,
  familyId: string,
  presetName: string,
  explicitFile?: string,
): ComponentDefinition | null {
  const baseDef = DEFS[familyId];
  if (!baseDef) return null;

  const file =
    typeof explicitFile === 'string' && explicitFile.length > 0
      ? explicitFile
      : findPresetFile(familyId, presetName);
  if (!file) {
    return applyInlinePresetOverride(clone(baseDef), findPresetOverride(familyId, presetName));
  }

  const cacheKey = `${familyId}/${file}`;
  const cached = jsonCache.get(cacheKey);
  if (cached) return clone(cached);

  if (!pendingFetches.has(cacheKey) && !failedFetches.has(cacheKey) && typeof fetch === 'function') {
    const url = `/templates/${familyId}/${file}`;
    const p = fetch(url)
      .then(res => (res.ok ? res.json() : null))
      .then((data: Record<string, unknown> | null) => {
        if (!data || typeof data !== 'object') {
          failedFetches.add(cacheKey);
          notifyLoaded();
          return;
        }
        const def =
          data.type === 'quint-composition' && data.defs && typeof data.defs === 'object'
            ? ((data.defs as Record<string, ComponentDefinition>)[familyId] ??
              Object.values(data.defs as Record<string, ComponentDefinition>)[0])
            : (data as unknown as ComponentDefinition);
        if (def && typeof def === 'object' && def.layout) {
          jsonCache.set(cacheKey, def);
          notifyLoaded();
        } else {
          failedFetches.add(cacheKey);
          notifyLoaded();
        }
      })
      .catch(() => {
        failedFetches.add(cacheKey);
        notifyLoaded();
      })
      .finally(() => {
        pendingFetches.delete(cacheKey);
      });
    pendingFetches.set(cacheKey, p);
  }

  return clone(baseDef);
}

function isSurfacePresetPending(
  familyId: string,
  presetName: string,
  explicitFile?: string,
): boolean {
  const file =
    typeof explicitFile === 'string' && explicitFile.length > 0
      ? explicitFile
      : findPresetFile(familyId, presetName);
  if (!file) return false;
  const cacheKey = `${familyId}/${file}`;
  return !jsonCache.has(cacheKey) && !failedFetches.has(cacheKey);
}

/** True while a Surface template's preset JSON or Three.js engine is still loading. */
export function isSurfaceTemplatePending(templateId: string): boolean {
  const tpl = byId(templateId);
  if (!tpl.surface) return false;
  if (!loadedThree || !loadedCreateComponent) return true;
  return isSurfacePresetPending(tpl.surface.familyId, tpl.name, tpl.surface.file);
}

let pendingSurfaceCanvas: HTMLCanvasElement | null = null;
function getEmptySurfaceLayer(W: number, H: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (!pendingSurfaceCanvas) pendingSurfaceCanvas = document.createElement('canvas');
  const w = Math.max(1, W);
  const h = Math.max(1, H);
  if (pendingSurfaceCanvas.width !== w || pendingSurfaceCanvas.height !== h) {
    pendingSurfaceCanvas.width = w;
    pendingSurfaceCanvas.height = h;
  } else {
    const ctx = pendingSurfaceCanvas.getContext('2d');
    ctx?.clearRect(0, 0, w, h);
  }
  return pendingSurfaceCanvas;
}

/** Apply Align's `state.params` and `state.style` overrides onto a Surface `ComponentDefinition`. */
export function applyAlignParamsToDef(
  def: ComponentDefinition,
  state: ProjectState,
  localTime = 0,
): ComponentDefinition {
  const out = clone(def);
  if (!out.params) out.params = {};
  const origUniDist = def.params?.uniDist?.value;
  const origUniSeed = def.params?.uniSeed?.value;
  const hasExplicitLayersOverride =
    typeof state.params?.uniLayersJson === 'string' && state.params.uniLayersJson.trim().length > 0;

  for (const [k, v] of Object.entries(state.params ?? {})) {
    if (k === 'uniLayersJson' && typeof v === 'string' && v.trim()) {
      try {
        const parsed = JSON.parse(v);
        if (Array.isArray(parsed)) {
          out.params.uniLayers = { ...(out.params.uniLayers ?? {}), value: parsed };
        }
      } catch {
        /* ignore malformed override */
      }
      continue;
    }
    if (out.params[k] && typeof out.params[k] === 'object') {
      out.params[k].value = v;
    } else {
      out.params[k] = { value: v };
    }
    const fieldPath = PARAM_FIELD[k];
    if (fieldPath) {
      const [section, prop] = fieldPath.split('.');
      if (section && prop) {
        const target = (out as unknown as Record<string, Record<string, unknown>>)[section];
        if (target && typeof target === 'object') {
          target[prop] = v;
        }
      }
    }
    if (k === 'poseTiltX' || k === 'tiltX') {
      if (!out.pose) out.pose = { tilt: { x: 0, y: 0, z: 0 } };
      if (!out.pose.tilt) out.pose.tilt = { x: 0, y: 0, z: 0 };
      out.pose.tilt.x = Number(v) || 0;
    } else if (k === 'poseTiltY' || k === 'tiltY') {
      if (!out.pose) out.pose = { tilt: { x: 0, y: 0, z: 0 } };
      if (!out.pose.tilt) out.pose.tilt = { x: 0, y: 0, z: 0 };
      out.pose.tilt.y = Number(v) || 0;
    } else if (k === 'poseTiltZ' || k === 'tiltZ') {
      if (!out.pose) out.pose = { tilt: { x: 0, y: 0, z: 0 } };
      if (!out.pose.tilt) out.pose.tilt = { x: 0, y: 0, z: 0 };
      out.pose.tilt.z = Number(v) || 0;
    }
  }
  if (out.layout?.type === 'universe') {
    const mediaCount = state.media?.images?.length ?? 0;
    const targetFrames = Math.max(
      Number(out.layout.frames) || 1,
      mediaCount > 0 ? mediaCount : Number(out.content?.count) || 4,
    );
    out.layout = { ...out.layout, frames: targetFrames };
    if (
      state.params?.uniDist !== undefined &&
      origUniDist !== undefined &&
      String(state.params.uniDist) !== String(origUniDist)
    ) {
      out.params.uniDistOverride = { value: true };
    }
    if (
      !hasExplicitLayersOverride &&
      state.params?.uniSeed !== undefined &&
      origUniSeed !== undefined &&
      Math.round(Number(state.params.uniSeed)) !== Math.round(Number(origUniSeed))
    ) {
      out.params.uniSeedOverride = { value: true };
    }
  } else if (
    out.layout?.type === 'globe' ||
    out.layout?.type === 'spool' ||
    out.layout?.type === 'rotary' ||
    out.layout?.type === 'portal' ||
    out.layout?.type === 'hero' ||
    out.layout?.type === 'fold' ||
    out.layout?.type === 'repeater'
  ) {
    const mediaCount = state.media?.images?.length ?? 0;
    if (mediaCount > 0) {
      out.layout = { ...out.layout, frames: mediaCount };
    }
  }
  if (state.style?.card?.aspect && state.style.card.aspect !== 'auto') {
    out.content = { ...(out.content ?? {}), aspect: state.style.card.aspect };
  }
  if (
    state.params?.corner === undefined &&
    state.style?.card?.radius !== undefined &&
    (Math.abs(state.style.card.radius - 0.06) > 1e-4 || out.params.corner === undefined)
  ) {
    out.params.corner = { ...(out.params.corner ?? {}), value: state.style.card.radius };
  }
  if (state.style?.card) {
    const sc = state.style.card;
    const bodyMode = sc.bodyMode ?? 'smooth';
    const tangent = sc.tangent ?? 'auto';
    const inertia = Number(sc.inertia) || 0;
    if (bodyMode === 'flat') {
      out.params.cardBend = { ...(out.params.cardBend ?? {}), value: 0 };
      out.params.waveDepth = { ...(out.params.waveDepth ?? {}), value: 0 };
      out.params.bendStatic = { ...(out.params.bendStatic ?? {}), value: false };
    } else {
      const curBend = Number(out.params.cardBend?.value ?? 0) || 0;
      const curWave = Number(out.params.waveDepth?.value ?? 0) || 0;
      if (tangent !== 'auto') {
        const sgn = curBend < 0 ? -1 : 1;
        const mag = Math.max(Math.abs(curBend), 0.72);
        if (tangent === 'cylindrical') {
          out.params.cardBend = { ...(out.params.cardBend ?? {}), value: sgn * mag };
          out.params.bendAxis = { ...(out.params.bendAxis ?? {}), value: 'h' };
          out.params.heroBendMode = { ...(out.params.heroBendMode ?? {}), value: 'h' };
          out.params.bendStatic = { ...(out.params.bendStatic ?? {}), value: true };
        } else if (tangent === 'spherical') {
          out.params.cardBend = { ...(out.params.cardBend ?? {}), value: sgn * mag };
          out.params.bendAxis = { ...(out.params.bendAxis ?? {}), value: 'auto' };
          out.params.heroBendMode = { ...(out.params.heroBendMode ?? {}), value: 'point' };
          out.params.waveRadial = { ...(out.params.waveRadial ?? {}), value: true };
          out.params.waveDepth = { ...(out.params.waveDepth ?? {}), value: Math.max(curWave, 0.35) };
          out.params.bendStatic = { ...(out.params.bendStatic ?? {}), value: true };
        } else if (tangent === 'helical') {
          out.params.cardBend = { ...(out.params.cardBend ?? {}), value: sgn * mag };
          out.params.bendAxis = { ...(out.params.bendAxis ?? {}), value: 'h' };
          out.params.waveVert = { ...(out.params.waveVert ?? {}), value: true };
          out.params.waveDepth = { ...(out.params.waveDepth ?? {}), value: Math.max(curWave, 0.25) };
          out.params.bendStatic = { ...(out.params.bendStatic ?? {}), value: true };
        } else if (tangent === 'arch') {
          out.params.cardBend = { ...(out.params.cardBend ?? {}), value: sgn * mag };
          out.params.bendAxis = { ...(out.params.bendAxis ?? {}), value: 'v' };
          out.params.heroBendMode = { ...(out.params.heroBendMode ?? {}), value: 'v' };
          out.params.bendStatic = { ...(out.params.bendStatic ?? {}), value: true };
        }
      }
      if (inertia > 0) {
        const baseBend = Number(out.params.cardBend?.value ?? 0) || 0;
        out.params.cardBend = {
          ...(out.params.cardBend ?? {}),
          value: baseBend + inertia * Math.sin(localTime * 2.2) * 0.65,
        };
        out.params.bendStatic = { ...(out.params.bendStatic ?? {}), value: true };
      }
    }
  }
  if (state.style?.camera) {
    const cam = state.style.camera;
    const drift = Number(cam.drift) || 0;
    const driftY = drift ? Math.sin(localTime * 0.9) * drift * 12 : 0;
    const driftX = drift ? Math.cos(localTime * 0.7) * drift * 6 : 0;
    if (cam.orbit || cam.tilt || drift) {
      if (!out.pose) out.pose = { tilt: { x: 0, y: 0, z: 0 } };
      if (!out.pose.tilt) out.pose.tilt = { x: 0, y: 0, z: 0 };
      out.pose.tilt.x = (out.pose.tilt.x ?? 0) + (Number(cam.tilt) || 0) + driftX;
      out.pose.tilt.y = (out.pose.tilt.y ?? 0) + (Number(cam.orbit) || 0) + driftY;
    }
    const baseScale = Number(out.params.viewScale?.value ?? 1) || 1;
    const zoom = Number(cam.zoom) || 1;
    const fovFactor = 30 / Math.max(8, Number(cam.fov) || 30);
    const nextScale = baseScale * zoom * fovFactor;
    if (Math.abs(nextScale - baseScale) > 1e-4) {
      out.params.viewScale = { ...(out.params.viewScale ?? {}), value: nextScale };
    }
  }
  return out;
}

let sharedInstance: QuintComponentInstance | null = null;
let sharedMount: HTMLDivElement | null = null;
let thumbInstance: QuintComponentInstance | null = null;
let thumbMount: HTMLDivElement | null = null;
let thumbIdleTimer: ReturnType<typeof setTimeout> | null = null;
const THUMB_IDLE_DISPOSE_MS = 12_000;
let solarBackCanvas: HTMLCanvasElement | null = null;
let solarFrontCanvas: HTMLCanvasElement | null = null;
let solarCompositeCanvas: HTMLCanvasElement | null = null;
let styledOutputCanvas: HTMLCanvasElement | null = null;
let thumbStyledCanvas: HTMLCanvasElement | null = null;
const contentCanvasCache = new Map<string, HTMLCanvasElement>();

function getSolarCanvases(): {
  back: HTMLCanvasElement;
  front: HTMLCanvasElement;
  comp: HTMLCanvasElement;
} {
  if (!solarBackCanvas) solarBackCanvas = document.createElement('canvas');
  if (!solarFrontCanvas) solarFrontCanvas = document.createElement('canvas');
  if (!solarCompositeCanvas) solarCompositeCanvas = document.createElement('canvas');
  return { back: solarBackCanvas, front: solarFrontCanvas, comp: solarCompositeCanvas };
}

export function getMediaImagePool(media: MediaState): string[] {
  const urls = (media?.images ?? [])
    .map(item => {
      const el = elementFor(item);
      if (el instanceof HTMLImageElement && el.src) return el.src;
      return item.libraryPath ?? '';
    })
    .filter(Boolean);
  return urls.length > 0 ? urls : DEFAULT_SOLAR_IMAGES;
}

function isHexLight(hex?: string): boolean {
  if (!hex || typeof hex !== 'string') return false;
  const h = hex.replace('#', '').trim();
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h;
  if (full.length !== 6) return false;
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return false;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.68;
}

function compositeSolarOutput(
  inst: QuintComponentInstance,
  def: ComponentDefinition,
  W: number,
  H: number,
  imagePool: string[],
  isLightBg = false,
): HTMLCanvasElement {
  const w = Math.max(1, Math.round(W));
  const h = Math.max(1, Math.round(H));
  const { back, front, comp } = getSolarCanvases();
  renderSolarLayers(inst, def, back, front, w, h, imagePool, notifyLoaded, isLightBg);
  if (comp.width !== w || comp.height !== h) {
    comp.width = w;
    comp.height = h;
  }
  const ctx = comp.getContext('2d');
  if (ctx) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(back, 0, 0, w, h);
    ctx.drawImage(inst.canvas, 0, 0, w, h);
    ctx.drawImage(front, 0, 0, w, h);
  }
  return comp;
}

let loadedThree: typeof import('three') | null = null;
let loadedCreateComponent: typeof import('./quintComponent').createComponent | null = null;
let engineLoadPromise: Promise<void> | null = null;

function ensureSurfaceEngine(): boolean {
  if (loadedThree && loadedCreateComponent) return true;
  if (!engineLoadPromise) {
    engineLoadPromise = Promise.all([import('three'), import('./quintComponent')])
      .then(([threeMod, quintMod]) => {
        loadedThree = threeMod;
        loadedCreateComponent = quintMod.createComponent;
        notifyLoaded();
      })
      .catch(err => {
        console.warn('Align: Surface Three.js chunk failed to load:', err);
        engineLoadPromise = null;
      });
  }
  return false;
}

function teardownSurfaceSlot(isThumb: boolean): void {
  if (isThumb) {
    if (thumbIdleTimer !== null) {
      clearTimeout(thumbIdleTimer);
      thumbIdleTimer = null;
    }
    if (thumbInstance) {
      try { thumbInstance.dispose(); } catch { /* context already lost */ }
      thumbInstance = null;
    }
    if (thumbMount) {
      thumbMount.remove();
      thumbMount = null;
    }
  } else {
    if (sharedInstance) {
      try { sharedInstance.dispose(); } catch { /* context already lost */ }
      sharedInstance = null;
    }
    if (sharedMount) {
      sharedMount.remove();
      sharedMount = null;
    }
  }
}

function scheduleThumbIdleDispose(): void {
  if (thumbIdleTimer !== null) clearTimeout(thumbIdleTimer);
  thumbIdleTimer = setTimeout(() => {
    thumbIdleTimer = null;
    teardownSurfaceSlot(true);
  }, THUMB_IDLE_DISPOSE_MS);
}

function createSurfaceInst(
  def: ComponentDefinition,
  format: string,
  isThumb: boolean,
): { mount: HTMLDivElement; inst: QuintComponentInstance } | null {
  try {
    const mount = document.createElement('div');
    mount.style.cssText = 'position:fixed;left:-9999px;top:-9999px;width:640px;height:480px;pointer-events:none;opacity:0;';
    document.body.appendChild(mount);
    const inst = loadedCreateComponent!(def, {
      THREE: loadedThree!,
      format,
      preserveDrawingBuffer: false,
    });
    inst.mount(mount);
    inst.setPaused(true);
    inst.setExportDriving(true);
    inst.setBackground(null);
    inst.canvas?.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      if ((isThumb && thumbInstance === inst) || (!isThumb && sharedInstance === inst)) {
        teardownSurfaceSlot(isThumb);
        notifyLoaded();
      }
    });
    return { mount, inst };
  } catch (err) {
    console.warn('Align: Surface Three.js renderer failed to start:', err);
    return null;
  }
}

function getSurfaceInstance(def: ComponentDefinition, format: string, isThumb = false): QuintComponentInstance | null {
  if (typeof document === 'undefined') return null;
  if (!ensureSurfaceEngine() || !loadedThree || !loadedCreateComponent) return null;
  if (isThumb) {
    if (!thumbInstance) {
      const created = createSurfaceInst(def, format, true);
      if (!created) return null;
      thumbInstance = created.inst;
      thumbMount = created.mount;
    }
    scheduleThumbIdleDispose();
    return thumbInstance;
  }
  if (!sharedInstance) {
    const created = createSurfaceInst(def, format, false);
    if (!created) return null;
    sharedInstance = created.inst;
    sharedMount = created.mount;
  }
  return sharedInstance;
}

function makeAlignContentFn(
  media: MediaState,
  opts?: { border?: number; backMode?: 'same' | 'inverted' },
): ((ci: number, ar: number, corner: number) => HTMLCanvasElement | null) & {
  aspectOf?: (ci: number) => number | null;
} {
  const picker = mediaPicker(media);
  const border = Math.max(0, opts?.border ?? 0);
  const borderKey = border > 0.005 ? `:b${Math.round(border * 20)}` : '';
  const backKey = opts?.backMode ? `:${opts.backMode}` : '';
  const fn = ((ci: number, ar: number, corner = 0) => {
    const item = picker(ci);
    const w = 512;
    const h = Math.max(64, Math.round(w / Math.max(0.2, ar || 1)));
    const key = `${item ? item.id : `ph:${ci}`}:${w}x${h}${borderKey}${backKey}`;
    let cvs = contentCanvasCache.get(key);
    const el = item ? elementFor(item) : null;

    if (!cvs) {
      cvs = document.createElement('canvas');
      cvs.width = w;
      cvs.height = h;
      contentCanvasCache.set(key, cvs);
      if (contentCanvasCache.size > 120) {
        const firstKey = contentCanvasCache.keys().next().value;
        if (firstKey) contentCanvasCache.delete(firstKey);
      }
    }

    const ctx = cvs.getContext('2d');
    if (ctx) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (opts?.backMode === 'same') {
        ctx.translate(w, 0);
        ctx.scale(-1, 1);
      }
      if (opts?.backMode === 'inverted') {
        ctx.filter = 'invert(1)';
      }
      let drewMedia = false;
      if (el) {
        const ew = el instanceof HTMLVideoElement ? el.videoWidth : el instanceof HTMLImageElement ? el.naturalWidth : 0;
        const eh = el instanceof HTMLVideoElement ? el.videoHeight : el instanceof HTMLImageElement ? el.naturalHeight : 0;
        if (ew > 0 && eh > 0) {
          const cAsp = w / h;
          const eAsp = ew / eh;
          let sx = 0, sy = 0, sw = ew, sh = eh;
          if (eAsp > cAsp) {
            sw = eh * cAsp;
            sx = (ew - sw) / 2;
          } else {
            sh = ew / cAsp;
            sy = (eh - sh) / 2;
          }
          ctx.drawImage(el, sx, sy, sw, sh, 0, 0, w, h);
          drewMedia = true;
        }
      }
      if (!drewMedia) {
        paintPlaceholder(cvs, ci);
      }
      ctx.restore();

      if (border > 0.005) {
        ctx.save();
        const lw = Math.max(2, Math.min(w, h) * 0.018 * Math.min(3, border));
        const r = Math.min(w, h) * Math.max(0, Math.min(0.5, corner));
        ctx.strokeStyle = `rgba(255,255,255,${Math.min(1, 0.35 + border * 0.32).toFixed(3)})`;
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.roundRect(lw * 0.5, lw * 0.5, w - lw, h - lw, Math.max(0, r - lw * 0.5));
        ctx.stroke();
        ctx.restore();
      }
    }
    return cvs;
  }) as ((ci: number, ar: number, corner: number) => HTMLCanvasElement | null) & {
    aspectOf?: (ci: number) => number | null;
  };
  fn.aspectOf = (ci: number) => {
    const item = picker(ci);
    if (!item) return null;
    const el = elementFor(item);
    if (!el) return null;
    const ew = el instanceof HTMLVideoElement ? el.videoWidth : el instanceof HTMLImageElement ? el.naturalWidth : 0;
    const eh = el instanceof HTMLVideoElement ? el.videoHeight : el instanceof HTMLImageElement ? el.naturalHeight : 0;
    return ew > 0 && eh > 0 ? ew / eh : null;
  };
  return fn;
}

function applySurfaceStylePost(
  source: HTMLCanvasElement,
  state: ProjectState,
  W: number,
  H: number,
  localTime = 0,
): HTMLCanvasElement {
  const card = state.style.card;
  const shadow = state.style.shadow;
  const shade = state.style.shade;
  const material = card.material && card.material !== 'none' ? card.material : null;
  const needOpacity = card.opacity < 0.999;
  const needBright = Math.abs(card.brightness - 1) > 0.005;
  const needTint = card.tintA > 0.005;
  const needShadow = shadow.on && shadow.alpha > 0.005;
  const needShade = shade.on && Math.abs(shade.amount) > 0.005;
  const needGlare = shade.on && Math.abs(shade.glare) > 0.01 && (shade.sweep || shade.glare > 1.01);
  if (!needOpacity && !needBright && !needTint && !needShadow && !needShade && !needGlare && !material) {
    return source;
  }

  const w = Math.max(1, Math.round(W));
  const h = Math.max(1, Math.round(H));
  if (!styledOutputCanvas) styledOutputCanvas = document.createElement('canvas');
  if (styledOutputCanvas.width !== w || styledOutputCanvas.height !== h) {
    styledOutputCanvas.width = w;
    styledOutputCanvas.height = h;
  }
  const ctx = styledOutputCanvas.getContext('2d');
  if (!ctx) return source;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, w, h);

  ctx.save();
  if (needShadow) {
    ctx.shadowColor = shadow.color || '#000000';
    ctx.shadowBlur = Math.max(1, shadow.soft * h * 0.25);
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = shadow.offset * h * 0.25;
  }
  ctx.globalAlpha = Math.max(0, Math.min(1, card.opacity));
  const filters: string[] = [];
  if (needBright) filters.push(`brightness(${Math.max(0, card.brightness).toFixed(3)})`);
  if (material === 'frosted') filters.push('blur(1.8px) saturate(0.92) brightness(1.06)');
  else if (material === 'metal') filters.push('saturate(0.45) contrast(1.22)');
  else if (material === 'ceramic') filters.push('saturate(0.82) contrast(0.92) brightness(1.04)');
  else if (material === 'risograph') filters.push('contrast(1.28) saturate(1.18)');
  else if (material === 'mercury') filters.push('saturate(0.25) contrast(1.42) brightness(1.08)');
  else if (material === 'crt') filters.push('contrast(1.15) saturate(1.2)');
  if (filters.length > 0) ctx.filter = filters.join(' ');
  ctx.drawImage(source, 0, 0, w, h);
  ctx.restore();

  if (needTint) {
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    ctx.globalAlpha = Math.max(0, Math.min(1, card.tintA));
    ctx.fillStyle = card.tint || '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  if (material) {
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    if (material === 'holographic') {
      const shift = ((localTime * 0.18) % 1) * w;
      const g = ctx.createLinearGradient(-w * 0.3 + shift, 0, w * 0.9 + shift, h);
      g.addColorStop(0, 'rgba(244, 114, 182, 0.34)');
      g.addColorStop(0.33, 'rgba(96, 165, 250, 0.34)');
      g.addColorStop(0.66, 'rgba(52, 211, 153, 0.34)');
      g.addColorStop(1, 'rgba(192, 132, 252, 0.34)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    } else if (material === 'acrylic') {
      const pos = 0.5 + Math.sin(localTime * 0.8) * 0.25;
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(Math.max(0, pos - 0.18), 'rgba(255,255,255,0)');
      g.addColorStop(pos, 'rgba(255,255,255,0.38)');
      g.addColorStop(Math.min(1, pos + 0.18), 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    } else if (material === 'frosted') {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, 'rgba(230,242,255,0.2)');
      g.addColorStop(0.5, 'rgba(255,255,255,0.08)');
      g.addColorStop(1, 'rgba(210,230,255,0.22)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    } else if (material === 'metal' || material === 'mercury') {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, 'rgba(255,255,255,0.24)');
      g.addColorStop(0.45, 'rgba(30,41,59,0.12)');
      g.addColorStop(0.75, 'rgba(255,255,255,0.28)');
      g.addColorStop(1, 'rgba(15,23,42,0.18)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    } else if (material === 'crt') {
      ctx.fillStyle = 'rgba(0,0,0,0.26)';
      const step = Math.max(3, Math.round(h / 180));
      for (let y = 0; y < h; y += step * 2) {
        ctx.fillRect(0, y, w, step);
      }
    } else if (material === 'risograph') {
      ctx.fillStyle = 'rgba(255,244,225,0.12)';
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }

  if (needShade) {
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    const amt = Math.max(-1, Math.min(1, shade.amount * 0.45));
    const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.18, w / 2, h / 2, Math.max(w, h) * 0.65);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, amt >= 0 ? `rgba(0,0,0,${amt.toFixed(3)})` : `rgba(255,255,255,${(-amt).toFixed(3)})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  if (needGlare) {
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    const sweep = shade.sweep ? ((localTime * 0.32) % 1.4) - 0.2 : 0.45;
    const strength = Math.max(0, Math.min(0.65, shade.glare * 0.22));
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(Math.max(0, sweep - 0.15), 'rgba(255,255,255,0)');
    g.addColorStop(Math.max(0, Math.min(1, sweep)), `rgba(255,255,255,${strength.toFixed(3)})`);
    g.addColorStop(Math.min(1, sweep + 0.15), 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  return styledOutputCanvas;
}

/**
 * Hit-test the active Surface instance at normalized coordinates `(nx, ny)` in `[0, 1]`.
 * Used by `StageCanvas` for on-canvas selection of Solar orbiting elements.
 */
export function hitTestSurfaceSolarLayer(nx: number, ny: number): string | null {
  if (!sharedInstance || typeof sharedInstance.uniLayers !== 'function') return null;
  const layers = sharedInstance.uniLayers();
  let bestId: string | null = null;
  let bestDist = 0.085;
  for (let i = layers.length - 1; i >= 0; i--) {
    const l = layers[i];
    if (l.op <= 0.05) continue;
    const d = Math.hypot(l.x - nx, l.y - ny);
    if (d < bestDist) {
      bestDist = d;
      bestId = l.id;
    }
  }
  return bestId;
}

interface SurfaceInstCache {
  aspect: string;
  fadeColor: string | null;
  w: number;
  h: number;
  defKey: string;
  def: ComponentDefinition;
  uniKey: string;
  backColor: string | null;
  contentKey: string;
}

const surfaceInstCache = new WeakMap<QuintComponentInstance, SurfaceInstCache>();

/**
 * Render a Surface Studio template frame at `localTime` and pixel size `W x H`
 * using Surface's exact `quintComponent` Three.js engine.
 */
export function renderSurfaceFrame(
  state: ProjectState,
  localTime: number,
  W: number,
  H: number,
  opts?: { thumb?: boolean },
): HTMLCanvasElement | null {
  const tpl = byId(state.templateId);
  if (!tpl.surface) return null;

  const rawDef = resolveSurfaceDefinition(
    tpl.id,
    tpl.surface.familyId,
    tpl.name,
    tpl.surface.file,
  );
  if (!rawDef) return null;

  // Avoid flashing the family's base preset while the target preset JSON is still fetching.
  if (isSurfacePresetPending(tpl.surface.familyId, tpl.name, tpl.surface.file)) {
    return getEmptySurfaceLayer(W, H);
  }

  const timeDependentDef =
    (Number(state.style?.card?.inertia) || 0) > 0 ||
    (Number(state.style?.camera?.drift) || 0) > 0;
  const defKey = timeDependentDef
    ? ''
    : JSON.stringify([
        state.templateId,
        state.params,
        state.media?.images?.length ?? 0,
        state.style?.card?.aspect,
        state.style?.card?.radius,
        state.style?.card?.bodyMode,
        state.style?.card?.tangent,
        state.style?.camera?.orbit,
        state.style?.camera?.tilt,
        state.style?.camera?.zoom,
        state.style?.camera?.fov,
      ]);

  const isThumb = Boolean(opts?.thumb);
  const existingInst = isThumb ? thumbInstance : sharedInstance;
  const prev = existingInst ? surfaceInstCache.get(existingInst) : undefined;
  const def =
    prev && !timeDependentDef && prev.defKey === defKey
      ? prev.def
      : applyAlignParamsToDef(rawDef, state, localTime);

  const inst = getSurfaceInstance(def, state.frame.aspect, isThumb);
  if (!inst) return null;

  const cached = surfaceInstCache.get(inst);
  const rw = Math.max(1, W);
  const rh = Math.max(1, H);
  const fadeColor = !state.style.bg.transparent && state.style.bg.c?.[0] ? state.style.bg.c[0] : null;
  const imagePool = getMediaImagePool(state.media);
  const uniKey = def.layout?.type === 'universe' ? `${defKey}|${imagePool.join(',')}` : '';
  const backMode = state.style.card.back;
  const backColor = backMode === 'solid' ? state.style.card.backColor : null;
  const hasVideo = (state.media?.images ?? []).some(m => m.kind === 'video');
  const contentKey = hasVideo
    ? ''
    : JSON.stringify([
        (state.media?.images ?? []).map(m => m.id),
        state.media?.pins ?? null,
        backMode,
        state.style.card.border,
      ]);

  if (!cached || cached.aspect !== state.frame.aspect) {
    inst.setFormat(state.frame.aspect);
  }
  if (!cached) {
    inst.setBackground(null);
  }
  if (fadeColor && (!cached || cached.fadeColor !== fadeColor)) {
    inst.setFadeColor(fadeColor);
  }
  if (!cached || cached.w !== rw || cached.h !== rh) {
    inst.setRenderSize(rw, rh);
  }
  if (!cached || timeDependentDef || cached.defKey !== defKey) {
    inst.setDefinition(def);
  }
  if (!cached || timeDependentDef || cached.uniKey !== uniKey) {
    if (def.layout?.type === 'universe') {
      inst.setUniLayers(buildUniTargets(def, imagePool));
    } else {
      inst.setUniLayers([]);
    }
  }
  if (!cached || cached.backColor !== backColor) {
    inst.setBackColor(backColor);
  }
  if (!cached || hasVideo || cached.contentKey !== contentKey) {
    inst.setBackContent(
      backMode === 'same' || backMode === 'inverted'
        ? makeAlignContentFn(state.media, { border: state.style.card.border, backMode })
        : null,
    );
    inst.setContent(makeAlignContentFn(state.media, { border: state.style.card.border }));
  }

  surfaceInstCache.set(inst, {
    aspect: state.frame.aspect,
    fadeColor,
    w: rw,
    h: rh,
    defKey,
    def,
    uniKey,
    backColor,
    contentKey,
  });

  inst.renderAt(localTime);
  const isLightBg = !state.style.bg.transparent && isHexLight(state.style.bg.c?.[0]);
  const baseOut =
    def.layout?.type === 'universe'
      ? compositeSolarOutput(inst, def, W, H, imagePool, isLightBg)
      : inst.canvas;
  if (isThumb) {
    if (!thumbStyledCanvas) thumbStyledCanvas = document.createElement('canvas');
    if (thumbStyledCanvas.width !== W || thumbStyledCanvas.height !== H) {
      thumbStyledCanvas.width = W;
      thumbStyledCanvas.height = H;
    }
    const ctx = thumbStyledCanvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(baseOut, 0, 0, W, H);
    }
    return thumbStyledCanvas;
  }
  return applySurfaceStylePost(baseOut, state, W, H, localTime);
}

/**
 * Render a true 3D morph between two Surface Studio shots using
 * `quintComponent.renderMorph`.
 */
export function renderSurfaceMorph(
  fromState: ProjectState,
  toState: ProjectState,
  fromTime: number,
  toTime: number,
  progress: number,
  W: number,
  H: number,
  stagger = 0.45,
): HTMLCanvasElement | null {
  const tplA = byId(fromState.templateId);
  const tplB = byId(toState.templateId);
  if (!tplA.surface || !tplB.surface) return null;

  const rawA = resolveSurfaceDefinition(tplA.id, tplA.surface.familyId, tplA.name, tplA.surface.file);
  const rawB = resolveSurfaceDefinition(tplB.id, tplB.surface.familyId, tplB.name, tplB.surface.file);
  if (!rawA || !rawB) return null;

  const defA = applyAlignParamsToDef(rawA, fromState, fromTime);
  const defB = applyAlignParamsToDef(rawB, toState, toTime);
  const inst = getSurfaceInstance(defA, fromState.frame.aspect);
  if (!inst) return null;

  inst.setFormat(fromState.frame.aspect);
  inst.setBackground(null);
  const fadeState = progress >= 0.5 ? toState : fromState;
  if (!fadeState.style.bg.transparent && fadeState.style.bg.c?.[0]) {
    inst.setFadeColor(fadeState.style.bg.c[0]);
  }
  inst.setRenderSize(Math.max(1, W), Math.max(1, H));
  const activeMedia = fromState.media.images.length ? fromState.media : toState.media;
  const imagePool = getMediaImagePool(activeMedia);
  const activeDef = progress >= 0.5 ? defB : defA;
  if (activeDef.layout?.type === 'universe') {
    inst.setUniLayers(buildUniTargets(activeDef, imagePool));
  } else {
    inst.setUniLayers([]);
  }
  const activeState = progress >= 0.5 ? toState : fromState;
  const activeTime = progress >= 0.5 ? toTime : fromTime;
  const backMode = activeState.style.card.back;
  inst.setBackColor(backMode === 'solid' ? activeState.style.card.backColor : null);
  inst.setBackContent(
    backMode === 'same' || backMode === 'inverted'
      ? makeAlignContentFn(activeMedia, { border: activeState.style.card.border, backMode })
      : null,
  );
  inst.setContent(makeAlignContentFn(activeMedia, { border: activeState.style.card.border }));
  inst.renderMorph(defA, defB, fromTime, toTime, progress, { stagger });
  const baseOut =
    activeDef.layout?.type === 'universe'
      ? compositeSolarOutput(inst, activeDef, W, H, imagePool)
      : inst.canvas;
  return applySurfaceStylePost(baseOut, activeState, W, H, activeTime);
}
