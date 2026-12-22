import type {
  ComponentDefinition,
  QuintComponentInstance,
} from './quintComponent';
import { DEFS, TPL_FILES, clone } from './definitions';
import type { MediaState, ProjectState } from '../../state/types';
import { elementFor, mediaPicker } from '../../media/mediaSource';
import { paintPlaceholder } from '../../render/placeholder';
import { byId } from '../registry';
import { buildUniTargets } from './solar/orbitGeometry';
import { renderSolarLayers } from './solar/renderSolar';
import { DEFAULT_SOLAR_IMAGES } from './solar/constants';

const jsonCache = new Map<string, ComponentDefinition>();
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
  return hit ? hit[1] : undefined;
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

  const file = explicitFile ?? findPresetFile(familyId, presetName);
  if (!file) return clone(baseDef);

  const cacheKey = `${familyId}/${file}`;
  const cached = jsonCache.get(cacheKey);
  if (cached) return clone(cached);

  if (!pendingFetches.has(cacheKey) && typeof fetch === 'function') {
    const url = `/templates/${familyId}/${file}`;
    const p = fetch(url)
      .then(res => (res.ok ? res.json() : null))
      .then((data: Record<string, unknown> | null) => {
        if (!data || typeof data !== 'object') return;
        const def =
          data.type === 'quint-composition' && data.defs && typeof data.defs === 'object'
            ? ((data.defs as Record<string, ComponentDefinition>)[familyId] ??
              Object.values(data.defs as Record<string, ComponentDefinition>)[0])
            : (data as unknown as ComponentDefinition);
        if (def && typeof def === 'object' && def.layout) {
          jsonCache.set(cacheKey, def);
          notifyLoaded();
        }
      })
      .catch(() => {
        /* fallback to DEFS[familyId] */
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
  const file = explicitFile ?? findPresetFile(familyId, presetName);
  if (!file) return false;
  const cacheKey = `${familyId}/${file}`;
  return !jsonCache.has(cacheKey);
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
): ComponentDefinition {
  const out = clone(def);
  if (!out.params) out.params = {};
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
  if (state.style?.card?.aspect && state.style.card.aspect !== 'auto') {
    out.content = { ...(out.content ?? {}), aspect: state.style.card.aspect };
  }
  if (
    state.params?.corner === undefined &&
    state.style?.card?.radius !== undefined &&
    Math.abs(state.style.card.radius - 0.06) > 1e-4
  ) {
    out.params.corner = { ...(out.params.corner ?? {}), value: state.style.card.radius };
  }
  if (state.style?.camera) {
    const cam = state.style.camera;
    if (cam.orbit || cam.tilt) {
      if (!out.pose) out.pose = { tilt: { x: 0, y: 0, z: 0 } };
      if (!out.pose.tilt) out.pose.tilt = { x: 0, y: 0, z: 0 };
      out.pose.tilt.x = (out.pose.tilt.x ?? 0) + (Number(cam.tilt) || 0);
      out.pose.tilt.y = (out.pose.tilt.y ?? 0) + (Number(cam.orbit) || 0);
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
let thumbInstance: QuintComponentInstance | null = null;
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

function compositeSolarOutput(
  inst: QuintComponentInstance,
  def: ComponentDefinition,
  W: number,
  H: number,
  imagePool: string[],
): HTMLCanvasElement {
  const w = Math.max(1, Math.round(W));
  const h = Math.max(1, Math.round(H));
  const { back, front, comp } = getSolarCanvases();
  renderSolarLayers(inst, def, back, front, w, h, imagePool, notifyLoaded);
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

function createSurfaceInst(
  def: ComponentDefinition,
  format: string,
): { mount: HTMLDivElement; inst: QuintComponentInstance } | null {
  try {
    const mount = document.createElement('div');
    mount.style.cssText = 'position:fixed;left:-9999px;top:-9999px;width:640px;height:480px;pointer-events:none;opacity:0;';
    document.body.appendChild(mount);
    const inst = loadedCreateComponent!(def, {
      THREE: loadedThree!,
      format,
      preserveDrawingBuffer: true,
    });
    inst.mount(mount);
    inst.setPaused(true);
    inst.setExportDriving(true);
    inst.setBackground(null);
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
      const created = createSurfaceInst(def, format);
      if (!created) return null;
      thumbInstance = created.inst;
    }
    return thumbInstance;
  }
  if (!sharedInstance) {
    const created = createSurfaceInst(def, format);
    if (!created) return null;
    sharedInstance = created.inst;
  }
  return sharedInstance;
}

function makeAlignContentFn(
  media: MediaState,
): (ci: number, ar: number, corner: number) => HTMLCanvasElement | null {
  const picker = mediaPicker(media);
  return (ci: number, ar: number) => {
    const item = picker(ci);
    const w = 512;
    const h = Math.max(64, Math.round(w / Math.max(0.2, ar || 1)));
    const key = `${item ? item.id : `ph:${ci}`}:${w}x${h}`;
    let cvs = contentCanvasCache.get(key);
    const el = item ? elementFor(item) : null;

    if (!cvs) {
      cvs = document.createElement('canvas');
      cvs.width = w;
      cvs.height = h;
      contentCanvasCache.set(key, cvs);
      if (contentCanvasCache.size > 80) {
        const firstKey = contentCanvasCache.keys().next().value;
        if (firstKey) contentCanvasCache.delete(firstKey);
      }
    }

    const ctx = cvs.getContext('2d');
    if (ctx) {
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
          return cvs;
        }
      }
      paintPlaceholder(cvs, ci);
    }
    return cvs;
  };
}

function applySurfaceStylePost(
  source: HTMLCanvasElement,
  state: ProjectState,
  W: number,
  H: number,
): HTMLCanvasElement {
  const card = state.style.card;
  const shadow = state.style.shadow;
  const shade = state.style.shade;
  const needOpacity = card.opacity < 0.999;
  const needBright = Math.abs(card.brightness - 1) > 0.005;
  const needTint = card.tintA > 0.005;
  const needShadow = shadow.on && shadow.alpha > 0.005;
  const needShade = shade.on && Math.abs(shade.amount) > 0.005;
  if (!needOpacity && !needBright && !needTint && !needShadow && !needShade) {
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
  if (needBright) {
    ctx.filter = `brightness(${Math.max(0, card.brightness).toFixed(3)})`;
  }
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

  const def = applyAlignParamsToDef(rawDef, state);
  const isThumb = Boolean(opts?.thumb);
  const inst = getSurfaceInstance(def, state.frame.aspect, isThumb);
  if (!inst) return null;

  inst.setFormat(state.frame.aspect);
  inst.setBackground(null);
  if (!state.style.bg.transparent && state.style.bg.c?.[0]) {
    inst.setFadeColor(state.style.bg.c[0]);
  }
  inst.setRenderSize(Math.max(1, W), Math.max(1, H));
  inst.setDefinition(def);
  const imagePool = getMediaImagePool(state.media);
  if (def.layout?.type === 'universe') {
    inst.setUniLayers(buildUniTargets(def, imagePool));
  } else {
    inst.setUniLayers([]);
  }
  inst.setBackColor(
    state.style.card.back === 'solid' ? state.style.card.backColor : null,
  );
  inst.setContent(makeAlignContentFn(state.media));
  inst.renderAt(localTime);
  const baseOut =
    def.layout?.type === 'universe'
      ? compositeSolarOutput(inst, def, W, H, imagePool)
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
  return applySurfaceStylePost(baseOut, state, W, H);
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

  const defA = applyAlignParamsToDef(rawA, fromState);
  const defB = applyAlignParamsToDef(rawB, toState);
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
  inst.setContent(makeAlignContentFn(activeMedia));
  inst.renderMorph(defA, defB, fromTime, toTime, progress, { stagger });
  const activeState = progress >= 0.5 ? toState : fromState;
  const baseOut =
    activeDef.layout?.type === 'universe'
      ? compositeSolarOutput(inst, activeDef, W, H, imagePool)
      : inst.canvas;
  return applySurfaceStylePost(baseOut, activeState, W, H);
}
