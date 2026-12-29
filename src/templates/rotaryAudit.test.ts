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

// Authoritative set of parameters read by placeRotary / rotaryRate / outer / cardTiltFor / retexture
// in quintComponent.js.
const WIRED_ROTARY_KEYS = new Set([
  'cardSize',
  'corner',
  'rotarySpeed',
  'rotaryStep',
  'rotaryBack',
  'rotaryArc',
  'rotaryFade',
  'rotaryGap',
  'rotaryX',
  'rotaryY',
  'rotaryRoam',
  'cardTiltX',
  'cardTiltY',
  'cardTiltZ',
  'cardStagger',
  'cardStaggerStep',
  'posX',
  'posY',
  'viewScale',
]);

describe('Rotary (surface-rotary) group exhaustive audit', () => {
  it('verifies all 10 Rotary templates: preset JSONs, parameter wiring, and dynamic media frames', async () => {
    const fs = (await import(/* @vite-ignore */ 'node:' + 'fs')) as NodeFs;
    const path = (await import(/* @vite-ignore */ 'node:' + 'path')) as NodePath;
    const cwd = (globalThis as { process?: { cwd(): string } }).process?.cwd() ?? '.';

    const templates = TEMPLATES.filter(t => t.cat === 'surface-rotary');
    expect(templates.length).toBe(10);

    const errors: string[] = [];
    let totalControls = 0;

    for (const tpl of templates) {
      const file = tpl.surface?.file;
      if (!file) {
        errors.push(`${tpl.id}: missing surface.file`);
        continue;
      }

      const jsonPath = path.resolve(cwd, 'public', 'templates', 'rotary', file);
      if (!fs.existsSync(jsonPath)) {
        errors.push(`${tpl.id}: preset JSON missing at ${jsonPath}`);
        continue;
      }

      const raw = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
      const rawDef = (
        raw.type === 'quint-composition'
          ? (raw.defs?.rotary ?? Object.values(raw.defs ?? {})[0])
          : raw
      ) as ComponentDefinition | undefined;

      if (!rawDef || rawDef.layout?.type !== 'rotary') {
        errors.push(`${tpl.id}: invalid rotary definition in ${file}`);
        continue;
      }

      const baseState = applyTemplate(newProject(), tpl);
      const applied = applyAlignParamsToDef(rawDef, baseState);
      if (Number(applied.layout.frames) < 2) {
        errors.push(`${tpl.id}: layout.frames=${applied.layout.frames} (< 2)`);
      }

      // Verify user media count syncs layout.frames
      const with12Images = applyAlignParamsToDef(rawDef, {
        ...baseState,
        media: {
          ...baseState.media,
          images: Array.from({ length: 12 }, (_, idx) => ({
            id: `img-${idx}`,
            kind: 'image' as const,
            name: `img-${idx}.jpg`,
            width: 1200,
            height: 900,
          })),
        },
      });
      if (Number(with12Images.layout.frames) !== 12) {
        errors.push(`${tpl.id}: layout.frames did not expand to user media count (got ${with12Images.layout.frames})`);
      }

      for (const ctl of tpl.params) {
        if (ctl.type === 'header') continue;
        totalControls++;
        const key = ctl.path.replace(/^params\./, '');
        if (!WIRED_ROTARY_KEYS.has(key)) {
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
      `Audited ${templates.length} Rotary templates (${totalControls} controls): ${templates
        .map(t => `${t.id}(${t.params.filter(p => p.type !== 'header').length})`)
        .join(', ')}`,
    );
    if (errors.length) console.log('ROTARY ERRORS:\n' + errors.join('\n'));
    expect(errors).toEqual([]);
  });
});
