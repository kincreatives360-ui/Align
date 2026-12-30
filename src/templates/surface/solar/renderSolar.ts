import type { ComponentDefinition, QuintComponentInstance } from '../quintComponent';
import { DEFAULT_SOLAR_IMAGES } from './constants';
import { drawUniLayerItem, estimateHalfBox } from './drawLayers';
import { resolveUniLayers } from './layerGeneration';
import { uniFaceOn, uniWarp } from './perspectiveWarp';
import type { UniProjOut } from './types';

export function renderSolarLayers(
  comp: QuintComponentInstance,
  def: ComponentDefinition,
  backCanvas: HTMLCanvasElement | null,
  frontCanvas: HTMLCanvasElement | null,
  w: number,
  h: number,
  imagePool: string[] = DEFAULT_SOLAR_IMAGES,
  onImgLoad?: () => void,
  isLightBg = false,
) {
  if (!backCanvas || !frontCanvas || w <= 0 || h <= 0) return;
  [backCanvas, frontCanvas].forEach((cv) => {
    if (cv.width !== w || cv.height !== h) {
      cv.width = w;
      cv.height = h;
    }
    const g = cv.getContext('2d');
    g?.setTransform(1, 0, 0, 1, 0, 0);
    g?.clearRect(0, 0, w, h);
  });

  if (def.layout?.type !== 'universe' || typeof comp.uniLayers !== 'function') return;

  const out = comp.uniLayers() as UniProjOut[];
  const layers = resolveUniLayers(def, imagePool);
  const elK = Number(def.params?.uniElSize?.value ?? 100) / 100;
  const turn = String(def.params?.uniFace?.value || 'face') === 'turn';
  const backCtx = backCanvas.getContext('2d');
  const frontCtx = frontCanvas.getContext('2d');
  const reloadCb =
    onImgLoad ??
    (() => {
      if (def.layout?.type !== 'universe') return;
      renderSolarLayers(comp, def, backCanvas, frontCanvas, w, h, imagePool, undefined, isLightBg);
    });

  const sorted = out.slice().sort((a, b) => a.z - b.z);
  for (const o of sorted) {
    const L = layers.find((x) => x.id === o.id);
    if (!L || o.op <= 0.005 || o.s <= 0.01) continue;

    const cx = o.x * w;
    const cy = o.y * h;
    const U = o.k * h * elK * ((Number(L.scale) || 100) / 100) * o.s;
    const backAlpha = Math.max(0, Math.min(1, o.op * (1 - o.over)));
    const frontAlpha = Math.max(0, Math.min(1, o.op * o.over));
    const useWarp = turn && !uniFaceOn(o);

    if (backCtx && backAlpha > 0.01) {
      if (useWarp) {
        const [hw, hh2] = estimateHalfBox(L, U);
        uniWarp(backCtx, w, h, o, hw, hh2, (sc) => drawUniLayerItem(sc, L, cx, cy, U, backAlpha, reloadCb, isLightBg));
      } else {
        drawUniLayerItem(backCtx, L, cx, cy, U, backAlpha, reloadCb, isLightBg);
      }
    }
    if (frontCtx && frontAlpha > 0.01) {
      if (useWarp) {
        const [hw, hh2] = estimateHalfBox(L, U);
        uniWarp(frontCtx, w, h, o, hw, hh2, (sc) =>
          drawUniLayerItem(sc, L, cx, cy, U, frontAlpha, reloadCb, isLightBg),
        );
      } else {
        drawUniLayerItem(frontCtx, L, cx, cy, U, frontAlpha, reloadCb, isLightBg);
      }
    }
  }
}
