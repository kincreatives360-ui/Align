import type { ProjectState, ShotState } from './types';
import { SCHEMA_VERSION } from './types';
import {
  newProject,
  BASE_STYLE,
  DEFAULT_ANIMATION,
  DEFAULT_COMPOSITION,
  DEFAULT_SHOT_TIMING,
  DEFAULT_TRANSITION,
  createShot,
} from './defaults';
import { TEMPLATES } from '../templates/registry';
import { syncActiveShotToRoot } from './shots';

/**
 * Bring a saved project up to the current schema.
 *
 * Old drafts are always recoverable — we would rather show a slightly odd
 * project than refuse to open someone's work. Anything unrecognised falls
 * back to the default for that field.
 */

type Draft = Omit<Partial<ProjectState>, 'v'> & { v?: number };

function mergeStyle(unknown: unknown): ProjectState['style'] {
  const base = structuredClone(BASE_STYLE);
  if (unknown === null || typeof unknown !== 'object') return base;
  const incoming = unknown as Record<string, Record<string, unknown>>;

  for (const [group, values] of Object.entries(incoming)) {
    const target = base as unknown as Record<string, Record<string, unknown>>;
    if (!(group in target) || typeof values !== 'object' || values === null) continue;
    for (const [key, value] of Object.entries(values)) {
      if (key in target[group]) target[group][key] = value;
    }
  }
  const rawFx = incoming.fx;
  if (rawFx && typeof rawFx === 'object') {
    if (rawFx.grainOn === undefined && Number(rawFx.grain ?? 0) > 0) base.fx.grainOn = true;
    if (rawFx.vignetteOn === undefined && Number(rawFx.vignette ?? 0) !== 0) base.fx.vignetteOn = true;
    if (rawFx.bloomOn === undefined && Number(rawFx.bloom ?? 0) > 0) base.fx.bloomOn = true;
    if (rawFx.chromaOn === undefined && Number(rawFx.chroma ?? 0) !== 0) base.fx.chromaOn = true;
    if (rawFx.contrastOn === undefined && rawFx.contrast !== undefined && Number(rawFx.contrast) !== 1) base.fx.contrastOn = true;
    if (rawFx.saturationOn === undefined && rawFx.saturation !== undefined && Number(rawFx.saturation) !== 1) base.fx.saturationOn = true;
    if (rawFx.exposureOn === undefined && rawFx.exposure !== undefined && Number(rawFx.exposure) !== 1) base.fx.exposureOn = true;
  }
  if (Array.isArray(incoming.overlays)) {
    base.overlays = structuredClone(incoming.overlays as unknown as ProjectState['style']['overlays']);
  }
  return base;
}

function normalizeTemplate(stored: unknown, fallback: string): { templateId: string; matched: boolean } {
  const id = typeof stored === 'string' ? stored : '';
  const matched = TEMPLATES.some(template => template.id === id);
  return { templateId: matched ? id : fallback, matched };
}

function normalizeShot(
  raw: Partial<ShotState>,
  index: number,
  fresh: ProjectState,
  oldVersion: number,
): ShotState {
  const { templateId, matched } = normalizeTemplate(raw.templateId, fresh.templateId);
  const params = matched ? (raw.params ?? {}) : { ...fresh.params };
  const rawStyle = oldVersion === 1
    ? { ...(raw.style ?? {}), fx: { grain: 0, vignette: 0, bloom: 0, chroma: 0, contrast: 1, saturation: 1, exposure: 1 } }
    : raw.style;

  const base = createShot({
    id: typeof raw.id === 'string' && raw.id ? raw.id : `shot-${index + 1}`,
    name: typeof raw.name === 'string' && raw.name ? raw.name : `Shot ${index + 1}`,
    templateId,
    params,
  });

  return {
    ...base,
    style: mergeStyle(rawStyle),
    animation: { ...DEFAULT_ANIMATION, ...(raw.animation ?? {}) },
    composition: {
      ...DEFAULT_COMPOSITION,
      ...(raw.composition ?? {}),
      distribution: { ...DEFAULT_COMPOSITION.distribution, ...(raw.composition?.distribution ?? {}) },
    },
    media: {
      ...fresh.media,
      ...(raw.media ?? {}),
      images: raw.media?.images ?? [],
      pins: raw.media?.pins && typeof raw.media.pins === 'object' ? { ...raw.media.pins } : undefined,
    },
    keyframes: raw.keyframes && typeof raw.keyframes === 'object' ? structuredClone(raw.keyframes) : undefined,
    easingCurve: Array.isArray(raw.easingCurve) && raw.easingCurve.length === 4 ? raw.easingCurve : undefined,
    timing: {
      trimIn: Math.max(0, Number(raw.timing?.trimIn) || 0),
      trimOut: Math.max(0, Number(raw.timing?.trimOut) || 0),
    },
    transitionIn: {
      ...DEFAULT_TRANSITION,
      ...(raw.transitionIn ?? {}),
      duration: Math.max(0, Number(raw.transitionIn?.duration) || 0),
    },
  };
}

/** Upgrade a draft of any known version to `SCHEMA_VERSION`. */
export function migrate(draft: unknown): ProjectState {
  const fresh = newProject();
  if (draft === null || typeof draft !== 'object') return fresh;

  const d = draft as Draft;
  const oldVersion = d.v ?? 0;

  const rawShots = Array.isArray(d.shots) && d.shots.length > 0
    ? d.shots
    : [{
        id: 'shot-1',
        name: 'Shot 1',
        templateId: d.templateId,
        params: d.params,
        style: d.style,
        animation: d.animation,
        composition: d.composition,
        media: d.media,
        timing: { ...DEFAULT_SHOT_TIMING },
        transitionIn: { ...DEFAULT_TRANSITION },
      }];

  const shots = rawShots.map((shot, i) => normalizeShot(shot, i, fresh, oldVersion));
  const activeShotId = typeof d.activeShotId === 'string' && shots.some(s => s.id === d.activeShotId)
    ? d.activeShotId
    : shots[0].id;

  return syncActiveShotToRoot({
    ...fresh,
    ...d,
    v: SCHEMA_VERSION,
    shots,
    activeShotId,
    frame: { ...fresh.frame, ...(d.frame ?? {}) },
    export: { ...fresh.export, ...(d.export ?? {}) },
  });
}
