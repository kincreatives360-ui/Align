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

// Authoritative set of parameters read by placeRepeater / outer / cardTiltFor(0) / retexture
// in quintComponent.js.
const WIRED_REPEATER_KEYS = new Set([
  'cardSize',
  'corner',
  'cutHold',
  'repScale',
  'repScaleAmt',
  'repScaleStep',
  'repSpinX',
  'repSpinY',
  'repSpinZ',
  'repSpinStep',
  'repSpinAngle',
  'cardTiltX',
  'cardTiltY',
  'cardTiltZ',
  'posX',
  'posY',
  'viewScale',
]);

describe('Image repeater (surface-image-repeater) group exhaustive audit', () => {
  it('verifies all 9 Image repeater templates: preset JSONs, parameter wiring, and dynamic media frames', async () => {
    const fs = (await import(/* @vite-ignore */ 'node:' + 'fs')) as NodeFs;
    const path = (await import(/* @vite-ignore */ 'node:' + 'path')) as NodePath;
    const cwd = (globalThis as { process?: { cwd(): string } }).process?.cwd() ?? '.';

    const templates = TEMPLATES.filter(t => t.cat === 'surface-image-repeater');
    expect(templates.length).toBe(9);

    const errors: string[] = [];
    let totalControls = 0;

    for (const tpl of templates) {
      const file = tpl.surface?.file;
      if (!file) {
        errors.push(`${tpl.id}: missing surface.file`);
        continue;
      }

      const jsonPath = path.resolve(cwd, 'public', 'templates', 'image-repeater', file);
      if (!fs.existsSync(jsonPath)) {
        errors.push(`${tpl.id}: preset JSON missing at ${jsonPath}`);
        continue;
      }

      const raw = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
      const rawDef = (
        raw.type === 'quint-composition'
          ? (raw.defs?.['image-repeater'] ?? Object.values(raw.defs ?? {})[0])
          : raw
      ) as ComponentDefinition | undefined;

      if (!rawDef || rawDef.layout?.type !== 'repeater') {
        errors.push(`${tpl.id}: invalid repeater definition in ${file}`);
        continue;
      }

      const baseState = applyTemplate(newProject(), tpl);

      // Verify user media count syncs layout.frames
      const with11Images = applyAlignParamsToDef(rawDef, {
        ...baseState,
        media: {
          ...baseState.media,
          images: Array.from({ length: 11 }, (_, idx) => ({
            id: `img-${idx}`,
            kind: 'image' as const,
            name: `img-${idx}.jpg`,
            width: 1000,
            height: 1000,
          })),
        },
      });
      if (Number(with11Images.layout.frames) !== 11) {
        errors.push(`${tpl.id}: layout.frames did not sync to user media count (got ${with11Images.layout.frames})`);
      }

      for (const ctl of tpl.params) {
        if (ctl.type === 'header') continue;
        totalControls++;
        const key = ctl.path.replace(/^params\./, '');
        if (!WIRED_REPEATER_KEYS.has(key)) {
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
      `Audited ${templates.length} Image repeater templates (${totalControls} controls, 17 controls each)`,
    );
    if (errors.length) console.log('REPEATER ERRORS:\n' + errors.join('\n'));
    expect(errors).toEqual([]);
  });
});
