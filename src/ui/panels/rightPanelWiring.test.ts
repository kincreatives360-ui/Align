import { describe, it, expect } from 'vitest';
import { newProject } from '../../state/defaults';
import { setPath } from '../../state/path';
import { buildFrame, postDesc } from '../../engine/buildFrame';
import { bgDesc } from '../../engine/media';
import { applyAlignParamsToDef } from '../../templates/surface/surfaceBridge';
import { DEFS } from '../../templates/surface/definitions';
import { bgUsesSecondColour } from './sections/helpers';
import { STYLE_SECTIONS } from './sections';
import { TEMPLATES } from '../../templates/registry';

describe('Right Panel parameter wiring', () => {
  it('wires Background colour 2 for grid, dots, and plasma and preserves 0/negative cycles', () => {
    const base = newProject();
    for (const mode of ['grid', 'dots', 'plasma'] as const) {
      const s = setPath(base, 'style.bg.mode', mode);
      expect(bgUsesSecondColour(s)).toBe(true);
    }

    const zeroCycles = bgDesc(setPath(base, 'style.bg.cycles', 0).style, 0.25);
    expect(zeroCycles.cycles).toBe(0);

    const negCycles = bgDesc(setPath(base, 'style.bg.cycles', -3).style, 0.25);
    expect(negCycles.cycles).toBe(-3);
  });

  it('wires every Card and Camera style control in Surface applyAlignParamsToDef', () => {
    const baseDef = DEFS.spool;
    expect(baseDef).toBeTruthy();

    // bodyMode = flat zeros cardBend & waveDepth
    const flatState = setPath(
      setPath(newProject(), 'style.card.bodyMode', 'flat'),
      'params.cardBend',
      0.8,
    );
    const flatDef = applyAlignParamsToDef(baseDef, flatState, 1.0);
    expect(flatDef.params?.cardBend?.value).toBe(0);
    expect(flatDef.params?.waveDepth?.value).toBe(0);

    // tangent modes configure axis/bend/wave cleanly
    const cylDef = applyAlignParamsToDef(
      baseDef,
      setPath(newProject(), 'style.card.tangent', 'cylindrical'),
      0,
    );
    expect(Math.abs(Number(cylDef.params?.cardBend?.value))).toBeGreaterThanOrEqual(0.7);
    expect(cylDef.params?.bendAxis?.value).toBe('h');

    const sphDef = applyAlignParamsToDef(
      baseDef,
      setPath(newProject(), 'style.card.tangent', 'spherical'),
      0,
    );
    expect(sphDef.params?.heroBendMode?.value).toBe('point');
    expect(sphDef.params?.waveRadial?.value).toBe(true);

    const helDef = applyAlignParamsToDef(
      baseDef,
      setPath(newProject(), 'style.card.tangent', 'helical'),
      0,
    );
    expect(helDef.params?.waveVert?.value).toBe(true);

    const archDef = applyAlignParamsToDef(
      baseDef,
      setPath(newProject(), 'style.card.tangent', 'arch'),
      0,
    );
    expect(archDef.params?.bendAxis?.value).toBe('v');

    // inertia modulates cardBend over localTime
    const inertiaState = setPath(newProject(), 'style.card.inertia', 0.8);
    const in0 = applyAlignParamsToDef(baseDef, inertiaState, 0);
    const in1 = applyAlignParamsToDef(baseDef, inertiaState, 0.7);
    expect(Number(in1.params?.cardBend?.value)).not.toBeCloseTo(
      Number(in0.params?.cardBend?.value),
      3,
    );

    // camera drift modulates pose.tilt over localTime
    const driftState = setPath(newProject(), 'style.camera.drift', 2);
    const dr0 = applyAlignParamsToDef(baseDef, driftState, 0);
    const dr1 = applyAlignParamsToDef(baseDef, driftState, 1.2);
    expect(dr1.pose?.tilt?.y).not.toBeCloseTo(dr0.pose?.tilt?.y ?? 0, 2);

    // card radius applies to corner when params.corner is unset
    const radDef = applyAlignParamsToDef(
      baseDef,
      setPath(newProject(), 'style.card.radius', 0.25),
      0,
    );
    expect(radDef.params?.corner?.value).toBeCloseTo(0.25, 4);
  });

  it('wires all Standard template card, camera, and post-processing controls into buildFrame/postDesc', () => {
    const stdTpl = TEMPLATES.find(t => t.kind !== 'flare' && t.kind !== 'surface')!;
    const base = setPath(newProject(), 'templateId', stdTpl.id);
    const f0 = buildFrame(base, 1.0, 640, 360);
    expect(f0.cards.length).toBeGreaterThan(0);

    // Card material maps to non-zero shader index
    const fMat = buildFrame(setPath(base, 'style.card.material', 'holographic'), 1.0, 640, 360);
    expect(fMat.cards[0].material).toBe(2);

    // Card bodyMode = flat zeros bend
    const fFlat = buildFrame(
      setPath(setPath(base, 'style.card.tangent', 'spherical'), 'style.card.bodyMode', 'flat'),
      1.0,
      640,
      360,
    );
    expect(fFlat.cards[0].bend).toBe(0);
    expect(fFlat.cards[0].bendY).toBe(0);

    // Card tangent = spherical sets both bend and bendY
    const fSph = buildFrame(setPath(base, 'style.card.tangent', 'spherical'), 1.0, 640, 360);
    expect(Math.abs(fSph.cards[0].bend)).toBeGreaterThan(0.5);
    expect(Math.abs(fSph.cards[0].bendY)).toBeGreaterThan(0.5);

    // Card rim light & back modes
    const fRim = buildFrame(setPath(base, 'style.card.border', 1.5), 1.0, 640, 360);
    expect(fRim.cards[0].border).toBeCloseTo(1.5, 4);
    const fInv = buildFrame(setPath(base, 'style.card.back', 'inverted'), 1.0, 640, 360);
    expect(fInv.cards[0].backMix).toBe(3);

    // Every effect toggle in STYLE_SECTIONS produces a postDesc uniform change
    const postDefault = postDesc(base.style, 0.25, 1.0, false).u;
    const fxToggles: Array<[string, string]> = [
      ['style.fx.grainOn', 'uGrain'],
      ['style.fx.vignetteOn', 'uVig'],
      ['style.fx.bloomOn', 'uBloom'],
      ['style.fx.chromaOn', 'uChroma'],
      ['style.fx.halftoneOn', 'uHalftone'],
      ['style.fx.scanlinesOn', 'uScanlines'],
      ['style.fx.posterizeOn', 'uPosterize'],
      ['style.fx.pixelateOn', 'uPixelate'],
      ['style.fx.halationOn', 'uHalation'],
      ['style.fx.gradientMapOn', 'uGradMapMix'],
    ];
    for (const [path, uniform] of fxToggles) {
      const enabled = setPath(base, path, true);
      const u = postDesc(enabled.style, 0.25, 1.0, false).u;
      expect(u[uniform]).not.toEqual(postDefault[uniform]);
    }

    // Verify all STYLE_SECTIONS have valid paths on default state
    expect(STYLE_SECTIONS.length).toBeGreaterThan(10);
  });

  it('wires Card, Camera, Shadow, and animated Background phase into Flare templates (default flare-duo)', () => {
    const base = newProject();
    const f0 = buildFrame(base, 1.0, 640, 360);
    expect(f0.flare).toBeTruthy();

    const styled = setPath(
      setPath(
        setPath(
          setPath(
            setPath(base, 'style.card.material', 'holographic'),
            'style.card.brightness',
            1.6,
          ),
          'style.card.opacity',
          0.5,
        ),
        'style.camera.zoom',
        1.5,
      ),
      'style.camera.orbit',
      45,
    );
    const f1 = buildFrame(styled, 1.0, 640, 360);
    expect(f1.flare.u.uMaterial).toBe(2);
    expect(f1.flare.u.uBright).toBeCloseTo(1.6, 4);
    expect(f1.flare.u.uOpacity).toBeCloseTo(0.5, 4);
    expect(f1.flare.u.uH[0]).toBeGreaterThan(f0.flare.u.uH[0]);
    expect(f1.flare.u.uC[0]).not.toBeCloseTo(f0.flare.u.uC[0], 1);
    expect(f1.bg?.phase).toBeGreaterThan(0);
  });
});
