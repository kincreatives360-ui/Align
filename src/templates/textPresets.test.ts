import { describe, it, expect } from 'vitest';
import { TEXT_PRESETS, TEXT_PRESET_CATEGORIES, byTextPresetId } from './textPresets';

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
});
