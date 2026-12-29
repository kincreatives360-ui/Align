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

// Authoritative set of parameters read by placeSlots / outer / cardTiltFor / dispFor / waveBend / PARAM_FIELD
// in quintComponent.js.
const WIRED_COVER_SHUFFLE_KEYS = new Set([
  'depth',
  'cardSize',
  'corner',
  'hold',
  'transition',
  'stepSize',
  'drift',
  'slotStagger',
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
  'continuous',
]);

describe('Card shuffle (surface-cover-shuffle) group exhaustive audit', () => {
  it('verifies all 7 Card shuffle templates: preset JSONs, PARAM_FIELD hold/transition sync, and parameter wiring', async () => {
    const fs = (await import(/* @vite-ignore */ 'node:' + 'fs')) as NodeFs;
    const path = (await import(/* @vite-ignore */ 'node:' + 'path')) as NodePath;
    const cwd = (globalThis as { process?: { cwd(): string } }).process?.cwd() ?? '.';

    const templates = TEMPLATES.filter(t => t.cat === 'surface-cover-shuffle');
    expect(templates.length).toBe(7);

    const errors: string[] = [];
    let totalControls = 0;

    for (const tpl of templates) {
      const file = tpl.surface?.file;
      if (!file) {
        errors.push(`${tpl.id}: missing surface.file`);
        continue;
      }

      const jsonPath = path.resolve(cwd, 'public', 'templates', 'cover-shuffle', file);
      if (!fs.existsSync(jsonPath)) {
        errors.push(`${tpl.id}: preset JSON missing at ${jsonPath}`);
        continue;
      }

      const raw = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
      const rawDef = (
        raw.type === 'quint-composition'
          ? (raw.defs?.['cover-shuffle'] ?? Object.values(raw.defs ?? {})[0])
          : raw
      ) as ComponentDefinition | undefined;

      if (!rawDef || rawDef.layout?.type !== 'slots') {
        errors.push(`${tpl.id}: invalid slots definition in ${file}`);
        continue;
      }

      const baseState = applyTemplate(newProject(), tpl);

      // Verify PARAM_FIELD syncs hold -> timing.hold, transition -> timing.transition
      const synced = applyAlignParamsToDef(rawDef, {
        ...baseState,
        params: { ...baseState.params, hold: 1.2, transition: 0.85 },
      });
      if (synced.timing.hold !== 1.2) errors.push(`${tpl.id}: hold did not sync to timing.hold`);
      if (synced.timing.transition !== 0.85) errors.push(`${tpl.id}: transition did not sync to timing.transition`);

      for (const ctl of tpl.params) {
        if (ctl.type === 'header') continue;
        totalControls++;
        const key = ctl.path.replace(/^params\./, '');
        if (!WIRED_COVER_SHUFFLE_KEYS.has(key)) {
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
      `Audited ${templates.length} Card shuffle templates (${totalControls} controls, 26 controls each)`,
    );
    if (errors.length) console.log('COVER SHUFFLE ERRORS:\n' + errors.join('\n'));
    expect(errors).toEqual([]);
  });
});
