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
const WIRED_CAROUSEL3D_KEYS = new Set([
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

describe('Carousel 3D (surface-carousel-3d) group exhaustive audit', () => {
  it('verifies all 24 Carousel 3D templates: preset JSONs, PARAM_FIELD layout/timing sync, and parameter wiring', async () => {
    const fs = (await import(/* @vite-ignore */ 'node:' + 'fs')) as NodeFs;
    const path = (await import(/* @vite-ignore */ 'node:' + 'path')) as NodePath;
    const cwd = (globalThis as { process?: { cwd(): string } }).process?.cwd() ?? '.';

    const templates = TEMPLATES.filter(t => t.cat === 'surface-carousel-3d');
    expect(templates.length).toBe(24);

    const errors: string[] = [];
    let totalControls = 0;

    for (const tpl of templates) {
      const file = tpl.surface?.file;
      if (!file) {
        errors.push(`${tpl.id}: missing surface.file`);
        continue;
      }

      const jsonPath = path.resolve(cwd, 'public', 'templates', 'carousel-3d', file);
      if (!fs.existsSync(jsonPath)) {
        errors.push(`${tpl.id}: preset JSON missing at ${jsonPath}`);
        continue;
      }

      const raw = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
      const rawDef = (
        raw.type === 'quint-composition'
          ? (raw.defs?.['carousel-3d'] ?? Object.values(raw.defs ?? {})[0])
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
        params: { ...baseState.params, perRow: 18, radius: 6.25, speed: 1.4 },
      });
      if (synced.layout.perRow !== 18) errors.push(`${tpl.id}: perRow did not sync to layout.perRow`);
      if (synced.layout.radius !== 6.25) errors.push(`${tpl.id}: radius did not sync to layout.radius`);
      if (synced.timing.speed !== 1.4) errors.push(`${tpl.id}: speed did not sync to timing.speed`);

      for (const ctl of tpl.params) {
        if (ctl.type === 'header') continue;
        totalControls++;
        const key = ctl.path.replace(/^params\./, '');
        if (!WIRED_CAROUSEL3D_KEYS.has(key)) {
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
      `Audited ${templates.length} Carousel 3D templates (${totalControls} controls, 24 controls each)`,
    );
    if (errors.length) console.log('CAROUSEL 3D ERRORS:\n' + errors.join('\n'));
    expect(errors).toEqual([]);
  });
});
