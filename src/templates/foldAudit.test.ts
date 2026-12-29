import { describe, expect, it } from 'vitest';
import { TEMPLATES } from './registry';
import { applyTemplate } from './select';
import { newProject } from '../state/defaults';
import { applyAlignParamsToDef } from './surface/surfaceBridge';
import type { ComponentDefinition } from './surface/quintComponent';

type NodeFs = {
  existsSync(p: string): boolean;
  readFileSync(p: string, enc: 'utf8'): string;
};
type NodePath = {
  resolve(...segs: string[]): string;
};

// Authoritative set of parameters read by placeFold / outer / retexture in quintComponent.js.
const WIRED_FOLD_KEYS = new Set([
  'cardSize',
  'corner',
  'foldOverlap',
  'foldShade',
  'drift',
  'posX',
  'posY',
  'viewScale',
  'continuous',
]);

describe('Fold (surface-fold) group exhaustive audit', () => {
  it('verifies all 10 Fold templates: preset JSONs, 2/3-sided geometry, parameter wiring, and dynamic media frames', async () => {
    const fs = (await import(/* @vite-ignore */ 'node:' + 'fs')) as NodeFs;
    const path = (await import(/* @vite-ignore */ 'node:' + 'path')) as NodePath;
    const cwd = (globalThis as { process?: { cwd(): string } }).process?.cwd() ?? '.';

    const templates = TEMPLATES.filter(t => t.cat === 'surface-fold');
    expect(templates.length).toBe(10);

    const errors: string[] = [];
    let totalControls = 0;

    for (const tpl of templates) {
      const file = tpl.surface?.file;
      if (!file) {
        errors.push(`${tpl.id}: missing surface.file`);
        continue;
      }

      const jsonPath = path.resolve(cwd, 'public', 'templates', 'fold', file);
      if (!fs.existsSync(jsonPath)) {
        errors.push(`${tpl.id}: preset JSON missing at ${jsonPath}`);
        continue;
      }

      const raw = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
      const rawDef = (
        raw.type === 'quint-composition'
          ? (raw.defs?.fold ?? Object.values(raw.defs ?? {})[0])
          : raw
      ) as ComponentDefinition | undefined;

      if (!rawDef || rawDef.layout?.type !== 'fold') {
        errors.push(`${tpl.id}: invalid fold definition in ${file}`);
        continue;
      }

      const sides = Number(rawDef.layout.sides);
      if (sides !== 2 && sides !== 3) {
        errors.push(`${tpl.id}: unexpected layout.sides=${sides}`);
      }

      const baseState = applyTemplate(newProject(), tpl);
      const applied = applyAlignParamsToDef(rawDef, baseState);
      if (Number(applied.layout.frames) < 2) {
        errors.push(`${tpl.id}: layout.frames=${applied.layout.frames} (< 2)`);
      }

      // Verify user media count expands layout.frames beyond default 3
      const with9Images = applyAlignParamsToDef(rawDef, {
        ...baseState,
        media: {
          ...baseState.media,
          images: Array.from({ length: 9 }, (_, idx) => ({
            id: `img-${idx}`,
            kind: 'image' as const,
            name: `img-${idx}.jpg`,
            width: 800,
            height: 1000,
          })),
        },
      });
      if (Number(with9Images.layout.frames) !== 9) {
        errors.push(`${tpl.id}: layout.frames did not sync to user media count (got ${with9Images.layout.frames})`);
      }

      for (const ctl of tpl.params) {
        if (ctl.type === 'header') continue;
        totalControls++;
        const key = ctl.path.replace(/^params\./, '');
        if (!WIRED_FOLD_KEYS.has(key)) {
          errors.push(`${tpl.id}.${key} (${ctl.label}): dead/unwired control`);
        }

        const testVal = ctl.type === 'range' ? ctl.max : true;
        const patched = applyAlignParamsToDef(rawDef, {
          ...baseState,
          params: { ...baseState.params, [key]: testVal },
        });
        if (patched.params[key]?.value !== testVal) {
          errors.push(`${tpl.id}.${key} not mapped onto def.params.${key}`);
        }
      }
    }

    console.log(
      `Audited ${templates.length} Fold templates (${totalControls} controls): ${templates
        .map(t => `${t.id}(${t.params.filter(p => p.type !== 'header').length})`)
        .join(', ')}`,
    );
    if (errors.length) console.log('FOLD ERRORS:\n' + errors.join('\n'));
    expect(errors).toEqual([]);
  });
});
