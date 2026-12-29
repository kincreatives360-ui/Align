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

// Authoritative set of parameters read by placeSpool / spoolSpec / spoolIndex / outer / cardTiltFor(0) / dispFor(0)
// in quintComponent.js.
const WIRED_SPOOL_KEYS = new Set([
  'cardSize',
  'corner',
  'spoolIntro',
  'spoolMain',
  'spoolRun',
  'spoolOnce',
  'spoolEnd',
  'spoolHoldS',
  'spoolZoom',
  'spoolZoomAmt',
  'cardTiltX',
  'cardTiltY',
  'cardTiltZ',
  'posX',
  'posY',
  'viewScale',
  'dispZ',
  'dispY',
  'dispSpeed',
]);

describe('Spool (surface-spool) group exhaustive audit', () => {
  it('verifies all 4 Spool templates: preset JSONs, parameter wiring, and dynamic media frames', async () => {
    const fs = (await import(/* @vite-ignore */ 'node:' + 'fs')) as NodeFs;
    const path = (await import(/* @vite-ignore */ 'node:' + 'path')) as NodePath;
    const cwd = (globalThis as { process?: { cwd(): string } }).process?.cwd() ?? '.';

    const templates = TEMPLATES.filter(t => t.cat === 'surface-spool');
    expect(templates.length).toBe(4);

    const errors: string[] = [];
    let totalControls = 0;

    for (const tpl of templates) {
      const file = tpl.surface?.file;
      if (!file) {
        errors.push(`${tpl.id}: missing surface.file`);
        continue;
      }

      const jsonPath = path.resolve(cwd, 'public', 'templates', 'spool', file);
      if (!fs.existsSync(jsonPath)) {
        errors.push(`${tpl.id}: preset JSON missing at ${jsonPath}`);
        continue;
      }

      const raw = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
      const rawDef = (
        raw.type === 'quint-composition'
          ? (raw.defs?.spool ?? Object.values(raw.defs ?? {})[0])
          : raw
      ) as ComponentDefinition | undefined;

      if (!rawDef || rawDef.layout?.type !== 'spool') {
        errors.push(`${tpl.id}: invalid spool definition in ${file}`);
        continue;
      }

      const baseState = applyTemplate(newProject(), tpl);
      const applied = applyAlignParamsToDef(rawDef, baseState);
      if (Number(applied.layout.frames) < 2) {
        errors.push(`${tpl.id}: layout.frames=${applied.layout.frames} (< 2)`);
      }

      // Verify spoolRamp curve preserved from preset JSON
      const ramp = applied.params.spoolRamp?.value;
      if (!Array.isArray(ramp) || ramp.length !== 4 || !ramp.every(n => Number.isFinite(Number(n)))) {
        errors.push(`${tpl.id}: invalid spoolRamp curve`);
      }

      // Verify user media count expands layout.frames beyond default 4
      const with10Images = applyAlignParamsToDef(rawDef, {
        ...baseState,
        media: {
          ...baseState.media,
          images: Array.from({ length: 10 }, (_, idx) => ({
            id: `img-${idx}`,
            kind: 'image' as const,
            name: `img-${idx}.jpg`,
            width: 1600,
            height: 900,
          })),
        },
      });
      if (Number(with10Images.layout.frames) !== 10) {
        errors.push(`${tpl.id}: layout.frames did not expand to user media count (got ${with10Images.layout.frames})`);
      }

      for (const ctl of tpl.params) {
        if (ctl.type === 'header') continue;
        totalControls++;
        const key = ctl.path.replace(/^params\./, '');
        if (!WIRED_SPOOL_KEYS.has(key)) {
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
      `Audited ${templates.length} Spool templates (${totalControls} controls): ${templates
        .map(t => `${t.id}(${t.params.filter(p => p.type !== 'header').length})`)
        .join(', ')}`,
    );
    if (errors.length) console.log('SPOOL ERRORS:\n' + errors.join('\n'));
    expect(errors).toEqual([]);
  });
});
