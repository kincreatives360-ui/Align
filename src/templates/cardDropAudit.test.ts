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

// Authoritative set of parameters read by placeStack / outer / cardTiltFor / dispFor / PARAM_FIELD
// in quintComponent.js.
const WIRED_CARD_DROP_KEYS = new Set([
  'count',
  'gap',
  'falloff',
  'cardSize',
  'corner',
  'drop',
  'dropTurn',
  'dropTumble',
  'hold',
  'transition',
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
  'continuous',
]);

describe('Card Drop (surface-card-drop) group exhaustive audit', () => {
  it('verifies all 10 Card Drop templates: preset JSONs, PARAM_FIELD layout/timing sync, and parameter wiring', async () => {
    const fs = (await import(/* @vite-ignore */ 'node:' + 'fs')) as NodeFs;
    const path = (await import(/* @vite-ignore */ 'node:' + 'path')) as NodePath;
    const cwd = (globalThis as { process?: { cwd(): string } }).process?.cwd() ?? '.';

    const templates = TEMPLATES.filter(t => t.cat === 'surface-card-drop');
    expect(templates.length).toBe(10);

    const errors: string[] = [];
    let totalControls = 0;

    for (const tpl of templates) {
      const file = tpl.surface?.file;
      if (!file) {
        errors.push(`${tpl.id}: missing surface.file`);
        continue;
      }

      const jsonPath = path.resolve(cwd, 'public', 'templates', 'card-drop', file);
      if (!fs.existsSync(jsonPath)) {
        errors.push(`${tpl.id}: preset JSON missing at ${jsonPath}`);
        continue;
      }

      const raw = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
      const rawDef = (
        raw.type === 'quint-composition'
          ? (raw.defs?.['card-drop'] ?? Object.values(raw.defs ?? {})[0])
          : raw
      ) as ComponentDefinition | undefined;

      if (!rawDef || rawDef.layout?.type !== 'stack') {
        errors.push(`${tpl.id}: invalid stack definition in ${file}`);
        continue;
      }

      const baseState = applyTemplate(newProject(), tpl);

      // Verify PARAM_FIELD syncs count/gap/falloff/hold/transition
      const synced = applyAlignParamsToDef(rawDef, {
        ...baseState,
        params: { ...baseState.params, count: 14, gap: 1.2, falloff: 0.08, hold: 0.8, transition: 1.1 },
      });
      if (synced.layout.count !== 14) errors.push(`${tpl.id}: count did not sync to layout.count`);
      if (synced.layout.gap !== 1.2) errors.push(`${tpl.id}: gap did not sync to layout.gap`);
      if (synced.layout.falloff !== 0.08) errors.push(`${tpl.id}: falloff did not sync to layout.falloff`);
      if (synced.timing.hold !== 0.8) errors.push(`${tpl.id}: hold did not sync to timing.hold`);
      if (synced.timing.transition !== 1.1) errors.push(`${tpl.id}: transition did not sync to timing.transition`);

      for (const ctl of tpl.params) {
        if (ctl.type === 'header') continue;
        totalControls++;
        const key = ctl.path.replace(/^params\./, '');
        if (!WIRED_CARD_DROP_KEYS.has(key)) {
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
      `Audited ${templates.length} Card Drop templates (${totalControls} controls, 23 controls each)`,
    );
    if (errors.length) console.log('CARD DROP ERRORS:\n' + errors.join('\n'));
    expect(errors).toEqual([]);
  });
});
