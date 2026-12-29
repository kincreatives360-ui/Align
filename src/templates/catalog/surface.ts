import type { ControlDef } from '../../state/controls';
import type { CategoryId, CategoryInfo, Template, CardPose, Env, P } from '../types';
import {
  SURFACE_FAMILY_CONTROLS,
  SURFACE_FAMILY_META,
  SURFACE_PRESET_ITEMS,
  type SurfaceControlSchema,
} from './surfaceData';
import { TPL_FILES } from '../surface/definitions';

function toControlDef(schema: SurfaceControlSchema): ControlDef {
  if (schema.type === 'select') {
    return {
      type: 'select',
      path: `params.${schema.key}`,
      label: schema.label,
      options: schema.options ?? [],
      def: String(schema.def),
    };
  }
  if (schema.type === 'toggle') {
    return {
      type: 'toggle',
      path: `params.${schema.key}`,
      label: schema.label,
      def: Boolean(schema.def),
    };
  }
  if (schema.type === 'text') {
    return {
      type: 'text',
      path: `params.${schema.key}`,
      label: schema.label,
      def: String(schema.def),
    };
  }
  return {
    type: 'range',
    path: `params.${schema.key}`,
    label: schema.label,
    min: schema.min ?? 0,
    max: schema.max ?? 1,
    step: schema.step ?? 0.01,
    def: Number(schema.def) || 0,
  };
}

function findFile(familyId: string, name: string): string | undefined {
  const list = TPL_FILES[familyId];
  if (!list) return undefined;
  const hit = list.find(e => e[0].toLowerCase() === name.toLowerCase());
  return hit && typeof hit[1] === 'string' ? hit[1] : undefined;
}

const fallbackLayout = (i: number, _params: P, env: Env): CardPose => {
  const a = ((i / Math.max(1, env.n)) + env.p) * Math.PI * 2;
  return {
    x: Math.sin(a) * 0.65,
    y: Math.sin(a * 2) * 0.08,
    z: (Math.cos(a) - 1) * 0.5,
    ry: -Math.sin(a) * 0.35,
  };
};

export const SURFACE_CATEGORIES: CategoryInfo[] = Object.entries(SURFACE_FAMILY_META).map(
  ([familyId, meta]) => ({
    id: `surface-${familyId}` as CategoryId,
    label: meta.name,
  }),
);

/**
 * All 201 Surface Studio templates across 19 families, wired to Surface's
 * `quintComponent` Three.js engine for 100% render parity.
 */
export const SURFACE_TEMPLATES: Template[] = SURFACE_PRESET_ITEMS.map(item => {
  const familyMeta = SURFACE_FAMILY_META[item.familyId];
  const familyControls = SURFACE_FAMILY_CONTROLS[item.familyId] ?? [];

  const params: ControlDef[] = familyControls.map(schema => {
    const defVal = item.params[schema.key] ?? schema.def;
    return toControlDef({ ...schema, def: defVal });
  });

  return {
    id: item.id,
    name: item.name,
    cat: `surface-${item.familyId}` as CategoryId,
    desc: familyMeta?.desc ?? 'Surface Studio 3D motion template.',
    isNew: familyMeta?.isNew ?? false,
    kind: 'surface',
    n: item.n,
    aspect: item.aspect,
    frame: '16:9',
    dur: item.dur,
    params,
    surface: {
      familyId: item.familyId,
      file: findFile(item.familyId, item.name),
    },
    layout: fallbackLayout,
  };
});
