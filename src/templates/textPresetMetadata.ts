import {
  TEXT_PRESETS,
  TEXT_PRESET_CATEGORIES,
  type TextPresetCategoryId,
  type TextPresetDef,
} from './textPresets';

export type TextPresetGroupId =
  | 'typography'
  | 'motion'
  | 'entrances'
  | 'spatial'
  | 'effects'
  | 'rhythm';

export interface TextPresetGroupInfo {
  id: TextPresetGroupId;
  label: string;
  categories: TextPresetCategoryId[];
}

export interface IndexedTextPresetMeta {
  id: string;
  group: TextPresetGroupId;
  groupLabel: string;
  category: TextPresetCategoryId;
  categoryLabel: string;
  mood: string;
  speed: 'fast' | 'medium' | 'slow';
  tags: string[];
  /** Pre-lowercased, space-joined search corpus for instant multi-token matching. */
  searchText: string;
}

/** High-level filter categories grouping the 20 fine-grained text preset families. */
export const TEXT_PRESET_GROUPS: TextPresetGroupInfo[] = [
  {
    id: 'typography',
    label: 'Typography',
    categories: ['change-font', 'variable-axes', 'color', 'selection'],
  },
  {
    id: 'motion',
    label: 'Motion & Transform',
    categories: ['motion', 'scale', 'rotate', 'movement'],
  },
  {
    id: 'entrances',
    label: 'Entrances & Exits',
    categories: ['enter', 'exit', 'fade', 'transitions'],
  },
  {
    id: 'spatial',
    label: '3D & Spatial',
    categories: ['3d', 'path'],
  },
  {
    id: 'effects',
    label: 'Effects & Deform',
    categories: ['deform', 'pixel-assemble'],
  },
  {
    id: 'rhythm',
    label: 'Rhythm & Repeat',
    categories: ['music', 'repeater', 'cycler', 'marquee'],
  },
];

const CATEGORY_DEFAULTS: Record<TextPresetCategoryId, { group: TextPresetGroupId; mood: string; tags: string[] }> = {
  'change-font': { group: 'typography', mood: 'editorial', tags: ['font', 'typeface', 'swap', 'editorial', 'brand'] },
  'variable-axes': { group: 'typography', mood: 'editorial', tags: ['variable', 'weight', 'width', 'slant', 'optical', 'axes'] },
  color: { group: 'typography', mood: 'vibrant', tags: ['color', 'gradient', 'hue', 'tint', 'highlight'] },
  selection: { group: 'typography', mood: 'editorial', tags: ['selection', 'highlight', 'underline', 'box', 'cursor'] },
  motion: { group: 'motion', mood: 'energetic', tags: ['motion', 'kinetic', 'move', 'slide', 'wave', 'bounce'] },
  scale: { group: 'motion', mood: 'bold', tags: ['scale', 'zoom', 'pop', 'grow', 'shrink', 'punch'] },
  rotate: { group: 'motion', mood: 'playful', tags: ['rotate', 'spin', 'tilt', 'twist', 'flip'] },
  movement: { group: 'motion', mood: 'fluid', tags: ['orbit', 'float', 'drift', 'loop', 'path'] },
  enter: { group: 'entrances', mood: 'clean', tags: ['enter', 'intro', 'reveal', 'in', 'appear'] },
  exit: { group: 'entrances', mood: 'clean', tags: ['exit', 'outro', 'out', 'vanish', 'leave'] },
  fade: { group: 'entrances', mood: 'minimal', tags: ['fade', 'opacity', 'dissolve', 'soft', 'subtle'] },
  transitions: { group: 'entrances', mood: 'cinematic', tags: ['transition', 'morph', 'wipe', 'cut', 'title'] },
  '3d': { group: 'spatial', mood: 'immersive', tags: ['3d', 'extrude', 'cylinder', 'sphere', 'perspective', 'depth'] },
  path: { group: 'spatial', mood: 'expressive', tags: ['path', 'curve', 'arc', 'wave', 'circle', 'bend'] },
  deform: { group: 'effects', mood: 'bold', tags: ['deform', 'warp', 'liquify', 'glitch', 'distort', 'stretch'] },
  'pixel-assemble': { group: 'effects', mood: 'digital', tags: ['pixel', 'digital', 'assemble', 'matrix', 'retro', 'tech'] },
  music: { group: 'rhythm', mood: 'rhythmic', tags: ['music', 'audio', 'beat', 'reactive', 'bpm', 'pulse'] },
  repeater: { group: 'rhythm', mood: 'bold', tags: ['repeater', 'echo', 'trail', 'stack', 'clone', 'duplicate'] },
  cycler: { group: 'rhythm', mood: 'editorial', tags: ['cycler', 'words', 'swap', 'headline', 'ticker'] },
  marquee: { group: 'rhythm', mood: 'clean', tags: ['marquee', 'scroll', 'ticker', 'banner', 'loop', 'continuous'] },
};

const KEYWORD_SYNONYMS: Array<[RegExp, string[]]> = [
  [/bounce|spring|elastic|pop/i, ['bouncy', 'playful', 'spring', 'snappy']],
  [/wave|ripple|sine|float/i, ['smooth', 'fluid', 'organic', 'wave']],
  [/glitch|jitter|random|scramble/i, ['digital', 'cyber', 'energetic', 'tech']],
  [/type|cursor|caret|select/i, ['typewriter', 'editorial', 'ui', 'code']],
  [/3d|cylinder|sphere|cube|tilt/i, ['spatial', 'perspective', 'depth', '3d']],
  [/beat|audio|music|pulse/i, ['sound', 'bpm', 'reactive', 'sync']],
  [/fade|blur|soft|glow/i, ['minimal', 'clean', 'cinematic', 'subtle']],
];

const catLabelMap = new Map(TEXT_PRESET_CATEGORIES.map(c => [c.id, c.label]));
const groupLabelMap = new Map(TEXT_PRESET_GROUPS.map(g => [g.id, g.label]));
const metaCache = new Map<string, IndexedTextPresetMeta>();

function buildTextPresetMeta(preset: TextPresetDef): IndexedTextPresetMeta {
  const defaults = CATEGORY_DEFAULTS[preset.category];
  const categoryLabel = catLabelMap.get(preset.category) ?? preset.category;
  const groupLabel = groupLabelMap.get(defaults.group) ?? defaults.group;

  const tags = new Set<string>(defaults.tags);
  tags.add(preset.category);
  tags.add(defaults.group);

  let maxSpeed = 1;
  for (const anim of preset.animators ?? []) {
    if (anim.type) tags.add(String(anim.type).toLowerCase());
    if (anim.selector) tags.add(String(anim.selector).toLowerCase());
    if (anim.split) tags.add(String(anim.split).toLowerCase());
    if (anim.easing) tags.add(String(anim.easing).toLowerCase());
    if (typeof anim.speed === 'number' && anim.speed > maxSpeed) maxSpeed = anim.speed;
  }
  if (preset.repeater) tags.add('repeater');
  if (preset.movement) tags.add('movement');
  if (preset.textPatch?.shape3d && preset.textPatch.shape3d.type !== 'none') tags.add('3d');
  if (preset.textPatch?.path && preset.textPatch.path.type !== 'none') tags.add('path');
  if (preset.textPatch?.deform && preset.textPatch.deform.type !== 'none') tags.add('deform');
  if (preset.textPatch?.marquee && preset.textPatch.marquee !== 'none') tags.add('marquee');
  if (preset.textPatch?.cycler?.on) tags.add('cycler');

  const rawText = `${preset.id} ${preset.name} ${categoryLabel} ${groupLabel}`;
  for (const [pattern, syns] of KEYWORD_SYNONYMS) {
    if (pattern.test(rawText)) {
      for (const s of syns) tags.add(s);
    }
  }

  const speed: IndexedTextPresetMeta['speed'] =
    maxSpeed >= 1.8 ? 'fast' : maxSpeed <= 0.7 ? 'slow' : 'medium';

  const searchText = [
    preset.id.replace(/[-_]+/g, ' '),
    preset.name,
    preset.category,
    categoryLabel,
    defaults.group,
    groupLabel,
    defaults.mood,
    speed,
    ...tags,
  ]
    .join(' ')
    .toLowerCase();

  return {
    id: preset.id,
    group: defaults.group,
    groupLabel,
    category: preset.category,
    categoryLabel,
    mood: defaults.mood,
    speed,
    tags: [...tags],
    searchText,
  };
}

export function getTextPresetMeta(preset: TextPresetDef): IndexedTextPresetMeta {
  let entry = metaCache.get(preset.id);
  if (!entry) {
    entry = buildTextPresetMeta(preset);
    metaCache.set(preset.id, entry);
  }
  return entry;
}

export function indexAllTextPresets(): IndexedTextPresetMeta[] {
  return TEXT_PRESETS.map(getTextPresetMeta);
}

export function matchesTextPresetQuery(preset: TextPresetDef, rawQuery: string): boolean {
  const tokens = rawQuery.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return true;
  const corpus = getTextPresetMeta(preset).searchText;
  return tokens.every(tok => corpus.includes(tok));
}
