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

// Authoritative set of parameters read by placeSlider / outer / cardTiltFor / dispFor (dz) / waveBend / PARAM_FIELD
// in quintComponent.js.
const WIRED_SLIDER_KEYS = new Set([
  'count',
  'cardSize',
  'corner',
  'stepSize',
  'sliderStagger',
  'sliderDepth',
  'sliderSpinX',
  'sliderSpinY',
  'sliderSpinZ',
  'sliderAlt',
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
  'dispSpeed',
  'dispOffset',
  'waveDepth',
  'waveFreq',
  'waveSpeed',
  'waveRadial',
  'waveVert',
  'continuous',
]);

describe('Slider (surface-slider) group exhaustive audit', () => {
  it('verifies all 14 Slider templates: preset JSONs, PARAM_FIELD count sync, and parameter wiring', async () => {
    const fs = (await import(/* @vite-ignore */ 'node:' + 'fs')) as NodeFs;
    const path = (await import(/* @vite-ignore */ 'node:' + 'path')) as NodePath;
    const cwd = (globalThis as { process?: { cwd(): string } }).process?.cwd() ?? '.';

    const templates = TEMPLATES.filter(t => t.cat === 'surface-slider');
    expect(templates.length).toBe(14);

    const errors: string[] = [];
    let totalControls = 0;

    for (const tpl of templates) {
      const file = tpl.surface?.file;
      if (!file) {
        errors.push(`${tpl.id}: missing surface.file`);
        continue;
      }

      const jsonPath = path.resolve(cwd, 'public', 'templates', 'slider', file);
      if (!fs.existsSync(jsonPath)) {
        errors.push(`${tpl.id}: preset JSON missing at ${jsonPath}`);
        continue;
      }

      const raw = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
      const rawDef = (
        raw.type === 'quint-composition'
          ? (raw.defs?.slider ?? Object.values(raw.defs ?? {})[0])
          : raw
      ) as ComponentDefinition | undefined;

      if (!rawDef || rawDef.layout?.type !== 'slider') {
        errors.push(`${tpl.id}: invalid slider definition in ${file}`);
        continue;
      }

      const baseState = applyTemplate(newProject(), tpl);

      // Verify PARAM_FIELD syncs count -> layout.count
      const synced = applyAlignParamsToDef(rawDef, {
        ...baseState,
        params: { ...baseState.params, count: 12 },
      });
      if (synced.layout.count !== 12) errors.push(`${tpl.id}: count did not sync to layout.count`);

      for (const ctl of tpl.params) {
        if (ctl.type === 'header') continue;
        totalControls++;
        const key = ctl.path.replace(/^params\./, '');
        if (!WIRED_SLIDER_KEYS.has(key)) {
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
      `Audited ${templates.length} Slider templates (${totalControls} controls, 28 controls each)`,
    );
    if (errors.length) console.log('SLIDER ERRORS:\n' + errors.join('\n'));
    expect(errors).toEqual([]);
  });
});
