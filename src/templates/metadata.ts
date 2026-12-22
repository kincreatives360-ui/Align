import type { CategoryId, Template, TemplateMeta } from './types';
import { CATEGORIES, TEMPLATES } from './registry';

export interface IndexedTemplateMeta extends Required<TemplateMeta> {
  id: string;
  categoryLabel: string;
  engine: 'align' | 'surface' | 'shader';
  /** Pre-lowercased, space-joined search corpus for instant multi-token matching. */
  searchText: string;
}

const CATEGORY_META: Partial<Record<CategoryId, { tags: string[]; motion: string; mood: string; layout: string }>> = {
  signature: { tags: ['hero', 'featured', 'flagship', 'editorial', 'showcase', 'promo'], motion: 'choreographed', mood: 'editorial', layout: 'hero' },
  transitions: { tags: ['transition', 'wipe', 'morph', 'cut', 'reveal', 'intro', 'outro', 'scale', 'droste'], motion: 'transition', mood: 'dynamic', layout: 'sequence' },
  carousel: { tags: ['carousel', 'slider', 'track', 'strip', 'horizontal', 'marquee', 'scroll', 'feed'], motion: 'linear', mood: 'clean', layout: 'strip' },
  ring: { tags: ['ring', 'orbit', 'circle', 'loop', 'cylinder', 'wheel', '360', 'spin', 'radial'], motion: 'orbital', mood: 'spatial', layout: 'ring' },
  stack: { tags: ['stack', 'grid', 'bento', 'mosaic', 'masonry', 'collage', 'tiles', 'deck', 'apple'], motion: 'stagger', mood: 'structured', layout: 'grid' },
  '3d': { tags: ['3d', 'perspective', 'depth', 'tunnel', 'corridor', 'spatial', 'z-space', 'showcase'], motion: 'depth', mood: 'immersive', layout: '3d' },
  glass: { tags: ['glass', 'liquid', 'lens', 'refraction', 'frost', 'blur', 'translucent', 'apple'], motion: 'fluid', mood: 'glassmorphism', layout: 'layered' },
  gallery: { tags: ['gallery', 'infinite', 'wall', 'museum', 'exhibition', 'portfolio', 'pan'], motion: 'continuous', mood: 'curated', layout: 'wall' },
  kinetic: { tags: ['kinetic', 'physics', 'gravity', 'bounce', 'spline', 'trail', 'domino', 'spring', 'energy'], motion: 'physics', mood: 'energetic', layout: 'dynamic' },
  sculpture: { tags: ['sculpture', 'helix', 'ribbon', 'wave', 'architectural', 'organic', 'form'], motion: 'sculptural', mood: 'artistic', layout: '3d' },
  choreo: { tags: ['choreography', 'dance', 'stagger', 'sequence', 'formation', 'sync'], motion: 'choreographed', mood: 'expressive', layout: 'formation' },
  cinematic: { tags: ['cinematic', 'film', 'trailer', 'dramatic', 'flare', 'lens', 'wide', 'epic'], motion: 'sweeping', mood: 'cinematic', layout: 'widescreen' },
  unfold: { tags: ['unfold', 'fold', 'origami', 'hinge', 'flip', 'accordion', 'book', 'open'], motion: 'fold', mood: 'tactile', layout: 'hinged' },
  twist: { tags: ['twist', 'spin', 'spiral', 'vortex', 'rotate', 'helix', 'torsion'], motion: 'rotational', mood: 'bold', layout: 'spiral' },
  deck: { tags: ['deck', 'poster', 'card', 'fan', 'spread', 'print', 'editorial', 'lookbook'], motion: 'fan', mood: 'editorial', layout: 'deck' },
};

const KEYWORD_SYNONYMS: Array<[RegExp, string[]]> = [
  [/bento|mosaic|masonry|grid/i, ['grid', 'apple', 'dashboard', 'tiles', 'modular', 'editorial']],
  [/spline|trail|curve|bezier/i, ['path', 'curve', 'ribbon', 'flow', 'bezier']],
  [/tunnel|corridor|portal|depth/i, ['zoom', 'flythrough', 'warp', 'perspective', '3d']],
  [/gravity|pile|drop|bounce|fall/i, ['physics', 'collision', 'fall', 'stack', 'tumble']],
  [/droste|infinite|zoom|scale/i, ['recursion', 'nested', 'loop', 'scale', 'zoom']],
  [/wipe|shape|mask|reveal/i, ['transition', 'mask', 'sweep', 'reveal', 'circle']],
  [/loop|track|marquee|conveyor/i, ['belt', 'continuous', 'stream', 'scroll']],
  [/solar|orbit|planet|universe/i, ['space', 'orbital', 'radial', 'satellites', 'ui']],
  [/globe|sphere|world|earth/i, ['3d', 'spherical', 'global', 'orbital']],
  [/glass|lens|frost|liquid/i, ['refraction', 'blur', 'specular', 'translucent']],
  [/minimal|clean|float|soft/i, ['subtle', 'modern', 'saas', 'product']],
  [/flip|fold|hinge|book/i, ['3d', 'turn', 'page', 'origami']],
];

const categoryLabelMap = new Map(CATEGORIES.map(c => [c.id, c.label]));
const metaCache = new Map<string, IndexedTemplateMeta>();

function buildEntry(t: Template): IndexedTemplateMeta {
  const catLabel = categoryLabelMap.get(t.cat) ?? String(t.cat);
  const catDefaults = CATEGORY_META[t.cat];
  const engine: IndexedTemplateMeta['engine'] =
    t.kind === 'surface' ? 'surface' : t.kind === 'flare' ? 'shader' : 'align';

  const tags = new Set<string>();
  if (t.tags) for (const tag of t.tags) tags.add(tag.toLowerCase());
  if (t.meta?.tags) for (const tag of t.meta.tags) tags.add(tag.toLowerCase());
  if (catDefaults) for (const tag of catDefaults.tags) tags.add(tag);

  if (t.isNew) tags.add('new');
  if (t.pro) tags.add('pro');
  if (t.step) tags.add('stepped');
  if (t.fixedN) tags.add('fixed');
  if (t.frame) tags.add(t.frame);
  if (engine === 'surface') tags.add('surface');
  if (engine === 'shader') tags.add('flare');

  if (t.style?.glass?.on) tags.add('glass');
  if (t.style?.lens?.on) tags.add('lens');
  if (t.style?.shadow?.on) tags.add('shadow');
  if (t.style?.shade?.on) tags.add('shade');
  if (t.style?.blur?.on) tags.add('blur');
  if (t.style?.bg?.transparent) tags.add('transparent');
  if (t.style?.bg?.mode) tags.add(t.style.bg.mode);

  const rawText = `${t.id} ${t.name} ${t.desc ?? ''} ${catLabel}`;
  for (const [pattern, syns] of KEYWORD_SYNONYMS) {
    if (pattern.test(rawText)) {
      for (const s of syns) tags.add(s);
    }
  }

  const paramTokens: string[] = [];
  for (const c of t.params) {
    if ('label' in c && c.label) paramTokens.push(c.label);
    if (c.type === 'select' && Array.isArray(c.options)) {
      for (const opt of c.options) {
        paramTokens.push(typeof opt === 'string' ? opt : opt.label);
      }
    }
  }

  const motion = t.meta?.motion ?? catDefaults?.motion ?? (t.step ? 'stepped' : 'continuous');
  const mood = t.meta?.mood ?? catDefaults?.mood ?? (t.style?.glass?.on ? 'glass' : 'modern');
  const layout = t.meta?.layout ?? catDefaults?.layout ?? String(t.cat);

  const searchText = [
    t.id.replace(/[-_]+/g, ' '),
    t.name,
    t.desc ?? '',
    t.cat,
    catLabel,
    engine,
    motion,
    mood,
    layout,
    ...tags,
    ...paramTokens,
  ]
    .join(' ')
    .toLowerCase();

  return {
    id: t.id,
    categoryLabel: catLabel,
    engine,
    tags: [...tags],
    motion,
    mood,
    layout,
    searchText,
  };
}

/** Return the indexed metadata for a template (computed once and cached). */
export function getTemplateMeta(t: Template): IndexedTemplateMeta {
  let entry = metaCache.get(t.id);
  if (!entry) {
    entry = buildEntry(t);
    metaCache.set(t.id, entry);
  }
  return entry;
}

/** Pre-build the metadata index for every registered template. */
export function indexAllTemplates(): Map<string, IndexedTemplateMeta> {
  for (const t of TEMPLATES) {
    getTemplateMeta(t);
  }
  return metaCache;
}

/** Multi-token search across template name, description, category, params, and metadata tags. */
export function matchesTemplateQuery(t: Template, query: string): boolean {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return true;
  const tokens = trimmed.split(/\s+/).filter(Boolean);
  const { searchText } = getTemplateMeta(t);
  return tokens.every(tok => searchText.includes(tok));
}
