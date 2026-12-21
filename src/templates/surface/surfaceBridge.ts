import * as THREE from 'three';
import {
  createComponent,
  type ComponentDefinition,
  type QuintComponentInstance,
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

/** Apply Align's `state.params` and `state.style` overrides onto a Surface `ComponentDefinition`. */
export function applyAlignParamsToDef(
  def: ComponentDefinition,
  state: ProjectState,
): ComponentDefinition {
  const out = clone(def);
  if (!out.params) out.params = {};
  for (const [k, v] of Object.entries(state.params ?? {})) {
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
  return out;
}

let sharedMount: HTMLDivElement | null = null;
let sharedInstance: QuintComponentInstance | null = null;
let solarBackCanvas: HTMLCanvasElement | null = null;
let solarFrontCanvas: HTMLCanvasElement | null = null;
let solarCompositeCanvas: HTMLCanvasElement | null = null;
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

function getMediaImagePool(media: MediaState): string[] {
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

function getSurfaceInstance(def: ComponentDefinition, format: string): QuintComponentInstance | null {
  if (typeof document === 'undefined') return null;
  if (!sharedInstance) {
    try {
      sharedMount = document.createElement('div');
      sharedMount.style.cssText = 'position:fixed;left:-9999px;top:-9999px;width:640px;height:480px;pointer-events:none;opacity:0;';
      document.body.appendChild(sharedMount);
      sharedInstance = createComponent(def, {
        THREE,
        format,
        preserveDrawingBuffer: true,
      });
      sharedInstance.mount(sharedMount);
      sharedInstance.setPaused(true);
      sharedInstance.setExportDriving(true);
      sharedInstance.setBackground(null);
    } catch (err) {
      console.warn('Align: Surface Three.js renderer failed to start:', err);
      sharedInstance = null;
      return null;
    }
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

/**
 * Render a Surface Studio template frame at `localTime` and pixel size `W x H`
 * using Surface's exact `quintComponent` Three.js engine.
 */
export function renderSurfaceFrame(
  state: ProjectState,
  localTime: number,
  W: number,
  H: number,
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

  const def = applyAlignParamsToDef(rawDef, state);
  const inst = getSurfaceInstance(def, state.frame.aspect);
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
  if (def.layout?.type === 'universe') {
    return compositeSolarOutput(inst, def, W, H, imagePool);
  }
  return inst.canvas;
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
  if (activeDef.layout?.type === 'universe') {
    return compositeSolarOutput(inst, activeDef, W, H, imagePool);
  }
  return inst.canvas;
}
