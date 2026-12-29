import { describe, expect, it } from 'vitest';
import { TEMPLATES } from './registry';
import { applyTemplate } from './select';
import { newProject } from '../state/defaults';
import { buildFrame } from '../engine/buildFrame';
import { mat4, lookAt } from '../engine/math';

function frameSignature(d: ReturnType<typeof buildFrame>): string {
  const cam = [
    ...d.camera.eye.map(v => v.toFixed(4)),
    ...(d.camera.target ?? [0, 0, 0]).map(v => v.toFixed(4)),
    d.camera.fov.toFixed(4),
  ].join(',');
  return (
    cam +
    '||' +
    d.cards
      .map(c =>
        [
          c.w.toFixed(4),
          c.h.toFixed(4),
          c.sx.toFixed(4),
          c.sy.toFixed(4),
          c.opacity.toFixed(4),
          c.bright.toFixed(4),
          c.blur.toFixed(4),
          c.bend.toFixed(4),
          (c.bendY ?? 0).toFixed(4),
          (c.crumple ?? 0).toFixed(4),
          (c.glare ?? 0).toFixed(4),
          (c.glareP ?? 0).toFixed(4),
          c.zBias.toFixed(4),
          c.face.key,
          ...Array.from(c.m).map(v => v.toFixed(4)),
        ].join(','),
      )
      .join('|')
  );
}

describe('Choreography group exhaustive audit (wiring, geometry, rendering)', () => {
  it('audits every parameter and geometry of all Choreography templates', () => {
    const templates = TEMPLATES.filter(t => t.cat === 'choreo');
    const deadParams: string[] = [];
    const geoErrors: string[] = [];
    let totalParams = 0;

    for (const tpl of templates) {
      const baseState = applyTemplate(newProject(), tpl);
      const cycleDur = tpl.dur ?? (tpl.perCard ? tpl.perCard * tpl.n : 12);
      const sampleTimes = [0.04, 0.14, 0.28, 0.45, 0.62, 0.78, 0.92].map(f => Number((f * cycleDur).toFixed(3)));

      let visibleCount = 0;
      for (const t of sampleTimes) {
        const d = buildFrame(baseState, t, 800, 450);
        const proj = mat4.perspective(d.camera.fov, 800 / 450, 0.05, 200);
        const view = lookAt(d.camera.eye, d.camera.target || [0, 0, 0], d.camera.up || [0, 1, 0]);
        const vp = mat4.mul(proj, view);

        for (const c of d.cards) {
          if (!c.m.every(Number.isFinite) || !Number.isFinite(c.opacity) || !Number.isFinite(c.bright)) {
            geoErrors.push(`${tpl.id}@t=${t}: non-finite card values`);
            break;
          }
          if (c.opacity > 0.02 && c.w > 0.001 && c.h > 0.001) {
            const cx = c.m[12], cy = c.m[13], cz = c.m[14];
            const clipX = vp[0] * cx + vp[4] * cy + vp[8] * cz + vp[12];
            const clipY = vp[1] * cx + vp[5] * cy + vp[9] * cz + vp[13];
            const clipW = vp[3] * cx + vp[7] * cy + vp[11] * cz + vp[15];
            if (clipW > 0.01 && Math.abs(clipX / clipW) < 1.5 && Math.abs(clipY / clipW) < 1.5) {
              visibleCount++;
            }
          }
        }
      }
      if (visibleCount === 0) geoErrors.push(`${tpl.id}: 0 visible cards in frustum`);

      for (const ctl of tpl.params) {
        if (ctl.type === 'header') continue;
        totalParams++;
        const key = ctl.path.replace(/^params\./, '');
        const valuesToTest: Array<number | string | boolean> = [];
        if (ctl.type === 'range') {
          const probe = Number((ctl.min + (ctl.max - ctl.min) * 0.37).toFixed(4));
          valuesToTest.push(ctl.min, probe, ctl.max);
        } else if (ctl.type === 'select' || ctl.type === 'segment') {
          for (const opt of ctl.options) {
            valuesToTest.push(typeof opt === 'string' ? opt : opt.value);
          }
        } else if (ctl.type === 'toggle') {
          valuesToTest.push(false, true);
        }

        const sigs = new Set<string>();
        for (const val of valuesToTest) {
          const extraParams: Record<string, number | string> =
            tpl.id === 'opening-crawl' && key === 'colOffset'
              ? { cols: '2' }
              : tpl.id === 'flicker' && key === 'driftDir'
                ? { driftAmt: 0.5 }
                : {};
          const st = {
            ...baseState,
            ...(tpl.id === 'sign' && key === 'sheen'
              ? { style: { ...baseState.style, shade: { ...baseState.style.shade, on: true, glare: 0.6 } } }
              : {}),
            params: { ...baseState.params, ...extraParams, [key]: val },
          };
          try {
            const frames = sampleTimes.map(t => buildFrame(st, t, 800, 450));
            for (const f of frames) {
              if (!f.camera.eye.every(Number.isFinite)) {
                geoErrors.push(`${tpl.id}.${key}=${String(val)}: non-finite camera eye`);
              }
              for (const c of f.cards) {
                if (!c.m.every(Number.isFinite) || !Number.isFinite(c.opacity) || !Number.isFinite(c.w) || !Number.isFinite(c.h)) {
                  geoErrors.push(`${tpl.id}.${key}=${String(val)}: non-finite card transform`);
                  break;
                }
              }
            }
            sigs.add(frames.map(frameSignature).join('###'));
          } catch (err) {
            geoErrors.push(`${tpl.id}.${key}=${String(val)}: threw ${err instanceof Error ? err.message : String(err)}`);
          }
        }
        if (sigs.size <= 1) {
          deadParams.push(`${tpl.id}.${key} (${ctl.label})`);
        }
      }
    }

    console.log(`Audited ${templates.length} templates (${totalParams} controls): ${templates.map(t => `${t.id}(${t.params.filter(p => p.type !== 'header').length})`).join(', ')}`);
    if (deadParams.length) console.log('DEAD PARAMS:\n' + deadParams.join('\n'));
    if (geoErrors.length) console.log('GEO ERRORS:\n' + geoErrors.join('\n'));
    expect(deadParams).toEqual([]);
    expect(geoErrors).toEqual([]);
  }, 60_000);
});
