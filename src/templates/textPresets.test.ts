import { describe, it, expect } from 'vitest';
import { TEXT_PRESETS, TEXT_PRESET_CATEGORIES, byTextPresetId } from './textPresets';
import {
  TEXT_PRESET_GROUPS,
  getTextPresetMeta,
  indexAllTextPresets,
  matchesTextPresetQuery,
} from './textPresetMetadata';

describe('textPresets catalog', () => {
  it('includes all 20 Swash preset categories and exact 203 presets with no duplicates', () => {
    expect(TEXT_PRESET_CATEGORIES).toHaveLength(20);
    const categories = new Set(TEXT_PRESETS.map(p => p.category));
    expect(categories.size).toBe(20);
    expect(TEXT_PRESETS).toHaveLength(203);
  });

  it('defines unique ids, unique names per category, and parameter definitions for every preset', () => {
    const ids = new Set<string>();
    const perCatNames = new Set<string>();
    for (const preset of TEXT_PRESETS) {
      expect(ids.has(preset.id)).toBe(false);
      ids.add(preset.id);
      const catKey = `${preset.category}::${preset.name.toLowerCase()}`;
      expect(perCatNames.has(catKey)).toBe(false);
      perCatNames.add(catKey);
      expect(preset.params.length).toBeGreaterThan(0);
      const paramKeys = new Set<string>();
      for (const param of preset.params) {
        expect(paramKeys.has(param.key)).toBe(false);
        paramKeys.add(param.key);
      }
      expect(byTextPresetId(preset.id)).toBe(preset);
    }
  });

  it('indexes metadata and high-level categories for every text preset', () => {
    const groupedCats = new Set(TEXT_PRESET_GROUPS.flatMap(g => g.categories));
    expect(groupedCats.size).toBe(TEXT_PRESET_CATEGORIES.length);

    const indexed = indexAllTextPresets();
    expect(indexed).toHaveLength(TEXT_PRESETS.length);
    for (const p of TEXT_PRESETS) {
      const meta = getTextPresetMeta(p);
      expect(meta.tags.length).toBeGreaterThan(0);
      expect(meta.mood).toBeTruthy();
      expect(meta.searchText.length).toBeGreaterThan(0);
    }

    const audioMatches = TEXT_PRESETS.filter(p => matchesTextPresetQuery(p, 'beat rhythmic'));
    expect(audioMatches.length).toBeGreaterThan(0);
  });
});
