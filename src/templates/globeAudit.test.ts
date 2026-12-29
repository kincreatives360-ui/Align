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

// Authoritative set of parameters read by placeGlobe / gParams / outer / cardTiltFor / dispFor / waveZ
// in quintComponent.js.
const WIRED_GLOBE_KEYS = new Set([
  'globeShape',
  'globeWord',
  'globeArr',
  'globeCards',
  'globeDir',
  'globeMoment',
  'globeMorph',
  'corner',
  'globeSpeed',
  'globeStep',
  'globeStepSize',
  'globeStepTime',
  'globeStepHold',
  'globeStepDrift',
  'globeCount',
  'globeRows',
  'globeDepth',
  'globeSize',
  'globeHeroSize',
  'globeFade',
  'globeFace',
  'globeEvery',
  'globeHold',
  'poseTiltX',
  'poseTiltY',
  'poseTiltZ',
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

describe('Global (surface-globe) group exhaustive audit', () => {
  it('verifies all 6 Global templates: preset JSONs, parameter wiring, media frames, and tilt/scale mapping', async () => {
    const fs = (await import(/* @vite-ignore */ 'node:' + 'fs')) as NodeFs;
    const path = (await import(/* @vite-ignore */ 'node:' + 'path')) as NodePath;
    const cwd = (globalThis as { process?: { cwd(): string } }).process?.cwd() ?? '.';

    const templates = TEMPLATES.filter(t => t.cat === 'surface-globe');
    expect(templates.length).toBe(6);

    const errors: string[] = [];
    let totalControls = 0;

    for (const tpl of templates) {
      const file = tpl.surface?.file;
      if (!file) {
        errors.push(`${tpl.id}: missing surface.file`);
        continue;
      }

      const jsonPath = path.resolve(cwd, 'public', 'templates', 'globe', file);
      if (!fs.existsSync(jsonPath)) {
        errors.push(`${tpl.id}: preset JSON missing at ${jsonPath}`);
        continue;
      }

      const raw = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
      const rawDef = (
        raw.type === 'quint-composition'
          ? (raw.defs?.globe ?? Object.values(raw.defs ?? {})[0])
          : raw
      ) as ComponentDefinition | undefined;

      if (!rawDef || rawDef.layout?.type !== 'globe') {
        errors.push(`${tpl.id}: invalid globe definition in ${file}`);
        continue;
      }

      const baseState = applyTemplate(newProject(), tpl);
      const applied = applyAlignParamsToDef(rawDef, baseState);

      if (Number(applied.layout.frames) < 2) {
        errors.push(`${tpl.id}: layout.frames=${applied.layout.frames} (< 2)`);
      }

      // Verify media bank scaling of layout.frames
      const with15Images = applyAlignParamsToDef(rawDef, {
        ...baseState,
        media: {
          ...baseState.media,
          images: Array.from({ length: 15 }, (_, idx) => ({
            id: `img-${idx}`,
            kind: 'image' as const,
            name: `img-${idx}.jpg`,
            width: 800,
            height: 1000,
          })),
        },
      });
      if (Number(with15Images.layout.frames) !== 15) {
        errors.push(`${tpl.id}: layout.frames did not expand to user media count (got ${with15Images.layout.frames})`);
      }

      // Verify every exposed control is genuinely wired and maps onto applied def
      for (const ctl of tpl.params) {
        if (ctl.type === 'header') continue;
        totalControls++;
        const key = ctl.path.replace(/^params\./, '');
        if (!WIRED_GLOBE_KEYS.has(key)) {
          errors.push(`${tpl.id}.${key} (${ctl.label}): dead/unwired control`);
        }

        const testVal =
          ctl.type === 'range'
            ? ctl.max
            : ctl.type === 'select' || ctl.type === 'segment'
              ? typeof ctl.options[0] === 'string'
                ? ctl.options[0]
                : ctl.options[0]?.value
              : ctl.type === 'text'
                ? 'ALIGN'
                : true;

        const patched = applyAlignParamsToDef(rawDef, {
          ...baseState,
          params: { ...baseState.params, [key]: testVal },
        });
        if (key === 'poseTiltX') {
          if (patched.pose.tilt.x !== Number(testVal)) errors.push(`${tpl.id}.poseTiltX not mapped to pose.tilt.x`);
        } else if (key === 'poseTiltY') {
          if (patched.pose.tilt.y !== Number(testVal)) errors.push(`${tpl.id}.poseTiltY not mapped to pose.tilt.y`);
        } else if (key === 'poseTiltZ') {
          if (patched.pose.tilt.z !== Number(testVal)) errors.push(`${tpl.id}.poseTiltZ not mapped to pose.tilt.z`);
        } else if (patched.params[key]?.value !== testVal) {
          errors.push(`${tpl.id}.${key} not mapped onto def.params.${key}`);
        }
      }
    }

    console.log(
      `Audited ${templates.length} Global templates (${totalControls} controls): ${templates
        .map(t => `${t.id}(${t.params.filter(p => p.type !== 'header').length})`)
        .join(', ')}`,
    );
    if (errors.length) console.log('GLOBE ERRORS:\n' + errors.join('\n'));
    expect(errors).toEqual([]);
  });
});
