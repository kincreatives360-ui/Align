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

// Authoritative set of parameters read by placeFeed / outer / cardTiltFor / dispFor / waveBend
// in quintComponent.js.
const WIRED_FEED_KEYS = new Set([
  'feedCols',
  'corner',
  'feedVar',
  'feedOffset',
  'feedSpeed',
  'feedParallax',
  'feedStep',
  'feedStagger',
  'feedDrift',
  'feedOrbit',
  'cardTiltX',
  'cardTiltY',
  'cardTiltZ',
  'cardStagger',
  'cardStaggerStep',
  'posX',
  'posY',
  'viewScale',
  'dispZ',
  'dispY',
  'dispSpeed',
  'dispOffset',
  'waveDepth',
  'waveFreq',
  'waveSpeed',
  'waveRadial',
  'waveVert',
]);

describe('Feed (surface-feed) group exhaustive audit', () => {
  it('verifies all 21 Feed templates: preset JSONs and parameter wiring', async () => {
    const fs = (await import(/* @vite-ignore */ 'node:' + 'fs')) as NodeFs;
    const path = (await import(/* @vite-ignore */ 'node:' + 'path')) as NodePath;
    const cwd = (globalThis as { process?: { cwd(): string } }).process?.cwd() ?? '.';

    const templates = TEMPLATES.filter(t => t.cat === 'surface-feed');
    expect(templates.length).toBe(21);

    const errors: string[] = [];
    let totalControls = 0;

    for (const tpl of templates) {
      const file = tpl.surface?.file;
      if (!file) {
        errors.push(`${tpl.id}: missing surface.file`);
        continue;
      }

      const jsonPath = path.resolve(cwd, 'public', 'templates', 'feed', file);
      if (!fs.existsSync(jsonPath)) {
        errors.push(`${tpl.id}: preset JSON missing at ${jsonPath}`);
        continue;
      }

      const raw = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
      const rawDef = (
        raw.type === 'quint-composition'
          ? (raw.defs?.feed ?? Object.values(raw.defs ?? {})[0])
          : raw
      ) as ComponentDefinition | undefined;

      if (!rawDef || rawDef.layout?.type !== 'feed') {
        errors.push(`${tpl.id}: invalid feed definition in ${file}`);
        continue;
      }

      const baseState = applyTemplate(newProject(), tpl);

      for (const ctl of tpl.params) {
        if (ctl.type === 'header') continue;
        totalControls++;
        const key = ctl.path.replace(/^params\./, '');
        if (!WIRED_FEED_KEYS.has(key)) {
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
      `Audited ${templates.length} Feed templates (${totalControls} controls, 27 controls each)`,
    );
    if (errors.length) console.log('FEED ERRORS:\n' + errors.join('\n'));
    expect(errors).toEqual([]);
  });
});
