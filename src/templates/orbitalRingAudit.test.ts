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

// Authoritative set of parameters read by placeRing / outer / cardTiltFor / dispFor / PARAM_FIELD
// in quintComponent.js.
const WIRED_ORBITAL_RING_KEYS = new Set([
  'perRow',
  'radius',
  'cardSize',
  'corner',
  'speed',
  'stepSize',
  'cardBend',
  'bendStatic',
  'drift',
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
  'scaleRamp',
  'rampFocus',
  'rampCycle',
]);

describe('Ring (surface-orbital-ring) group exhaustive audit', () => {
  it('verifies all 15 Ring templates: preset JSONs, PARAM_FIELD layout/timing sync, and parameter wiring', async () => {
    const fs = (await import(/* @vite-ignore */ 'node:' + 'fs')) as NodeFs;
    const path = (await import(/* @vite-ignore */ 'node:' + 'path')) as NodePath;
    const cwd = (globalThis as { process?: { cwd(): string } }).process?.cwd() ?? '.';

    const templates = TEMPLATES.filter(t => t.cat === 'surface-orbital-ring');
    expect(templates.length).toBe(15);

    const errors: string[] = [];
    let totalControls = 0;

    for (const tpl of templates) {
      const file = tpl.surface?.file;
      if (!file) {
        errors.push(`${tpl.id}: missing surface.file`);
        continue;
      }

      const jsonPath = path.resolve(cwd, 'public', 'templates', 'orbital-ring', file);
      if (!fs.existsSync(jsonPath)) {
        errors.push(`${tpl.id}: preset JSON missing at ${jsonPath}`);
        continue;
      }

      const raw = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
      const rawDef = (
        raw.type === 'quint-composition'
          ? (raw.defs?.['orbital-ring'] ?? Object.values(raw.defs ?? {})[0])
          : raw
      ) as ComponentDefinition | undefined;

      if (!rawDef || rawDef.layout?.type !== 'ring') {
        errors.push(`${tpl.id}: invalid ring definition in ${file}`);
        continue;
      }

      const baseState = applyTemplate(newProject(), tpl);

      // Verify PARAM_FIELD syncs perRow -> layout.perRow, radius -> layout.radius, speed -> timing.speed
      const synced = applyAlignParamsToDef(rawDef, {
        ...baseState,
        params: { ...baseState.params, perRow: 14, radius: 3.75, speed: 0.9 },
      });
      if (synced.layout.perRow !== 14) errors.push(`${tpl.id}: perRow did not sync to layout.perRow`);
      if (synced.layout.radius !== 3.75) errors.push(`${tpl.id}: radius did not sync to layout.radius`);
      if (synced.timing.speed !== 0.9) errors.push(`${tpl.id}: speed did not sync to timing.speed`);

      for (const ctl of tpl.params) {
        if (ctl.type === 'header') continue;
        totalControls++;
        const key = ctl.path.replace(/^params\./, '');
        if (!WIRED_ORBITAL_RING_KEYS.has(key)) {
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
      `Audited ${templates.length} Ring templates (${totalControls} controls, 24 controls each)`,
    );
    if (errors.length) console.log('ORBITAL RING ERRORS:\n' + errors.join('\n'));
    expect(errors).toEqual([]);
  });
});
