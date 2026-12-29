import { describe, expect, it } from 'vitest';
import { TEMPLATES } from './registry';
import { applyTemplate } from './select';
import { newProject } from '../state/defaults';
import { buildFrame } from '../engine/buildFrame';
import { mat4, lookAt } from '../engine/math';
import { resolveSurfaceDefinition } from './surface/surfaceBridge';
import { createStyleLayer } from '../state/layerDefaults';
import { applyShotLayersWithLookSync } from '../ui/panels/sections';

describe('template render health across entire catalog', () => {
  it('ensures every align, flare, and surface template produces valid on-screen renderable output', () => {
    const failures: string[] = [];

    for (const tpl of TEMPLATES) {
      if (tpl.kind === 'surface') {
        if (!tpl.surface) {
          failures.push(`${tpl.id}: kind=surface missing surface metadata`);
          continue;
        }
        const def = resolveSurfaceDefinition(tpl.id, tpl.surface.familyId, tpl.name, tpl.surface.file);
        if (!def || !def.layout) {
          failures.push(`${tpl.id}: resolveSurfaceDefinition returned null/no-layout (family=${tpl.surface.familyId})`);
        }
        continue;
      }

      const st = applyTemplate(newProject(), tpl);
      if (tpl.kind === 'flare') {
        const d = buildFrame(st, 1, 800, 450);
        if (!d.flare) failures.push(`${tpl.id}: kind=flare produced no desc.flare`);
        continue;
      }

      let anyVisibleInFrustum = false;
      for (const t of [0, 0.8, 1.8, 3.0]) {
        try {
          const d = buildFrame(st, t, 800, 450);
          const proj = mat4.perspective(d.camera.fov, 800 / 450, 0.05, 200);
          const view = lookAt(d.camera.eye, d.camera.target || [0, 0, 0], d.camera.up || [0, 1, 0]);
          const vp = mat4.mul(proj, view);

          for (const c of d.cards) {
            const finite =
              Number.isFinite(c.x) &&
              Number.isFinite(c.y) &&
              Number.isFinite(c.z) &&
              Number.isFinite(c.w) &&
              Number.isFinite(c.h) &&
              Number.isFinite(c.sx) &&
              Number.isFinite(c.sy) &&
              Number.isFinite(c.opacity) &&
              c.m.every(Number.isFinite);
            if (!finite) {
              failures.push(`${tpl.id} @t=${t}: non-finite card transform`);
              break;
            }
            if (c.opacity > 0.02 && c.w > 0.001 && c.h > 0.001 && Math.abs(c.sx) > 0.001 && Math.abs(c.sy) > 0.001) {
              const cx = c.m[12], cy = c.m[13], cz = c.m[14];
              const clipX = vp[0] * cx + vp[4] * cy + vp[8] * cz + vp[12];
              const clipY = vp[1] * cx + vp[5] * cy + vp[9] * cz + vp[13];
              const clipZ = vp[2] * cx + vp[6] * cy + vp[10] * cz + vp[14];
              const clipW = vp[3] * cx + vp[7] * cy + vp[11] * cz + vp[15];
              if (clipW > 0.01) {
                const ndcX = clipX / clipW;
                const ndcY = clipY / clipW;
                const ndcZ = clipZ / clipW;
                if (Math.abs(ndcX) < 1.6 && Math.abs(ndcY) < 1.6 && ndcZ >= -1.05 && ndcZ <= 1.05) {
                  anyVisibleInFrustum = true;
                }
              }
            }
          }
        } catch (err) {
          failures.push(`${tpl.id} @t=${t}: threw ${err instanceof Error ? err.message : String(err)}`);
        }
      }
      if (!anyVisibleInFrustum) {
        failures.push(`${tpl.id}: 0 visible cards inside camera frustum across sample times`);
      }
    }

    expect(failures).toEqual([]);
  });

  it('turns off Look Style togglePath when its style layer is hidden or deleted from the timeline', () => {
    const base = newProject();
    const shot = base.shots[0];
    const styleLayer = createStyleLayer('v-glass', false, 'Glass', true);
    const withLayer = {
      ...base,
      shots: [{
        ...shot,
        style: { ...shot.style, glass: { ...shot.style.glass, on: true } },
        layers: [styleLayer],
      }],
    };

    // Hiding the layer turns glass.on off
    const hidden = applyShotLayersWithLookSync(withLayer, shot.id, [{ ...styleLayer, visible: false }]);
    expect(hidden.shots[0].style.glass.on).toBe(false);

    // Showing it again turns glass.on back on
    const shown = applyShotLayersWithLookSync(hidden, shot.id, [{ ...styleLayer, visible: true }]);
    expect(shown.shots[0].style.glass.on).toBe(true);

    // Deleting the layer from the timeline turns glass.on off
    const deleted = applyShotLayersWithLookSync(shown, shot.id, []);
    expect(deleted.shots[0].style.glass.on).toBe(false);
  });
});
