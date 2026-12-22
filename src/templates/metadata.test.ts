import { describe, it, expect } from 'vitest';
import { TEMPLATES } from './registry';
import { getTemplateMeta, indexAllTemplates, matchesTemplateQuery } from './metadata';

describe('template metadata & search index', () => {
  it('indexes every registered template with tags, motion, mood, layout, and searchText', () => {
    const index = indexAllTemplates();
    expect(index.size).toBe(TEMPLATES.length);

    for (const t of TEMPLATES) {
      const meta = getTemplateMeta(t);
      expect(meta.id).toBe(t.id);
      expect(meta.tags.length).toBeGreaterThan(0);
      expect(meta.motion.length).toBeGreaterThan(0);
      expect(meta.mood.length).toBeGreaterThan(0);
      expect(meta.layout.length).toBeGreaterThan(0);
      expect(meta.searchText).toContain(t.name.toLowerCase());
    }
  });

  it('supports multi-token metadata search across tags, categories, and descriptions', () => {
    const bento = TEMPLATES.find(t => t.id === 'bento-box')!;
    const gravity = TEMPLATES.find(t => t.id === 'gravity-pile')!;
    const tunnel = TEMPLATES.find(t => t.id === 'corridor-tunnel')!;

    expect(matchesTemplateQuery(bento, 'apple grid')).toBe(true);
    expect(matchesTemplateQuery(gravity, 'physics bounce')).toBe(true);
    expect(matchesTemplateQuery(tunnel, '3d flythrough')).toBe(true);
    expect(matchesTemplateQuery(bento, 'nonexistent-xyz-token')).toBe(false);
  });
});
