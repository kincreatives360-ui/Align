import { describe, expect, it } from 'vitest';
import { TEMPLATES } from './registry';
import { applyTemplate } from './select';
import { newProject } from '../state/defaults';
import { applyAlignParamsToDef, resolveSurfaceDefinition } from './surface/surfaceBridge';

// Authoritative set of parameters read by placeHero / outer / cardTiltFor(0) / retexture
// in quintComponent.js.
const WIRED_HERO_KEYS = new Set([
  'heroDir',
  'heroAxes',
  'cardSize',
  'corner',
  'heroRot',
  'heroAngle',
  'heroPivot',
  'heroPush',
  'heroPushDist',
  'heroScale',
  'heroScaleAmt',
  'heroFade',
  'heroOvershoot',
  'heroOnce',
  'heroShade',
  'cardBend',
  'heroBendMode',
  'heroBendX',
  'heroBendY',
  'cardTiltX',
  'cardTiltY',
  'cardTiltZ',
  'posX',
  'posY',
  'viewScale',
  'continuous',
]);

describe('Hero (surface-hero) group exhaustive audit', () => {
  it('verifies all 11 Hero templates: definition resolution, direction/axis preservation, parameter wiring, and media frames', () => {
    const templates = TEMPLATES.filter(t => t.cat === 'surface-hero');
    expect(templates.length).toBe(11);

    const errors: string[] = [];
    let totalControls = 0;

    for (const tpl of templates) {
      // Inline-preset templates must NOT store a non-string object in surface.file
      if (tpl.surface?.file !== undefined && typeof tpl.surface.file !== 'string') {
        errors.push(`${tpl.id}: surface.file is non-string (${typeof tpl.surface.file})`);
      }

      const rawDef = resolveSurfaceDefinition(tpl.id, 'hero', tpl.name, tpl.surface?.file);
      if (!rawDef || rawDef.layout?.type !== 'hero') {
        errors.push(`${tpl.id}: failed to resolve base hero definition`);
        continue;
      }

      const baseState = applyTemplate(newProject(), tpl);
      const applied = applyAlignParamsToDef(rawDef, baseState);

      // Verify distinct presets actually preserve their authored direction/axes
      if (tpl.id === 'surface-hero-flip-up') {
        if (applied.params.heroDir?.value !== 'up' || applied.params.heroAxes?.value !== 'x') {
          errors.push(`${tpl.id}: expected heroDir=up, heroAxes=x (got ${applied.params.heroDir?.value}, ${applied.params.heroAxes?.value})`);
        }
      }
      if (tpl.id === 'surface-hero-flip-diagonal') {
        if (applied.params.heroDir?.value !== 'left up' || applied.params.heroAxes?.value !== 'x y') {
          errors.push(`${tpl.id}: expected heroDir='left up', heroAxes='x y'`);
        }
      }
      if (tpl.id === 'surface-hero-push-left-flip-up') {
        if (applied.params.heroDir?.value !== 'left' || applied.params.heroAxes?.value !== 'x' || applied.params.heroPush?.value !== 1) {
          errors.push(`${tpl.id}: push-left-flip-up params not preserved`);
        }
      }
      if (tpl.id === 'surface-hero-push-up' && applied.params.heroDir?.value !== 'up') {
        errors.push(`${tpl.id}: expected heroDir=up`);
      }

      // Verify user media count syncs layout.frames
      const with7Images = applyAlignParamsToDef(rawDef, {
        ...baseState,
        media: {
          ...baseState.media,
          images: Array.from({ length: 7 }, (_, idx) => ({
            id: `img-${idx}`,
            kind: 'image' as const,
            name: `img-${idx}.jpg`,
            width: 800,
            height: 1000,
          })),
        },
      });
      if (Number(with7Images.layout.frames) !== 7) {
        errors.push(`${tpl.id}: layout.frames did not sync to user media count (got ${with7Images.layout.frames})`);
      }

      for (const ctl of tpl.params) {
        if (ctl.type === 'header') continue;
        totalControls++;
        const key = ctl.path.replace(/^params\./, '');
        if (!WIRED_HERO_KEYS.has(key)) {
          errors.push(`${tpl.id}.${key} (${ctl.label}): dead/unwired control`);
        }

        const testVal =
          ctl.type === 'range'
            ? ctl.max
            : ctl.type === 'select' || ctl.type === 'segment'
              ? typeof ctl.options[0] === 'string'
                ? ctl.options[0]
                : ctl.options[0]?.value
              : true;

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
      `Audited ${templates.length} Hero templates (${totalControls} controls): ${templates
        .map(t => `${t.id}(${t.params.filter(p => p.type !== 'header').length})`)
        .join(', ')}`,
    );
    if (errors.length) console.log('HERO ERRORS:\n' + errors.join('\n'));
    expect(errors).toEqual([]);
  });
});
