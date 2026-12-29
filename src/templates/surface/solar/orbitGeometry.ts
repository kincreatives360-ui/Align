import type { ComponentDefinition } from '../quintComponent';
import { DEFAULT_SOLAR_IMAGES, UNI_ANCHORS } from './constants';
import { resolveUniLayers } from './layerGeneration';

export function buildUniTargets(def: ComponentDefinition, imagePool: string[] = DEFAULT_SOLAR_IMAGES) {
  const p = def.params || {};
  const layers = resolveUniLayers(def, imagePool);
  const depthPct = Number(p.uniDepth?.value ?? 50);
  const sxRaw = Number(p.uniSpread?.value ?? 50);
  const syRaw = Number(p.uniSpreadY?.value ?? 50);
  const spreadX = sxRaw <= 50 ? 0.5 + sxRaw / 100 : 1 + (sxRaw - 50) / 50;
  const spreadY = syRaw <= 50 ? 0.5 + syRaw / 100 : 1 + (syRaw - 50) / 50;
  const dk = 0.08 + (depthPct / 100) * 1.1;
  const dist = String(p.uniDist?.value || 'mixed');
  const distOverride = Boolean(p.uniDistOverride?.value);

  return layers.map((L, idx) => {
    const anchor = UNI_ANCHORS[idx % UNI_ANCHORS.length];
    const px = L.pos ? L.pos.x : anchor[0];
    const py = L.pos ? L.pos.y : anchor[1];
    const zSign =
      !distOverride && L.front === true
        ? 1
        : !distOverride && L.front === false
          ? -1
          : dist === 'front'
            ? 1
            : dist === 'back'
              ? -1
              : idx % 2 === 0
                ? 1
                : -1;
    const zs = L.zs ?? anchor[2];
    return {
      id: L.id,
      slot: L.slot ?? idx,
      x: px * spreadX,
      y: py * spreadY,
      z: zSign * zs * dk,
      ph: ((L.slot ?? idx) * 1.37) % (Math.PI * 2),
      hold: false,
    };
  });
}
