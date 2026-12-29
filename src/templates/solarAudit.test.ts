import { describe, expect, it } from 'vitest';
import { TEMPLATES } from './registry';
import { applyTemplate } from './select';
import { newProject } from '../state/defaults';
import { applyAlignParamsToDef } from './surface/surfaceBridge';
import { buildUniTargets } from './surface/solar/orbitGeometry';
import { resolveUniLayers } from './surface/solar/layerGeneration';
import { estimateHalfBox } from './surface/solar/drawLayers';
import type { ComponentDefinition } from './surface/quintComponent';
import type { UniLayerSpec } from './surface/solar/types';

type NodeFs = {
  existsSync(p: string): boolean;
  readFileSync(p: string, enc: 'utf8'): string;
};
type NodePath = {
  resolve(...segs: string[]): string;
};

// Authoritative set of parameters read by placeUniverse / uParams / uBendCard / outer / retexture
// in quintComponent.js or by the Solar 2D layer pipeline (orbitGeometry, layerGeneration, renderSolar).
const WIRED_UNIVERSE_KEYS = new Set([
  // quintComponent.js placeUniverse / uParams / uBendCard / retexture / outer
  'uniHero',
  'uniDir',
  'cardSize',
  'corner',
  'uniStep',
  'uniSpeed',
  'uniTrans',
  'uniHold',
  'uniDrift',
  'uniFloat',
  'uniOverlap',
  'uniFade',
  'cardBend',
  'heroBendMode',
  'heroBendX',
  'heroBendY',
  'poseTiltX',
  'poseTiltY',
  'poseTiltZ',
  'posX',
  'posY',
  'viewScale',
  // Solar 2D layer pipeline (orbitGeometry, layerGeneration, renderSolar)
  'uniFace',
  'uniCount',
  'uniDepth',
  'uniSpread',
  'uniSpreadY',
  'uniElSize',
  'uniDist',
  'uniSeed',
]);

describe('Solar (surface-universe) group exhaustive audit', () => {
  it('verifies all 9 Solar templates: JSON presets, assets, parameter wiring, and orbital geometry', async () => {
    const fs = (await import(/* @vite-ignore */ 'node:' + 'fs')) as NodeFs;
    const path = (await import(/* @vite-ignore */ 'node:' + 'path')) as NodePath;
    const cwd = (globalThis as { process?: { cwd(): string } }).process?.cwd() ?? '.';
    const templates = TEMPLATES.filter(t => t.cat === 'surface-universe');
    expect(templates.length).toBe(9);

    const errors: string[] = [];
    let totalControls = 0;

    for (const tpl of templates) {
      const file = tpl.surface?.file;
      if (!file) {
        errors.push(`${tpl.id}: missing surface.file`);
        continue;
      }

      const jsonPath = path.resolve(cwd, 'public', 'templates', 'universe', file);
      if (!fs.existsSync(jsonPath)) {
        errors.push(`${tpl.id}: preset JSON missing at ${jsonPath}`);
        continue;
      }

      const raw = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
      const rawDef = raw.defs?.universe as ComponentDefinition | undefined;
      if (!rawDef || rawDef.layout?.type !== 'universe') {
        errors.push(`${tpl.id}: invalid universe definition in ${file}`);
        continue;
      }

      // 1. Verify every layer asset referenced in preset JSON exists on disk
      const presetLayers = (rawDef.params?.uniLayers?.value as UniLayerSpec[] | undefined) ?? [];
      for (const L of presetLayers) {
        const o = L.o ?? {};
        for (const field of ['src', 'icon'] as const) {
          const val = o[field];
          if (typeof val === 'string' && val.startsWith('/')) {
            const assetPath = path.resolve(cwd, 'public', val.slice(1));
            if (!fs.existsSync(assetPath)) {
              errors.push(`${tpl.id}: missing asset ${val} (layer ${L.id}.${field})`);
            }
          }
        }
      }

      // 2. Verify all exposed controls are wired and map cleanly via applyAlignParamsToDef
      const baseState = applyTemplate(newProject(), tpl);
      const applied = applyAlignParamsToDef(rawDef, baseState);

      // Multi-frame hero cycling check
      if (Number(applied.layout.frames) < 2) {
        errors.push(`${tpl.id}: applied layout.frames=${applied.layout.frames} (< 2, hero card won't cycle images)`);
      }

      // Authored pose tilt preserved on load
      const authoredTilt = rawDef.pose?.tilt ?? { x: 0, y: 0, z: 0 };
      if (
        Math.abs((applied.pose.tilt.x ?? 0) - (authoredTilt.x ?? 0)) > 0.05 ||
        Math.abs((applied.pose.tilt.y ?? 0) - (authoredTilt.y ?? 0)) > 0.05
      ) {
        errors.push(
          `${tpl.id}: pose.tilt lost on load (got ${applied.pose.tilt.x},${applied.pose.tilt.y} vs authored ${authoredTilt.x},${authoredTilt.y})`,
        );
      }

      for (const ctl of tpl.params) {
        if (ctl.type === 'header') continue;
        totalControls++;
        const key = ctl.path.replace(/^params\./, '');
        if (!WIRED_UNIVERSE_KEYS.has(key)) {
          errors.push(`${tpl.id}.${key} (${ctl.label}): dead/unwired control`);
        }
      }

      // 3. Verify orbital geometry & layer resolution across defaults and overrides
      const layers = resolveUniLayers(applied);
      const targets = buildUniTargets(applied);
      if (targets.length !== layers.length) {
        errors.push(`${tpl.id}: targets length (${targets.length}) !== layers length (${layers.length})`);
      }
      for (let i = 0; i < targets.length; i++) {
        const tgt = targets[i];
        if (!Number.isFinite(tgt.x) || !Number.isFinite(tgt.y) || !Number.isFinite(tgt.z) || !Number.isFinite(tgt.ph)) {
          errors.push(`${tpl.id}: non-finite orbital target at index ${i}`);
        }
        const [hw, hh] = estimateHalfBox(layers[i], 300);
        if (!Number.isFinite(hw) || !Number.isFinite(hh) || hw <= 0 || hh <= 0) {
          errors.push(`${tpl.id}: invalid half-box [${hw}, ${hh}] for layer ${layers[i].id}`);
        }
      }

      // 4. Verify uniDist override actually moves layers when changed
      const origDist = String(rawDef.params?.uniDist?.value ?? 'mixed');
      const altDist = origDist === 'back' ? 'front' : 'back';
      const distDef = applyAlignParamsToDef(rawDef, {
        ...baseState,
        params: { ...baseState.params, uniDist: altDist },
      });
      const distTargets = buildUniTargets(distDef);
      const expectedSign = altDist === 'front' ? 1 : -1;
      if (distTargets.length > 0 && !distTargets.every(t => Math.sign(t.z) === expectedSign)) {
        errors.push(`${tpl.id}: uniDist=${altDist} did not move all targets to ${altDist}`);
      }

      // 5. Verify uniSeed override actually regenerates layers when changed
      const origSeed = Math.round(Number(rawDef.params?.uniSeed?.value ?? 0));
      const seedDef = applyAlignParamsToDef(rawDef, {
        ...baseState,
        params: { ...baseState.params, uniSeed: origSeed + 7 },
      });
      const seedLayers = resolveUniLayers(seedDef);
      if (
        layers.length > 0 &&
        JSON.stringify(seedLayers.map(l => l.id)) === JSON.stringify(layers.map(l => l.id))
      ) {
        errors.push(`${tpl.id}: changing uniSeed did not regenerate orbiting layers`);
      }

      // 6. Verify uniCount, uniDepth, uniSpread, uniSpreadY respond cleanly
      const depthDef = applyAlignParamsToDef(rawDef, {
        ...baseState,
        params: { ...baseState.params, uniDepth: 220, uniSpread: 95, uniSpreadY: 95 },
      });
      const depthTargets = buildUniTargets(depthDef);
      if (
        targets.length > 0 &&
        JSON.stringify(depthTargets.map(t => [t.x, t.y, t.z])) ===
          JSON.stringify(targets.map(t => [t.x, t.y, t.z]))
      ) {
        errors.push(`${tpl.id}: uniDepth/uniSpread/uniSpreadY had no effect on orbital targets`);
      }
    }

    console.log(
      `Audited ${templates.length} Solar templates (${totalControls} controls): ${templates
        .map(t => `${t.id}(${t.params.filter(p => p.type !== 'header').length})`)
        .join(', ')}`,
    );
    if (errors.length) console.log('SOLAR ERRORS:\n' + errors.join('\n'));
    expect(errors).toEqual([]);
  });
});
