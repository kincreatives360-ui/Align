import type { ComponentDefinition } from '../quintComponent';
import {
  DEFAULT_SOLAR_IMAGES,
  SAMPLE_PILLS,
  SAMPLE_SHAPES,
  SAMPLE_TEXTS,
  UNI_ANCHORS,
  UNI_KINDS,
} from './constants';
import type { UniLayerSpec } from './types';

function seededRand(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function getEnabledKinds(def: ComponentDefinition): Array<UniLayerSpec['kind']> {
  const raw = (def.params?.uniKinds?.value as Record<string, number> | undefined) ?? {
    pill: 1,
    text: 1,
    shape: 1,
    logo: 1,
    image: 1,
  };
  const weighted: Array<UniLayerSpec['kind']> = [];
  for (const k of UNI_KINDS) {
    const w = k === 'image' ? (Number(raw[k] ?? 0) >= 1 ? Number(raw[k]) : 0) : Number(raw[k] ?? 1);
    if (w >= 1) {
      weighted.push(k);
      if (w >= 2) weighted.push(k, k);
    }
  }
  return weighted;
}

export function generateUniLayers(
  def: ComponentDefinition,
  seed: number,
  count: number,
  imagePool: string[] = DEFAULT_SOLAR_IMAGES,
): UniLayerSpec[] {
  const enabled = getEnabledKinds(def);
  const kinds = enabled.length
    ? enabled
    : (['pill', 'text', 'shape', 'image'] as Array<UniLayerSpec['kind']>);
  const pool = imagePool.length ? imagePool : DEFAULT_SOLAR_IMAGES;
  const out: UniLayerSpec[] = [];

  for (let i = 0; i < count; i++) {
    const rKind = seededRand(seed * 97 + i * 19 + 3);
    const kind = kinds[Math.floor(rKind * kinds.length) % kinds.length];
    const anchor = UNI_ANCHORS[(i + seed * 3) % UNI_ANCHORS.length];
    const jx = (seededRand(seed * 31 + i * 11 + 1) - 0.5) * 0.45;
    const jy = (seededRand(seed * 47 + i * 13 + 7) - 0.5) * 0.35;
    const imgSrc = pool[(i + seed + 1) % pool.length] || DEFAULT_SOLAR_IMAGES[0];
    const o: Record<string, unknown> =
      kind === 'pill'
        ? {
            text: SAMPLE_PILLS[(i + seed) % SAMPLE_PILLS.length],
            fill: 'glass',
            color: '#ffffff',
            radius: 100,
          }
        : kind === 'text'
          ? {
              text: SAMPLE_TEXTS[(i + seed) % SAMPLE_TEXTS.length],
              color: '#ffffff',
              weight: '600',
              role: i % 3 === 0 ? 'hero' : 'headline',
            }
          : kind === 'shape'
            ? {
                visualShape: SAMPLE_SHAPES[(i + seed) % SAMPLE_SHAPES.length],
                fillColor: '#ffffff',
                fill: i % 2 === 0 ? 'glass' : 'solid',
              }
            : kind === 'logo'
              ? { src: '/surface-mark.svg' }
              : { src: imgSrc, radius: 14 };

    out.push({
      id: `uni-${seed}-${i}`,
      slot: i,
      kind,
      pos: { x: Number((anchor[0] + jx).toFixed(2)), y: Number((anchor[1] + jy).toFixed(2)) },
      front: null,
      scale: 100,
      zs: anchor[2],
      o,
    });
  }
  return out;
}

export function resolveUniLayers(
  def: ComponentDefinition,
  imagePool: string[] = DEFAULT_SOLAR_IMAGES,
): UniLayerSpec[] {
  const p = def.params || {};
  const explicit = (p.uniLayers?.value as UniLayerSpec[] | undefined) || [];
  const count = Math.max(0, Math.min(20, Math.round(Number(p.uniCount?.value ?? explicit.length ?? 6))));
  const seed = Math.round(Number(p.uniSeed?.value ?? 0));
  const seedOverride = Boolean(p.uniSeedOverride?.value);

  if (count === 0) return [];

  if (explicit.length > 0 && !seedOverride) {
    if (explicit.length >= count) {
      return explicit.slice(0, count);
    }
    const extra = generateUniLayers(def, seed + 1, count - explicit.length, imagePool).map((L, idx) => ({
      ...L,
      id: `uni-ext-${seed}-${explicit.length + idx}`,
      slot: explicit.length + idx,
    }));
    return [...explicit, ...extra];
  }

  return generateUniLayers(def, seed, count, imagePool);
}
