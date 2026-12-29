import { describe, expect, it } from 'vitest';
import { TEMPLATES } from './registry';
import { applyTemplate } from './select';
import { newProject } from '../state/defaults';
import { applyAlignParamsToDef, resolveSurfaceDefinition } from './surface/surfaceBridge';

// Authoritative set of parameters read by placeCubic / placeRubic / cubic behaviour / outer / retexture
// in quintComponent.js.
const WIRED_CUBIC_KEYS = new Set([
  'cardSize',
  'corner',
  'cubeGap',
  'rowOffset',
  'rowSpeed',
  'scrollSpeed',
  'microDrift',
  'drift',
  'posX',
  'posY',
  'viewScale',
]);

describe('Cubic (surface-cubic) group exhaustive audit', () => {
  it('verifies all 6 Cubic templates: variant resolution, layout mode/perFace/rubic preservation, and parameter wiring', () => {
    const templates = TEMPLATES.filter(t => t.cat === 'surface-cubic');
    expect(templates.length).toBe(6);

    const errors: string[] = [];
    let totalControls = 0;

    for (const tpl of templates) {
      const rawDef = resolveSurfaceDefinition(tpl.id, 'cubic', tpl.name, tpl.surface?.file);
      if (!rawDef || rawDef.layout?.type !== 'cubic') {
        errors.push(`${tpl.id}: failed to resolve cubic definition`);
        continue;
      }

      const baseState = applyTemplate(newProject(), tpl);
      const applied = applyAlignParamsToDef(rawDef, baseState);

      if (tpl.id === 'surface-cubic-tumble' && applied.layout.mode !== 'tumble') {
        errors.push(`${tpl.id}: expected layout.mode=tumble (got ${applied.layout.mode})`);
      }
      if (tpl.id === 'surface-cubic-conveyor' && applied.params.scrollSpeed?.value !== 0.35) {
        errors.push(`${tpl.id}: expected scrollSpeed=0.35 (got ${applied.params.scrollSpeed?.value})`);
      }
      if (
        tpl.id === 'surface-cubic-four-up' &&
        (applied.layout.perFace !== 4 || applied.params.cubeGap?.value !== 0.08)
      ) {
        errors.push(`${tpl.id}: expected perFace=4, cubeGap=0.08`);
      }
      if (
        tpl.id === 'surface-cubic-rubic' &&
        (applied.layout.perFace !== 9 || applied.layout.rubic !== 1 || applied.layout.mode !== 'idle')
      ) {
        errors.push(`${tpl.id}: expected perFace=9, rubic=1, mode=idle`);
      }
      if (
        tpl.id === 'surface-cubic-still' &&
        (applied.layout.mode !== 'idle' || applied.params.microDrift?.value !== 1)
      ) {
        errors.push(`${tpl.id}: expected mode=idle, microDrift=1`);
      }

      for (const ctl of tpl.params) {
        if (ctl.type === 'header') continue;
        totalControls++;
        const key = ctl.path.replace(/^params\./, '');
        if (!WIRED_CUBIC_KEYS.has(key)) {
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
      `Audited ${templates.length} Cubic templates (${totalControls} controls): ${templates
        .map(t => `${t.id}(${t.params.filter(p => p.type !== 'header').length})`)
        .join(', ')}`,
    );
    if (errors.length) console.log('CUBIC ERRORS:\n' + errors.join('\n'));
    expect(errors).toEqual([]);
  });
});
