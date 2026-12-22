import type { CategoryId, Template, CardPose, Env, P } from './types';
import { SIGNATURE_TEMPLATES } from './catalog/signature';
import { TRANSITION_TEMPLATES } from './catalog/transitions';
import { CAROUSEL_TEMPLATES } from './catalog/carousel';
import { RING_TEMPLATES } from './catalog/ring';
import { RING_PRO_TEMPLATES } from './catalog/ringPro';
import { STACK_TEMPLATES } from './catalog/stack';
import { SHOWCASE3D_TEMPLATES } from './catalog/showcase3d';
import { GLASS_TEMPLATES } from './catalog/glass';
import { GALLERY_TEMPLATES } from './catalog/gallery';
import { KINETIC_TEMPLATES } from './catalog/kinetic';
import { SCULPTURE_TEMPLATES } from './catalog/sculpture';
import { CHOREOGRAPHY_A_TO_E_TEMPLATES } from './catalog/choreographyAtoE';
import { CHOREOGRAPHY_F_TO_J_TEMPLATES } from './catalog/choreographyFtoJ';
import { CLOTH_TEMPLATES } from './catalog/cloth';
import { CINEMATIC_TEMPLATES } from './catalog/cinematic';
import { UNFOLD_TEMPLATES } from './catalog/unfold';
import { TWIST_TEMPLATES } from './catalog/twist';
import { DECK_TEMPLATES } from './catalog/deck';
import { STUDIO_EXTRA_TEMPLATES } from './catalog/studioExtras';
import { SURFACE_CATEGORIES, SURFACE_TEMPLATES } from './catalog/surface';

export const LIQUID_LENS: Template = GLASS_TEMPLATES[0];
/** The reference template catalogue. */

export const CATEGORIES: { id: CategoryId; label: string }[] = [
  { id: 'signature', label: 'Signature' },
  { id: 'transitions', label: 'Transitions' },
  { id: 'carousel', label: 'Carousel & Slider' },
  { id: 'ring', label: 'Ring & Orbit' },
  { id: 'stack', label: 'Stack & Grid' },
  { id: '3d', label: '3D Showcase' },
  { id: 'glass', label: 'Liquid Glass' },
  { id: 'gallery', label: 'Infinite Gallery' },
  { id: 'kinetic', label: 'Kinetic' },
  { id: 'sculpture', label: 'Sculpture' },
  { id: 'choreo', label: 'Choreography' },
  { id: 'cinematic', label: 'Cinematic' },
  { id: 'unfold', label: 'Fold & Unfold' },
  { id: 'twist', label: 'Twist & Spin' },
  { id: 'deck', label: 'Decks & Posters' },
  ...SURFACE_CATEGORIES,
];

/** All templates, in display order. */
export const TEMPLATES: Template[] = [
  ...SIGNATURE_TEMPLATES,
  ...TRANSITION_TEMPLATES,
  // Carousel & Slider
  ...CAROUSEL_TEMPLATES,
  ...CLOTH_TEMPLATES,
  // Ring & Orbit
  ...RING_TEMPLATES,
  ...RING_PRO_TEMPLATES,
  // Stack & Grid
  ...STACK_TEMPLATES,
  ...SHOWCASE3D_TEMPLATES,
  ...GLASS_TEMPLATES,
  ...GALLERY_TEMPLATES,
  ...KINETIC_TEMPLATES,
  ...SCULPTURE_TEMPLATES,
  ...CHOREOGRAPHY_A_TO_E_TEMPLATES,
  ...CHOREOGRAPHY_F_TO_J_TEMPLATES,
  ...CINEMATIC_TEMPLATES,
  ...UNFOLD_TEMPLATES,
  ...TWIST_TEMPLATES,
  ...DECK_TEMPLATES,
  ...STUDIO_EXTRA_TEMPLATES,
  ...SURFACE_TEMPLATES,
];

/** Surface categories (also available via dynamic import). */
export const SURFACE_CATEGORIES_READY: { id: CategoryId; label: string }[] = SURFACE_CATEGORIES;
/** Surface templates (also available via dynamic import). */
export const SURFACE_TEMPLATES_READY: Template[] = SURFACE_TEMPLATES;

/**
 * Dynamically import surface data to keep the initial bundle small.
 * The surface metadata (~635 kB engine chunk) is loaded on demand
 * when a surface category is selected or the Solar panel is opened.
 */
export async function loadSurfaceData() {
  // This is a no-op if surface data is already loaded (modules cached)
  const { SURFACE_CATEGORIES, SURFACE_TEMPLATES } = await import('./catalog/surface');
  return { SURFACE_CATEGORIES, SURFACE_TEMPLATES };
}

/** Look up a template by id. */
export function byId(id: string): Template {
  const found = TEMPLATES.find(t => t.id === id);
  if (found) return found;
  // Return a minimal template with required layout function
  return {
    id: 'placeholder',
    name: 'Placeholder',
    cat: 'carousel' as CategoryId,
    desc: 'A calm horizontal drift through your images.',
    n: 6,
    aspect: 1.5,
    frame: '16:9' as const,
    dur: 10,
    params: [],
    layout: (_i: number, _params: P, _env: Env) => {
      // Layout function for placeholder template - no-op
      return {} as CardPose;
    },
  };
}

/** Count of templates in one category. */
export function countIn(cat: CategoryId): number {
  return TEMPLATES.filter(t => t.cat === cat).length;
}
