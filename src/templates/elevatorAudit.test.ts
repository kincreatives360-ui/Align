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

// Authoritative set of parameters read by placeHelix / outer / cardTiltFor / PARAM_FIELD in quintComponent.js.
const WIRED_ELEVATOR_KEYS = new Set([
  'count',
  'cardSize',
  'corner',
  'helixStep',
  'helixStagger',
  'drift',
  'cardTiltX',
  'cardTiltY',
  'cardTiltZ',
  'cardStagger',
  'cardStaggerStep',
  'posX',
  'posY',
  'viewScale',
]);

describe('Elevator (surface-elevator) group exhaustive audit', () => {
  it('verifies all 7 Elevator templates: preset JSONs, PARAM_FIELD count sync, and parameter wiring', async () => {
    const fs = (await import(/* @vite-ignore */ 'node:' + 'fs')) as NodeFs;
    const path = (await import(/* @vite-ignore */ 'node:' + 'path')) as NodePath;
    const cwd = (globalThis as { process?: { cwd(): string } }).process?.cwd() ?? '.';

    const templates = TEMPLATES.filter(t => t.cat === 'surface-elevator');
    expect(templates.length).toBe(7);

    const errors: string[] = [];
    let totalControls = 0;

    for (const tpl of templates) {
      const file = tpl.surface?.file;
      if (!file) {
        errors.push(`${tpl.id}: missing surface.file`);
        continue;
      }

      const jsonPath = path.resolve(cwd, 'public', 'templates', 'elevator', file);
      if (!fs.existsSync(jsonPath)) {
        errors.push(`${tpl.id}: preset JSON missing at ${jsonPath}`);
        continue;
      }

      const raw = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
      const rawDef = (
        raw.type === 'quint-composition'
          ? (raw.defs?.elevator ?? Object.values(raw.defs ?? {})[0])
          : raw
      ) as ComponentDefinition | undefined;

      if (!rawDef || rawDef.layout?.type !== 'helix') {
        errors.push(`${tpl.id}: invalid helix definition in ${file}`);
        continue;
      }

      const baseState = applyTemplate(newProject(), tpl);

      // Verify PARAM_FIELD syncs count -> layout.count
      const synced = applyAlignParamsToDef(rawDef, {
        ...baseState,
        params: { ...baseState.params, count: 28 },
      });
      if (synced.layout.count !== 28) errors.push(`${tpl.id}: count did not sync to layout.count`);

      for (const ctl of tpl.params) {
        if (ctl.type === 'header') continue;
        totalControls++;
        const key = ctl.path.replace(/^params\./, '');
        if (!WIRED_ELEVATOR_KEYS.has(key)) {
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
      `Audited ${templates.length} Elevator templates (${totalControls} controls, 14 controls each)`,
    );
    if (errors.length) console.log('ELEVATOR ERRORS:\n' + errors.join('\n'));
    expect(errors).toEqual([]);
  });
});
