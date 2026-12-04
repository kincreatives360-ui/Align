import { describe, expect, it } from 'vitest';
import { TEMPLATES } from './registry';
import { defaults } from './params';
import { applyTemplate } from './select';
import { newProject } from '../state/defaults';
import { buildCamera } from '../engine/camera';
import { BASE_STYLE } from '../state/defaults';
import { clipLength } from '../engine/timing';
import type { Env, P } from './types';

const sequence = (prefix: string, count: number) =>
  Array.from({ length: count }, (_, index) => `${prefix} ${String(index + 1).padStart(2, '0')}`);

const MOVO_NAMES: Record<string, string[]> = {
  frames: [
    ...sequence('Perspective', 5),
    ...sequence('Ticker', 5),
    ...sequence('Grid', 5),
    'Zoom 01',
    ...sequence('Organic', 13),
  ],
  orbit: [...sequence('Pure', 6), ...sequence('Carousel', 5), ...sequence('Lightroom', 8), ...sequence('Bloom', 5)],
  paper: [...sequence('Paper Ball', 3), ...sequence('Paper Carousel', 7)],
  showcase: sequence('Showcase', 6),
  sliders: [...sequence('Slider', 12), ...sequence('Scale', 7)],
  sphere: [...sequence('Sphere', 7), ...sequence('Brace', 3), ...sequence('Generative', 4)],
  spinner: [...sequence('Spinner', 6), ...sequence('Hinge', 5), ...sequence('Fan', 3)],
  stack: ['Stack 01', 'Stairs 01', 'Arc 01', 'Radial 01', ...sequence('Infinite', 4)],
  stickers: [...sequence('Poster', 6), ...sequence('Stickers', 3)],
  twist: sequence('Twist', 6),
  wheel: [...sequence('Arc', 3), ...sequence('Wheel', 5)],
};

const slug = (name: string) => name.toLowerCase().replace(/\s+/g, '-');
const expected = Object.entries(MOVO_NAMES).flatMap(([family, names]) =>
  names.map(name => ({ id: `movo.${family}.${slug(name)}`, name, family })),
);

describe('MOVO template catalog', () => {
  it('registers all 147 exact variants once with family-qualified IDs and layouts', () => {
    const movo = TEMPLATES.filter(template => template.id.startsWith('movo.'));

    expect(movo).toHaveLength(147);
    expect(movo.map(({ id }) => id).sort()).toEqual(expected.map(({ id }) => id).sort());
    expect(movo.map(({ name }) => name).sort()).toEqual(expected.map(({ name }) => name).sort());
    expect(new Set(movo.map(({ id }) => id)).size).toBe(147);
    expect(movo.every(({ layout }) => typeof layout === 'function')).toBe(true);
    for (const family of Object.keys(MOVO_NAMES)) {
      expect(movo.filter(template => template.id.startsWith(`movo.${family}.`))).toHaveLength(MOVO_NAMES[family].length);
    }
  });

  it('keeps captured reference profiles in the registry defaults', () => {
    const profile = (id: string) => TEMPLATES.find(template => template.id === id)!;
    const values = (id: string) => defaults(profile(id));

    expect(profile('movo.frames.perspective-01').dur).toBe(45);
    expect(values('movo.frames.perspective-01')).toMatchObject({ count: 18, size: 505, gap: 62, columns: 9, x: -38, y: -19, z: 17, zoom: 102.5, perspective: 164 });
    expect(values('movo.orbit.lightroom-05')).toMatchObject({ count: 6, gap: 15, diameter: 120, rotation: 0, zoom: 125, perspective: 2000 });
    expect(values('movo.orbit.lightroom-06')).toMatchObject({ rotation: 90, z: -90 });
    expect(profile('movo.orbit.lightroom-07').dur).toBe(36);
    expect(profile('movo.showcase.showcase-01').dur).toBe(9.45);
    expect(values('movo.wheel.arc-02')).toMatchObject({ count: 8, size: 500, gap: 20, diameter: 2500, zoom: 75 });
    expect(profile('movo.wheel.arc-03').dur).toBe(13.5);
    expect(values('movo.orbit.pure-01')).toMatchObject({ count: 18, contrast: 0, gap: 35, diameter: 0, fadeAmount: 30, fadeMode: 'solid', rotation: 0, zoom: 100, perspective: 300, offsetX: 0, offsetY: 0, x: -10, y: -10, z: 50, surface: 'wrap', face: 'cover', frontface: 'show', backface: 'show' });
    expect(profile('movo.orbit.pure-01').dur).toBe(20);
    expect(values('movo.orbit.pure-02')).toMatchObject({ count: 6, gap: 15, fadeAmount: 15, x: -10, y: -10, z: 50, zoom: 75, perspective: 500 });
    expect(profile('movo.orbit.pure-02').dur).toBe(20);
    expect(profile('movo.orbit.pure-02').movo?.animation).toMatchObject({ direction: 'reverse', easingCurve: 'linear' });
    expect(values('movo.orbit.pure-03')).toMatchObject({ count: 9, gap: 15, fadeAmount: 15, x: -7, y: 0, z: 0, zoom: 75, perspective: 500, offsetY: 4 });
    expect(profile('movo.orbit.pure-03').movo?.animation).toMatchObject({ direction: 'reverse', easingCurve: 'glide' });
    expect(values('movo.orbit.pure-04')).toMatchObject({ count: 18, gap: 15, fadeAmount: 15, zoom: 100, perspective: 500 });
    expect(profile('movo.orbit.pure-04').movo?.animation).toMatchObject({ direction: 'reverse', easingCurve: 'natural' });
    expect(values('movo.orbit.pure-05')).toMatchObject({ count: 12, gap: 15, diameter: 120, fadeAmount: 15, zoom: 100, perspective: 500 });
    expect(profile('movo.orbit.pure-05').movo?.animation).toMatchObject({ direction: 'reverse', easingCurve: 'natural' });
    expect(values('movo.orbit.pure-06')).toMatchObject({ count: 18, rotation: 90, gap: 0, diameter: 120, x: 0, y: 0, z: -90, fadeAmount: 15, zoom: 65, perspective: 300 });
    expect(profile('movo.orbit.pure-06').style?.card?.radius).toBe(0);
    expect(profile('movo.orbit.pure-06').movo?.animation).toMatchObject({ direction: 'forward', easingCurve: 'linear' });
    expect(values('movo.orbit.carousel-04')).toMatchObject({ count: 20, gap: -50, contrast: 200, z: 90, zoom: 41, perspective: 740 });
    expect(values('movo.frames.perspective-02')).toMatchObject({ count: 18, size: 499, gap: 10, columns: 9, x: -60, zoom: 100, perspective: 103 });
    expect(profile('movo.frames.perspective-03').movo?.animation).toMatchObject({ movement: 'cycle', direction: 'forward', easingCurve: 'glide' });
    expect(values('movo.frames.perspective-05')).toMatchObject({ count: 36, size: 155, gap: 25, rows: 30, axis: 'horizontal' });
    expect(profile('movo.frames.perspective-05').dur).toBe(14.25);
    expect(values('movo.frames.ticker-03')).toMatchObject({ count: 18, columns: 2, gap: 60, fill: 'no', perspective: 167 });
    expect(values('movo.frames.grid-05')).toMatchObject({ size: 162, columns: 8, gap: 16, perspective: 0 });
    expect(profile('movo.frames.grid-05').dur).toBe(7.88);
    expect(values('movo.frames.organic-08')).toMatchObject({ count: 36, size: 83, rows: 24, depth: 0.075, waveSpeed: 0.5, orbit: 100, x: -60, y: 15 });
    expect(profile('movo.frames.organic-08').dur).toBe(22.75);
    expect(values('movo.showcase.showcase-06')).toMatchObject({ count: 6, size: 379, gap: 160, y: -30, zoom: 221, perspective: 915 });
    expect(profile('movo.showcase.showcase-06').dur).toBe(7.8);
    expect(values('movo.sliders.slider-12')).toMatchObject({ count: 9, size: 500, gap: -85, contrast: 35, zoom: 50 });
    expect(profile('movo.sliders.slider-12').dur).toBe(13.41);
    expect(values('movo.spinner.hinge-05')).toMatchObject({ count: 12, diameter: 70, hinge: 280, x: -115, y: -35, z: -15, perspective: 1000 });
    const spinnerControls = profile('movo.spinner.hinge-05').params.map(control => control.label);
    expect(spinnerControls).toContain('Hinge');
    expect(spinnerControls).not.toContain('Size');
    const perspectiveControls = profile('movo.frames.perspective-01').params.map(control => control.type === 'header' ? control.label : control.label);
    expect(perspectiveControls).toContain('Columns');
    expect(perspectiveControls).not.toContain('Rows');
    const perspectiveZoom = profile('movo.frames.perspective-01').params.find(control => control.type === 'range' && control.label === 'Zoom');
    const perspectiveGap = profile('movo.frames.perspective-01').params.find(control => control.type === 'range' && control.label === 'Gap');
    expect(perspectiveZoom).toMatchObject({ def: 102.5, step: 0.1, unit: '%' });
    expect(perspectiveGap).toMatchObject({ def: 62, unit: 'px' });
    const organicControls = profile('movo.frames.organic-01').params.map(control => control.type === 'header' ? control.label : control.label);
    expect(organicControls).toContain('Rows');
    expect(organicControls).toContain('Curvature');
    expect(organicControls).not.toContain('Columns');
    const pureGap = profile('movo.orbit.pure-01').params.find(control => control.type === 'range' && control.label === 'Gap');
    expect(pureGap).toMatchObject({ def: 35, unit: '%' });
    expect(profile('movo.orbit.pure-01').params.some(control => control.type === 'range' && control.label === 'Size')).toBe(false);
  });

  it('distinguishes inspector profiles from verified motion captures', () => {
    const spinner = TEMPLATES.find(template => template.id === 'movo.spinner.spinner-01')!;

    expect(spinner.movo?.evidence).toBe('profiled');
    expect(TEMPLATES.filter(template => template.id.startsWith('movo.')).every(template => template.movo?.evidence !== 'sampled')).toBe(true);
    expect(TEMPLATES.filter(template => template.id.startsWith('movo.')).every(template => template.movo?.evidence === 'profiled')).toBe(true);
  });

  it('loads the newly captured paper, sphere, stack, sticker, and wheel inspector profiles', () => {
    const values = (id: string) => defaults(TEMPLATES.find(template => template.id === id)!);
    expect(values('movo.paper.paper-carousel-01')).toMatchObject({ count: 9, visible: 5, crumple: 0.2, sharpness: 0.85, gap: 15, tilt: 1, roll: 0.25, zoom: 85, perspective: 990 });
    expect(values('movo.paper.paper-carousel-07')).toMatchObject({ visible: 11, x: -6, y: 10, z: 33, zoom: 87, perspective: 1090 });
    expect(values('movo.paper.paper-ball-02')).toMatchObject({ crumple: 0.9, tilt: 1, rotation: -5 });
    expect(values('movo.sphere.sphere-03')).toMatchObject({ count: 100, size: 81, diameter: 1320, zoom: 650 });
    expect(values('movo.sphere.brace-03')).toMatchObject({ count: 40, size: 500, contrast: 10, diameter: 1220, zoom: 700, perspective: 700 });
    expect(values('movo.stack.stairs-01')).toMatchObject({ count: 9, visible: 5, gap: 30, vertical: 22, spread: -52, amplitude: 90 });
    expect(values('movo.stack.infinite-04')).toMatchObject({ count: 10, visible: 10, gap: 130, x: -12, perspective: 875 });
    expect(values('movo.stickers.poster-06')).toMatchObject({ count: 8, size: 150, roll: 20, peel: 310, curl: 15, spread: 31 });
    expect(values('movo.stickers.stickers-02')).toMatchObject({ count: 1, size: 100, peel: 50, spread: 0 });
    expect(values('movo.wheel.wheel-05')).toMatchObject({ count: 12, size: 200, gap: 0, diameter: 650, ellipticity: 0.33, axis: 37 });
    expect(TEMPLATES.find(template => template.id === 'movo.paper.paper-carousel-01')?.dur).toBe(13.5);
    expect(values('movo.twist.twist-03')).toMatchObject({ count: 8, size: 90, flex: 100, gap: 20, angle: 0, axis: 'vertical', zoom: 25, perspective: 2000 });
    expect(values('movo.twist.twist-06')).toMatchObject({ count: 8, size: 90, flex: 75, gap: 20, angle: 0, axis: 'vertical', y: -30, offsetX: 6 });
  });

  it('keeps Orbit card dimensions in render units when the profile has no Size slider', () => {
    const template = TEMPLATES.find(candidate => candidate.id === 'movo.orbit.pure-01')!;

    expect(template.cardH).toBe(0.8);
  });

  it('spaces the Pure 01 orbit around a full ring instead of stacking cards at the center', () => {
    const template = TEMPLATES.find(candidate => candidate.id === 'movo.orbit.pure-01')!;
    const params = defaults(template) as P;
    const env: Env = { p: 0, n: 18, asp: 0.8, w: 0.8, h: 0.8, vx: 1.6, vy: 1, D: 2, mb: 18, m: 18, rnd: () => 0, ez: x => x, hold: 0.5 };
    const first = template.layout(0, params, env);
    const opposite = template.layout(9, params, env);

    expect(Math.hypot(opposite.x! - first.x!, opposite.y! - first.y!, opposite.z! - first.z!)).toBeGreaterThan(1);
    expect(first.s).toBeGreaterThan(0.35);
  });

  it('keeps orbit positions distributed across both axes when profile rotation is neutral', () => {
    const template = TEMPLATES.find(candidate => candidate.id === 'movo.orbit.pure-01')!;
    const params = defaults(template) as P;
    params.x = 0; params.y = 0; params.z = 0;
    const env: Env = { p: 0, n: 18, asp: 0.8, w: 0.8, h: 0.8, vx: 1.6, vy: 1, D: 2, mb: 18, m: 18, rnd: () => 0, ez: x => x, hold: 0.5 };
    const first = template.layout(0, params, env);
    const opposite = template.layout(9, params, env);

    expect(Math.abs(opposite.y! - first.y!)).toBeGreaterThan(0.5);
  });

  it('normalizes negative orbit percentage gaps as percentages, not raw world units', () => {
    const template = TEMPLATES.find(candidate => candidate.id === 'movo.orbit.carousel-04')!;
    const params = defaults(template) as P;
    const env: Env = { p: 0, n: 20, asp: 0.8, w: 0.8, h: 0.8, vx: 1.6, vy: 1, D: 2, mb: 20, m: 20, rnd: () => 0, ez: x => x, hold: 0.5 };
    const first = template.layout(0, params, env);
    const opposite = template.layout(10, params, env);
    const distance = Math.hypot(opposite.x! - first.x!, opposite.y! - first.y!, opposite.z! - first.z!);

    expect(distance).toBeGreaterThan(0.5);
    expect(distance).toBeLessThan(2);
  });

  it('uses the captured axis for Ticker 01 instead of inferring axis from its number', () => {
    const template = TEMPLATES.find(candidate => candidate.id === 'movo.frames.ticker-01')!;
    const params = defaults(template) as P;
    const env: Env = { p: 0, n: 18, asp: 0.8, w: 0.8, h: 0.8, vx: 1.6, vy: 1, D: 2, mb: 18, m: 18, rnd: () => 0, ez: x => x, hold: 0.5 };
    const first = template.layout(0, params, env);
    const third = template.layout(2, params, env);

    expect(first.x).toBe(third.x);
    expect(Math.abs(first.y! - third.y!)).toBeGreaterThan(0.8);
  });

  it('adds depth blur to off-focus Showcase cards while keeping the center sharp', () => {
    const template = TEMPLATES.find(candidate => candidate.id === 'movo.showcase.showcase-01')!;
    const params = defaults(template) as P;
    const env: Env = { p: 0, n: 7, asp: 0.8, w: 0.8, h: 0.8, vx: 1.6, vy: 1, D: 2, mb: 7, m: 7, rnd: () => 0, ez: x => x, hold: 0.5 };
    const edge = template.layout(0, params, env);
    const center = template.layout(3, params, env);

    expect(center.blur).toBe(0);
    expect(edge.blur).toBeGreaterThan(center.blur!);
  });

  it('focuses Paper Carousel cards in a visible horizontal stack instead of a thin ring', () => {
    const template = TEMPLATES.find(candidate => candidate.id === 'movo.paper.paper-carousel-01')!;
    const params = defaults(template) as P;
    const env: Env = { p: 0, n: 9, asp: 0.8, w: 0.8, h: 0.8, vx: 1.6, vy: 1, D: 2, mb: 9, m: 9, rnd: () => 0, ez: x => x, hold: 0.5 };
    const center = template.layout(0, params, env);
    const neighbor = template.layout(1, params, env);
    const outer = template.layout(3, params, env);

    expect(center.x).toBe(0);
    expect(neighbor.x).toBeGreaterThan(0);
    expect(neighbor.x).toBeLessThan(env.w * 0.5);
    expect(neighbor.z).toBeLessThan(center.z!);
    expect(neighbor.blur).toBeGreaterThan(center.blur ?? 0);
    expect(outer.o).toBe(0);
  });

  it('uses Spinner 01 captured horizontal axis for its primary motion plane', () => {
    const template = TEMPLATES.find(candidate => candidate.id === 'movo.spinner.spinner-01')!;
    const params = defaults(template) as P;
    const env: Env = { p: 0, n: 6, asp: 0.8, w: 0.8, h: 0.8, vx: 1.6, vy: 1, D: 2, mb: 6, m: 6, rnd: () => 0, ez: x => x, hold: 0.5 };
    const first = template.layout(0, params, env);
    const third = template.layout(2, params, env);

    // MOVO's Axis is the rotation axis: a horizontal axis sends cards around a vertical plane.
    expect(Math.abs(third.y! - first.y!)).toBeGreaterThan(Math.abs(third.x! - first.x!));
    expect(first.blur).toBe(0);
    expect(third.blur).toBeGreaterThan(first.blur!);
  });

  it('rotates Wheel 05 around its captured 37 degree axis and flattens its vertical radius', () => {
    const template = TEMPLATES.find(candidate => candidate.id === 'movo.wheel.wheel-05')!;
    const params = defaults(template) as P;
    const env: Env = { p: 0, n: 12, asp: 0.8, w: 0.8, h: 0.8, vx: 1.6, vy: 1, D: 2, mb: 12, m: 12, rnd: () => 0, ez: x => x, hold: 0.5 };
    const first = template.layout(0, params, env);
    const centered = -5.5;
    const phaseAngle = (centered / 11) * Math.PI * 0.82;
    const angle = 37 * Math.PI / 180;
    const radius = 650 / 1500;
    const baseX = Math.sin(phaseAngle) * radius;
    const baseY = (Math.cos(phaseAngle) - 1) * radius * 0.33;

    expect(first.x).toBeCloseTo(baseX * Math.cos(angle) - baseY * Math.sin(angle), 5);
    expect(first.y).toBeCloseTo(baseX * Math.sin(angle) + baseY * Math.cos(angle), 5);
    expect(first.ry).toBe(0);
  });

  it('uses captured Stack, Stairs, Arc, Radial, and Infinite distribution modes', () => {
    const env: Env = { p: 0, n: 9, asp: 0.8, w: 0.8, h: 0.8, vx: 1.6, vy: 1, D: 2, mb: 9, m: 9, rnd: () => 0, ez: x => x, hold: 0.5 };
    const pose = (id: string, index: number) => {
      const template = TEMPLATES.find(candidate => candidate.id === id)!;
      return template.layout(index, defaults(template) as P, env);
    };
    const stack = pose('movo.stack.stack-01', 1);
    const stairs = pose('movo.stack.stairs-01', 1);
    const arc = pose('movo.stack.arc-01', 1);
    const radial = pose('movo.stack.radial-01', 1);
    const infinite = pose('movo.stack.infinite-01', 1);

    expect(stack.x).toBe(0);
    expect(Math.abs(stairs.y!)).toBeGreaterThan(Math.abs(stack.y!));
    expect(arc.x).not.toBeCloseTo(stack.x!, 3);
    expect(radial.x).not.toBeCloseTo(infinite.x!, 3);
    expect(infinite.o).toBe(1);
  });

  it('uses the captured Twist axis to move cards along its selected plane', () => {
    const env: Env = { p: 0.25, n: 8, asp: 0.8, w: 0.8, h: 0.8, vx: 1.6, vy: 1, D: 2, mb: 8, m: 8, rnd: () => 0, ez: x => x, hold: 0.5 };
    const pose = (id: string) => {
      const template = TEMPLATES.find(candidate => candidate.id === id)!;
      return template.layout(2, defaults(template) as P, env);
    };
    const vertical = pose('movo.twist.twist-03');
    const horizontal = pose('movo.twist.twist-04');

    expect(Math.abs(vertical.y!)).toBeGreaterThan(Math.abs(vertical.x!));
    expect(Math.abs(horizontal.x!)).toBeGreaterThan(Math.abs(horizontal.y!));
  });

  it('applies captured Movo corner controls to the rendered card style', () => {
    for (const [id, radius] of [
      ['movo.frames.perspective-01', 0],
      ['movo.frames.organic-01', 0.25],
      ['movo.orbit.pure-01', 0.1],
      ['movo.showcase.showcase-01', 0.1],
      ['movo.sliders.slider-01', 0.1],
      ['movo.sphere.generative-01', 0.1],
      ['movo.stickers.stickers-01', 0.2],
    ] as const) {
      const template = TEMPLATES.find(candidate => candidate.id === id)!;
      const state = applyTemplate(newProject(), template);
      expect(state.style.card.radius).toBe(radius);
      const corner = template.params.find(control => control.type !== 'header' && control.label === 'Corner');
      expect(corner?.type).toBe('range');
      if (corner?.type === 'range') {
        expect(corner.path).toBe('style.card.radius');
        expect(corner.def).toBe(radius);
      }
    }
    const perspective = applyTemplate(newProject(), TEMPLATES.find(candidate => candidate.id === 'movo.frames.perspective-01')!);
    expect(perspective.frame.aspect).toBe('4:5');
    expect(perspective.animation).toMatchObject({ alternate: true, movement: 'continuous', direction: 'forward', speed: 2, easingCurve: 'linear' });
    expect(perspective.style.card.shape).toBe('squircle');
    expect(perspective.style.bg.c[0]).toBe('#000000');
    expect(applyTemplate(newProject(), TEMPLATES.find(candidate => candidate.id === 'movo.orbit.pure-01')!).style.card.shape).toBe('squircle');
    expect(clipLength(perspective)).toBe(45);
  });

  it('clears an inherited duration override when selecting a profiled Movo template', () => {
    const previous = newProject();
    previous.animation.duration = 53;
    const perspective = TEMPLATES.find(candidate => candidate.id === 'movo.frames.perspective-01')!;

    expect(applyTemplate(previous, perspective).animation.duration).toBe(0);
  });

  it('converts observed pixel perspective and zoom settings into camera projection', () => {
    const template = TEMPLATES.find(candidate => candidate.id === 'movo.frames.perspective-01')!;
    const camera = buildCamera(
      { templateId: template.id, params: { perspective: 164, zoom: 102.5 }, style: BASE_STYLE, frame: { aspect: '4:5' } },
      template,
      4 / 5,
      0,
      { viewportHeight: 358, p: 0, n: template.n, asp: 0.8, w: 0.8, h: 0.8, vx: 1, vy: 1, D: 1, mb: template.n, m: template.n, rnd: () => 0, ez: x => x, hold: 0.5 },
    );
    expect(camera.fov * 180 / Math.PI).toBeCloseTo(2 * Math.atan(358 / (2 * 164)) * 180 / Math.PI, 5);
    expect(camera.eye[2]).toBeCloseTo((1 / Math.tan(camera.fov / 2)) / 1.025, 5);
  });

  it('interprets captured frame gaps as pixels rather than world-unit multipliers', () => {
    const template = TEMPLATES.find(candidate => candidate.id === 'movo.frames.perspective-01')!;
    const params = defaults(template) as P;
    params.x = 0; params.y = 0; params.z = 0;
    const env: Env = { p: 0, n: template.n, asp: 0.8, w: 0.8, h: 0.8, vx: 1.6, vy: 1, D: 2, mb: template.n, m: template.n, rnd: () => 0, ez: value => value, hold: 0.5 };
    const a = template.layout(0, params, env);
    const b = template.layout(1, params, env);
    expect(b.x! - a.x!).toBeCloseTo(0.8 * (1 + 62 / 505), 5);
  });

  it('fills the frame grid while reusing the original media count', () => {
    const template = TEMPLATES.find(candidate => candidate.id === 'movo.frames.perspective-01')!;
    expect(template.fill).toBeDefined();
    const params = defaults(template) as P;
    const env: Env = { p: 0, n: template.n, asp: 0.8, w: 0.8, h: 0.8, vx: 1, vy: 1, D: 2, mb: template.n, m: template.n, rnd: () => 0, ez: value => value, hold: 0.5 };
    const fill = template.fill!(params, env);
    expect(fill.count).toBe(63);
    expect(template.fill!({ ...params, fill: 'no' }, env).count).toBe(template.n);
  });

  it('produces deterministic finite card poses for every template at canonical phases', () => {
    const phases = [0, 0.25, 0.5, 0.75, 0.99];
    const rnd = (i: number, k = 0) => ((Math.abs(i * 9301 + k * 49297 + 233280) % 233280) / 233280);

    for (const template of TEMPLATES.filter(candidate => candidate.movo)) {
      const params = defaults(template) as P;
      for (const phase of phases) {
        const env: Env = {
          p: phase, n: template.n, asp: 0.8, w: 0.8, h: 0.8, vx: 1.6, vy: 1, D: 2,
          mb: template.n, m: template.n, rnd, ez: value => value, hold: 0.5,
        };
        const first = template.layout(0, params, env);
        const repeated = template.layout(0, params, env);
        expect(first).toEqual(repeated);
        for (let index = 0; index < template.n; index++) {
          const pose = template.layout(index, params, env);
          expect(Object.values(pose).every(value => typeof value !== 'number' || Number.isFinite(value))).toBe(true);
        }
      }
    }
  });
});
