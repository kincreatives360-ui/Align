import type { ControlDef, RangeControl, SegmentedControl } from '../../state/controls';
import type { AnimationState } from '../../state/types';
import type { CategoryInfo, Template } from '../types';
import { movoLayout, type MovoFamily } from './movoLayout';

const seq = (prefix: string, count: number) =>
  Array.from({ length: count }, (_, index) => `${prefix} ${String(index + 1).padStart(2, '0')}`);

const catalog: { family: MovoFamily; names: string[] }[] = [
  { family: 'frames', names: [...seq('Perspective', 5), ...seq('Ticker', 5), ...seq('Grid', 5), 'Zoom 01', ...seq('Organic', 13)] },
  { family: 'orbit', names: [...seq('Pure', 6), ...seq('Carousel', 5), ...seq('Lightroom', 8), ...seq('Bloom', 5)] },
  { family: 'paper', names: [...seq('Paper Ball', 3), ...seq('Paper Carousel', 7)] },
  { family: 'showcase', names: seq('Showcase', 6) },
  { family: 'sliders', names: [...seq('Slider', 12), ...seq('Scale', 7)] },
  { family: 'sphere', names: [...seq('Sphere', 7), ...seq('Brace', 3), ...seq('Generative', 4)] },
  { family: 'spinner', names: [...seq('Spinner', 6), ...seq('Hinge', 5), ...seq('Fan', 3)] },
  { family: 'stack', names: ['Stack 01', 'Stairs 01', 'Arc 01', 'Radial 01', ...seq('Infinite', 4)] },
  { family: 'stickers', names: [...seq('Poster', 6), ...seq('Stickers', 3)] },
  { family: 'twist', names: seq('Twist', 6) },
  { family: 'wheel', names: [...seq('Arc', 3), ...seq('Wheel', 5)] },
];

export const MOVO_CATEGORIES: CategoryInfo[] = catalog.map(({ family }) => ({
  id: `movo-${family}` as CategoryInfo['id'],
  label: `Movo ${family[0].toUpperCase()}${family.slice(1)}`,
}));

function fillGrid(family: MovoFamily, variant: string) {
  if (family !== 'frames' || variant.startsWith('zoom')) return undefined;
  return (p: Record<string, unknown>, e: { n: number; vy: number; h: number }) => {
    if (String(p.fill ?? 'yes') === 'no') return { count: e.n };
    const columns = Math.max(1, Math.round(Number(p.columns) || 6));
    const rawGap = Number(p.gap) || 0;
    const gap = rawGap > 2 ? rawGap / Math.max(1, Number(p.size) || 100) : rawGap;
    const rows = Math.max(
      Math.round(Number(p.rows) || 1),
      Math.ceil((2 * e.vy) / Math.max(0.05, e.h * (1 + Math.min(2, gap)))) + 4,
    );
    return { count: Math.min(columns * rows, 360) };
  };
}

type Profile = { n: number; size: number; duration: number; defaults: Record<string, number | string | boolean>; animation?: Partial<AnimationState> };

const familyDefaults: Record<MovoFamily, Profile> = {
  frames: { n: 18, size: 300, duration: 30, defaults: { gap: 0.16, columns: 6, rows: 6, symmetry: 0, fade: 0, x: 0, y: 0, z: 0, zoom: 100, perspective: 400, curvature: 0.2 } },
  orbit: { n: 18, size: 250, duration: 20, defaults: { gap: 35, diameter: 0, fade: 30, rotation: 0, zoom: 100, perspective: 300, x: 0, y: 0, z: 0, flip: 'no' } },
  paper: { n: 9, size: 300, duration: 30, defaults: { crumple: 0.9, memory: 0, density: 16, sharpness: 1, texture: 0.35, variants: 6, tilt: 0.4, rotation: 0 } },
  showcase: { n: 7, size: 500, duration: 30, defaults: { gap: 1.34, angle: -51, x: 30, y: 0, z: 0, zoom: 100, perspective: 139, shadow: true } },
  sliders: { n: 5, size: 350, duration: 30, defaults: { gap: 0.11, align: 'center', focus: false, zoom: 100 } },
  sphere: { n: 40, size: 100, duration: 30, defaults: { diameter: 700, fade: 0, contrast: 50, roll: 0, zoom: 450, perspective: 2000 } },
  spinner: { n: 6, size: 350, duration: 12, defaults: { contrast: 0, corner: 10, shape: 'squircle', diameter: 70, hinge: 0, fade: 0, rotation: 0, x: 0, y: 0, z: 0, zoom: 85, perspective: 125, offsetX: 0, offsetY: 0, frontface: 'show', backface: 'show', axis: 'horizontal' } },
  stack: { n: 9, size: 20, duration: 30, defaults: { visible: 3, contrast: 49, corner: 20, size: 20, gap: 0 } },
  stickers: { n: 17, size: 50, duration: 30, defaults: { roll: 0, peel: 0, curl: 0.15, amount: 'normal', angle: 'normal', backface: 'image', color: '#ffffff', stroke: 0, spread: 0.42 } },
  twist: { n: 8, size: 75, duration: 14, defaults: { axis: 'vertical', flex: 1 } },
  wheel: { n: 8, size: 500, duration: 30, defaults: { gap: 20, diameter: 2500, zoom: 75 } },
};

const measured: Record<string, Partial<Profile> & { defaults?: Record<string, number | string | boolean> }> = {
  'frames.perspective-01': { n: 18, size: 505, duration: 45, defaults: { gap: 62, columns: 9, rows: 9, corner: 0, shape: 'squircle', symmetry: 0, fade: 0, x: -38, y: -19, z: 17, zoom: 102.5, perspective: 164 } },
  'frames.ticker-01': { n: 18, size: 503, duration: 45, defaults: { gap: 61, rows: 9, x: 0, y: 0, z: 0, zoom: 102.5, perspective: 168, shape: 'squircle', axis: 'vertical', fill: 'yes', symmetry: 0, fade: 0 }, animation: { alternate: true, movement: 'continuous', direction: 'forward', easingCurve: 'linear' } },
  'frames.organic-01': { n: 36, size: 251, duration: 11.75, defaults: { gap: 26, rows: 24, corner: 25, shape: 'squircle', symmetry: 50, x: -5, y: 10, z: 30, curvature: 20, radius: 400, zoom: 175, perspective: 2000, axis: 'horizontal', fill: 'yes', mode: 'organic', surface: 'wrap', backface: 'show' }, animation: { movement: 'random', direction: 'forward', easingCurve: 'glide' } },
  'frames.perspective-02': { n: 18, size: 499, duration: 45, defaults: { gap: 10, columns: 9, corner: 0, shape: 'squircle', symmetry: 0, fade: 0, x: -60, y: 0, z: 0, zoom: 100, perspective: 103, axis: 'vertical', fill: 'yes' }, animation: { alternate: true, movement: 'continuous', direction: 'forward', easingCurve: 'linear' } },
  'frames.perspective-03': { n: 18, size: 219, duration: 45, defaults: { gap: 10, columns: 10, corner: 15, shape: 'squircle', symmetry: 0, fade: 0, x: 50, y: -35, z: -24, zoom: 100, perspective: 97, axis: 'vertical', fill: 'yes' }, animation: { movement: 'cycle', direction: 'forward', easingCurve: 'glide' } },
  'frames.perspective-04': { n: 18, size: 216, duration: 25.5, defaults: { gap: 10, columns: 10, corner: 15, shape: 'squircle', symmetry: 0, fade: 0, x: -52, y: 19, z: 56, zoom: 184.5, perspective: 102, axis: 'vertical', fill: 'yes' }, animation: { movement: 'random', direction: 'forward', easingCurve: 'glide' } },
  'frames.perspective-05': { n: 36, size: 155, duration: 14.25, defaults: { gap: 25, rows: 30, corner: 24, shape: 'squircle', symmetry: 0, fade: 0, x: 0, y: 0, z: 0, zoom: 125, perspective: 1253, axis: 'horizontal', fill: 'yes' }, animation: { alternate: true, movement: 'steps', direction: 'forward', easingCurve: 'glide' } },
  'frames.ticker-02': { n: 18, size: 502, duration: 45, defaults: { gap: 62, columns: 9, corner: 0, shape: 'squircle', symmetry: 0, fade: 0, x: 0, y: 0, z: 0, zoom: 102.5, perspective: 168, axis: 'vertical', fill: 'yes' }, animation: { alternate: true, movement: 'continuous', direction: 'forward', easingCurve: 'linear' } },
  'frames.ticker-03': { n: 18, size: 439, duration: 45, defaults: { gap: 60, columns: 2, corner: 0, shape: 'squircle', symmetry: 0, fade: 0, x: 0, y: 0, z: 0, zoom: 102.5, perspective: 167, axis: 'vertical', fill: 'no' }, animation: { alternate: true, movement: 'continuous', direction: 'forward', easingCurve: 'linear' } },
  'frames.ticker-04': { n: 18, size: 457, duration: 45, defaults: { gap: 59, rows: 2, corner: 0, shape: 'squircle', symmetry: 0, fade: 0, x: 0, y: 0, z: 0, zoom: 102.5, perspective: 168, axis: 'horizontal', fill: 'no' }, animation: { alternate: true, movement: 'continuous', direction: 'forward', easingCurve: 'linear' } },
  'frames.ticker-05': { n: 36, size: 157, duration: 60, defaults: { gap: 15, columns: 9, corner: 0, shape: 'squircle', symmetry: 0, fade: 0, x: 0, y: 0, z: 0, zoom: 102.5, perspective: 169, axis: 'vertical', fill: 'yes' }, animation: { alternate: true, movement: 'cycle', direction: 'forward', easingCurve: 'glide' } },
  'frames.grid-01': { n: 18, size: 501, duration: 45, defaults: { gap: 63, rows: 9, corner: 0, shape: 'squircle', symmetry: 0, fade: 0, x: 0, y: 0, z: 0, zoom: 102.5, perspective: 168, axis: 'horizontal', fill: 'no' }, animation: { movement: 'steps', direction: 'forward', easingCurve: 'glide' } },
  'frames.grid-02': { n: 18, size: 504, duration: 45, defaults: { gap: 60, columns: 9, corner: 0, shape: 'squircle', symmetry: 0, fade: 0, x: 0, y: 0, z: 0, zoom: 102.5, perspective: 166, axis: 'vertical', fill: 'no' }, animation: { movement: 'steps', direction: 'forward', easingCurve: 'glide' } },
  'frames.grid-03': { n: 18, size: 500, duration: 30, defaults: { gap: 58, rows: 9, corner: 0, shape: 'squircle', symmetry: 0, fade: 0, x: 0, y: 0, z: 0, zoom: 102.5, perspective: 171, axis: 'horizontal', fill: 'yes' }, animation: { movement: 'steps', direction: 'forward', easingCurve: 'glide' } },
  'frames.grid-04': { n: 18, size: 498, duration: 30, defaults: { gap: 60, columns: 9, corner: 0, shape: 'squircle', symmetry: 0, fade: 0, x: 0, y: 0, z: 0, zoom: 102.5, perspective: 170, axis: 'vertical', fill: 'yes' }, animation: { movement: 'steps', direction: 'forward', easingCurve: 'glide' } },
  'frames.grid-05': { n: 18, size: 162, duration: 7.88, defaults: { gap: 16, columns: 8, corner: 0, shape: 'squircle', symmetry: 0, fade: 0, x: 0, y: 0, z: 0, zoom: 100, perspective: 0, axis: 'vertical', fill: 'yes' }, animation: { movement: 'cycle', direction: 'forward', easingCurve: 'glide' } },
  'frames.zoom-01': { n: 18, size: 506, duration: 15, defaults: { gap: 57, rows: 9, corner: 0, shape: 'squircle', symmetry: 0, fade: 0, x: 0, y: 0, z: 0, zoom: 102.5, perspective: 168, axis: 'horizontal', fill: 'yes' }, animation: { movement: 'random', direction: 'forward', easingCurve: 'glide' } },
  'frames.organic-02': { n: 36, size: 252, duration: 11.75, defaults: { gap: 24, rows: 24, corner: 25, shape: 'squircle', symmetry: 50, x: -1, y: 8, z: 30, curvature: 39, radius: 400, zoom: 69.5, perspective: 0, axis: 'horizontal', fill: 'yes', mode: 'organic', surface: 'wrap', backface: 'show' }, animation: { movement: 'random', direction: 'forward', easingCurve: 'glide' } },
  'frames.organic-03': { n: 36, size: 253, duration: 11.75, defaults: { gap: 27, rows: 24, corner: 25, shape: 'squircle', symmetry: 50, x: 1, y: 5, z: 30, curvature: 39, radius: 400, zoom: 50, perspective: 0, axis: 'horizontal', fill: 'yes', mode: 'organic', surface: 'wrap', backface: 'show' }, animation: { movement: 'steps', direction: 'forward', easingCurve: 'glide' } },
  'frames.organic-04': { n: 36, size: 249, duration: 11.75, defaults: { gap: 23, rows: 24, corner: 25, shape: 'squircle', symmetry: 50, x: -30, y: 27, z: 30, depth: 0.05, frequency: 1, waveSpeed: 0.75, orbit: 100, zoom: 189, perspective: 0, axis: 'horizontal', fill: 'yes', mode: 'wave', surface: 'wrap', backface: 'show' }, animation: { movement: 'random', direction: 'forward', easingCurve: 'glide' } },
  'frames.organic-05': { n: 36, size: 248, duration: 11.75, defaults: { gap: 28, rows: 24, corner: 25, shape: 'squircle', symmetry: 50, x: 0, y: 0, z: 0, depth: 0.05, frequency: 1, waveSpeed: 0.75, orbit: 100, zoom: 189, perspective: 0, axis: 'horizontal', fill: 'yes', mode: 'wave', surface: 'wrap', backface: 'show' }, animation: { movement: 'random', direction: 'forward', easingCurve: 'glide' } },
  'frames.organic-06': { n: 36, size: 254, duration: 11.75, defaults: { gap: 22, rows: 24, corner: 25, shape: 'squircle', symmetry: 50, x: 0, y: 0, z: 0, depth: 0.105, frequency: 1, waveSpeed: 0.75, orbit: 100, zoom: 189, perspective: 0, axis: 'horizontal', fill: 'yes', mode: 'wave', surface: 'wrap', backface: 'show' }, animation: { movement: 'steps', direction: 'forward', easingCurve: 'glide' } },
  'frames.organic-07': { n: 36, size: 81, duration: 30.25, defaults: { gap: 24, rows: 24, corner: 25, shape: 'squircle', symmetry: 50, x: 0, y: 0, z: 0, depth: 0.105, frequency: 1, waveSpeed: 0.75, orbit: 100, zoom: 189, perspective: 0, axis: 'horizontal', fill: 'yes', mode: 'wave', surface: 'wrap', backface: 'show' }, animation: { movement: 'random', direction: 'forward', easingCurve: 'glide' } },
  'frames.organic-08': { n: 36, size: 83, duration: 22.75, defaults: { gap: 27, rows: 24, corner: 25, shape: 'squircle', symmetry: 50, x: -60, y: 15, z: 60, depth: 0.075, frequency: 1, waveSpeed: 0.5, orbit: 100, zoom: 189, perspective: 0, axis: 'horizontal', fill: 'yes', mode: 'wave', surface: 'wrap', backface: 'show' }, animation: { movement: 'random', direction: 'forward', easingCurve: 'glide' } },
  'frames.organic-09': { n: 36, size: 82, duration: 22.75, defaults: { gap: 23, rows: 24, corner: 25, shape: 'squircle', symmetry: 50, x: -60, y: 15, z: 60, depth: 0.075, frequency: 1, waveSpeed: 0.5, orbit: 100, zoom: 189, perspective: 0, axis: 'horizontal', fill: 'yes', mode: 'wave', surface: 'flat', backface: 'show', ripple: 'wave', rippleAxis: 'vertical' }, animation: { movement: 'random', direction: 'forward', easingCurve: 'glide' } },
  'frames.organic-10': { n: 36, size: 80, duration: 22.75, defaults: { gap: 26, rows: 24, corner: 25, shape: 'squircle', symmetry: 50, x: 0, y: 30, z: 0, curvature: -100, radius: 400, zoom: 96.5, perspective: 403, axis: 'horizontal', fill: 'yes', mode: 'organic', surface: 'wrap', backface: 'show' }, animation: { movement: 'random', direction: 'forward', easingCurve: 'glide' } },
  'frames.organic-11': { n: 18, size: 152, duration: 45, defaults: { gap: 11, columns: 9, corner: 0, shape: 'squircle', symmetry: 0, fade: 0, x: 0, y: 0, z: 0, depth: 0.105, frequency: 1, waveSpeed: 0.75, orbit: 0, zoom: 102.5, perspective: 168, axis: 'vertical', fill: 'yes', mode: 'wave', surface: 'wrap', backface: 'hide', ripple: 'ripple' }, animation: { alternate: true, movement: 'continuous', direction: 'forward', easingCurve: 'linear' } },
  'frames.organic-12': { n: 18, size: 149, duration: 45, defaults: { gap: 9, columns: 9, corner: 0, shape: 'squircle', symmetry: 0, fade: 0, x: 0, y: 0, z: 0, depth: 0.105, frequency: 1, waveSpeed: 0.75, orbit: 0, zoom: 102.5, perspective: 168, axis: 'vertical', fill: 'yes', mode: 'wave', surface: 'wrap', backface: 'hide', ripple: 'wave', rippleAxis: 'horizontal' }, animation: { alternate: true, movement: 'continuous', direction: 'forward', easingCurve: 'linear' } },
  'frames.organic-13': { n: 36, size: 154, duration: 14.25, defaults: { gap: 25, rows: 30, corner: 24, shape: 'squircle', symmetry: 0, fade: 0, x: 0, y: 0, z: 0, depth: 0.05, frequency: 1, waveSpeed: 0.75, orbit: 0, zoom: 125, perspective: 1247, axis: 'horizontal', fill: 'yes', mode: 'wave', surface: 'flat', backface: 'hide', ripple: 'ripple' }, animation: { alternate: true, movement: 'steps', direction: 'forward', easingCurve: 'glide' } },
  'orbit.pure-01': { n: 18, duration: 20, defaults: { gap: 35, diameter: 0, contrast: 0, corner: 10, shape: 'squircle', fade: 30, fadeMode: 'solid', rotation: 0, zoom: 100, perspective: 300, offsetX: 0, offsetY: 0, x: -10, y: -10, z: 50, surface: 'wrap', face: 'cover', frontface: 'show', backface: 'show' } },
  'orbit.pure-02': { n: 6, duration: 20, defaults: { contrast: 0, corner: 10, shape: 'squircle', surface: 'wrap', face: 'cover', rotation: 0, flip: 'no', gap: 15, diameter: 0, fade: 15, fadeMode: 'solid', frontface: 'show', backface: 'show', x: -10, y: -10, z: 50, zoom: 75, perspective: 500, offsetX: 0, offsetY: 0 }, animation: { direction: 'reverse', easingCurve: 'linear' } },
  'orbit.pure-03': { n: 9, duration: 18, defaults: { contrast: 0, corner: 10, shape: 'squircle', surface: 'wrap', face: 'cover', rotation: 0, flip: 'no', gap: 15, diameter: 0, fade: 15, fadeMode: 'solid', frontface: 'show', backface: 'show', x: -7, y: 0, z: 0, zoom: 75, perspective: 500, offsetX: 0, offsetY: 4 }, animation: { direction: 'reverse', easingCurve: 'glide' } },
  'orbit.pure-04': { n: 18, duration: 36, defaults: { contrast: 0, corner: 10, shape: 'squircle', surface: 'wrap', face: 'cover', rotation: 0, flip: 'no', gap: 15, diameter: 0, fade: 15, fadeMode: 'solid', frontface: 'show', backface: 'show', x: 0, y: 0, z: 0, zoom: 100, perspective: 500, offsetX: 0, offsetY: 0 }, animation: { direction: 'reverse', easingCurve: 'natural' } },
  'orbit.pure-05': { n: 12, duration: 36, defaults: { contrast: 0, corner: 10, shape: 'squircle', surface: 'wrap', face: 'cover', rotation: 0, flip: 'no', gap: 15, diameter: 120, fade: 15, fadeMode: 'solid', frontface: 'show', backface: 'show', x: 0, y: 0, z: 0, zoom: 100, perspective: 500, offsetX: 0, offsetY: 0 }, animation: { direction: 'reverse', easingCurve: 'natural' } },
  'orbit.pure-06': { n: 18, duration: 36, defaults: { contrast: 0, corner: 0, shape: 'normal', surface: 'wrap', face: 'cover', rotation: 90, flip: 'no', gap: 0, diameter: 120, fade: 15, fadeMode: 'solid', frontface: 'show', backface: 'show', x: 0, y: 0, z: -90, zoom: 65, perspective: 300, offsetX: 0, offsetY: 0 }, animation: { direction: 'forward', easingCurve: 'linear' } },
  'orbit.carousel-01': { n: 18, duration: 20, defaults: { contrast: 0, corner: 10, shape: 'squircle', surface: 'flat', face: 'billboard', rotation: 0, flip: 'no', gap: 35, diameter: 0, bloom: 0, fade: 30, fadeMode: 'solid', frontface: 'show', backface: 'show', x: -10, y: -10, z: 50, zoom: 100, perspective: 300, offsetX: 0, offsetY: 0 }, animation: { direction: 'reverse', easingCurve: 'linear' } },
  'orbit.carousel-02': { n: 9, duration: 20, defaults: { contrast: 0, corner: 10, shape: 'squircle', surface: 'flat', face: 'billboard', rotation: 0, flip: 'no', gap: 15, diameter: 0, fade: 15, fadeMode: 'solid', frontface: 'show', backface: 'show', x: -10, y: -10, z: 50, zoom: 75, perspective: 500, offsetX: 0, offsetY: 0 }, animation: { direction: 'reverse', easingCurve: 'linear' } },
  'orbit.carousel-03': { n: 6, duration: 11.25, defaults: { contrast: 50, corner: 10, shape: 'squircle', surface: 'flat', face: 'billboard', rotation: 0, flip: 'no', gap: 15, diameter: 0, fade: 15, fadeMode: 'solid', frontface: 'show', backface: 'show', x: 0, y: 0, z: 56, zoom: 50, perspective: 500, offsetX: 0, offsetY: 0 }, animation: { direction: 'reverse', easingCurve: 'natural' } },
  'orbit.carousel-04': { n: 20, duration: 25, defaults: { contrast: 200, corner: 10, shape: 'squircle', surface: 'flat', face: 'billboard', rotation: 0, flip: 'no', gap: -50, diameter: 0, fade: 15, fadeMode: 'solid', frontface: 'show', backface: 'show', x: 0, y: 0, z: 90, zoom: 41, perspective: 740, offsetX: 0, offsetY: 0 }, animation: { direction: 'reverse', easingCurve: 'natural' } },
  'orbit.carousel-05': { n: 6, duration: 7.5, defaults: { contrast: 200, corner: 10, shape: 'squircle', surface: 'flat', face: 'billboard', rotation: 0, flip: 'no', gap: -15, diameter: 0, fade: 15, fadeMode: 'solid', frontface: 'show', backface: 'show', x: 0, y: 0, z: 0, zoom: 25, perspective: 0, offsetX: 0, offsetY: 0 }, animation: { direction: 'reverse', easingCurve: 'natural' } },
  'paper.paper-ball-01': { n: 9, duration: 18, defaults: { crumple: 0.9, memory: 0, density: 16, sharpness: 1, texture: 0.35, variants: 6, tilt: 0.4, rotation: 0, zoom: 125, perspective: 2000 } },
  'paper.paper-ball-02': { n: 9, duration: 18, defaults: { crumple: 0.9, memory: 0, density: 16, sharpness: 1, texture: 0.35, variants: 6, tilt: 1, rotation: -5, zoom: 125, perspective: 2000 } },
  'paper.paper-ball-03': { n: 9, duration: 18, defaults: { crumple: 0.9, memory: 0, density: 16, sharpness: 1, texture: 0.35, variants: 6, tilt: 0.4, rotation: 0, zoom: 125, perspective: 2000 } },
  'paper.paper-carousel-01': { n: 9, duration: 13.5, defaults: { visible: 5, corner: 0, crumple: 0.2, memory: 0, density: 15, sharpness: 0.85, texture: 0.2, variants: 6, gap: 15, tilt: 1, roll: 0.25, rotation: 0, x: 0, y: 0, z: 0, zoom: 85, perspective: 990, offsetX: 0, offsetY: 0, lightAngle: -30, distance: 1, blur: 30, opacity: 15 } },
  'paper.paper-carousel-02': { n: 9, duration: 13.5, defaults: { visible: 5, corner: 0, crumple: 0.29, memory: 0.15, density: 3, sharpness: 0.85, texture: 0.2, variants: 6, gap: 15, tilt: 1, roll: 0.27, rotation: 10, x: 0, y: 0, z: 0, zoom: 85, perspective: 990, offsetX: 0, offsetY: 0, lightAngle: -30, distance: 1, blur: 30, opacity: 15 } },
  'paper.paper-carousel-03': { n: 9, duration: 13.5, defaults: { visible: 11, corner: 0, crumple: 0.2, memory: 0, density: 15, sharpness: 0.85, texture: 0.2, variants: 6, gap: 25, tilt: 0, roll: 0.65, rotation: 0, x: 0, y: 0, z: 0, zoom: 40, perspective: 500, offsetX: 0, offsetY: 0, lightAngle: -30, distance: 1, blur: 30, opacity: 15 } },
  'paper.paper-carousel-04': { n: 9, duration: 13.5, defaults: { visible: 11, corner: 0, crumple: 0.2, memory: 0, density: 15, sharpness: 1, texture: 0.2, variants: 6, gap: 15, tilt: 1, roll: 0.25, rotation: 10, x: 0, y: 0, z: 0, zoom: 40, perspective: 100, offsetX: 0, offsetY: 0, lightAngle: -30, distance: 1, blur: 30, opacity: 15 } },
  'paper.paper-carousel-05': { n: 9, duration: 13.5, defaults: { visible: 3, corner: 0, crumple: 0.73, memory: 0, density: 15, sharpness: 1, texture: 0.35, variants: 6, gap: 15, tilt: 1, roll: 0.25, rotation: 10, x: 0, y: 0, z: 0, zoom: 100, perspective: 100, offsetX: 0, offsetY: 0, lightAngle: -30, distance: 1, blur: 30, opacity: 15 } },
  'paper.paper-carousel-06': { n: 9, duration: 13.5, defaults: { visible: 3, corner: 0, crumple: 0.73, memory: 0, density: 15, sharpness: 1, texture: 0.35, variants: 6, gap: 15, tilt: 1, roll: 0.25, rotation: 10, x: 0, y: 0, z: 0, zoom: 100, perspective: 100, offsetX: 0, offsetY: 0, lightAngle: -30, distance: 1, blur: 30, opacity: 15 } },
  'paper.paper-carousel-07': { n: 9, duration: 13.5, defaults: { visible: 11, corner: 0, crumple: 0.2, memory: 0, density: 15, sharpness: 1, texture: 0.2, variants: 6, gap: 15, tilt: 1, roll: 0.25, rotation: 10, x: -6, y: 10, z: 33, zoom: 87, perspective: 1090, offsetX: 0, offsetY: 0 } },
  'sphere.sphere-01': { n: 40, size: 81, duration: 30, defaults: { contrast: 50, corner: 10, roll: 0, diameter: 640, fade: 0, zoom: 650, perspective: 500, face: 'billboard', frontface: 'show', backface: 'show' } },
  'sphere.sphere-02': { n: 40, size: 81, duration: 30, defaults: { contrast: 50, corner: 10, roll: 0, diameter: 640, fade: 0, zoom: 650, perspective: 500, face: 'billboard', frontface: 'show', backface: 'show' } },
  'sphere.sphere-03': { n: 100, size: 81, duration: 30, defaults: { contrast: 50, corner: 10, roll: 0, diameter: 1320, fade: 0, zoom: 650, perspective: 500, face: 'billboard', frontface: 'show', backface: 'show' } },
  'sphere.sphere-04': { n: 50, size: 219, duration: 12, defaults: { contrast: 50, corner: 10, roll: 60, diameter: 1560, fade: 0, zoom: 23, perspective: 2000, face: 'billboard', frontface: 'show', backface: 'show' } },
  'sphere.sphere-05': { n: 50, size: 219, duration: 12, defaults: { contrast: 50, corner: 10, roll: 60, diameter: 1560, fade: 0, zoom: 23, perspective: 2000, face: 'billboard', frontface: 'show', backface: 'show' } },
  'sphere.sphere-06': { n: 100, size: 100, duration: 15, defaults: { contrast: 50, corner: 10, roll: 0, diameter: 680, fade: 0, zoom: 700, perspective: 2000, face: 'billboard', frontface: 'show', backface: 'show' } },
  'sphere.sphere-07': { n: 100, size: 100, duration: 15, defaults: { contrast: 50, corner: 10, roll: 0, diameter: 680, fade: 0, zoom: 700, perspective: 2000, face: 'billboard', frontface: 'show', backface: 'show' } },
  'sphere.brace-01': { n: 40, size: 81, duration: 30, defaults: { contrast: 50, corner: 10, roll: 0, diameter: 640, fade: 0, zoom: 650, perspective: 500, face: 'cover', frontface: 'show', backface: 'show' } },
  'sphere.brace-02': { n: 40, size: 81, duration: 30, defaults: { contrast: 50, corner: 10, roll: 0, diameter: 640, fade: 0, zoom: 650, perspective: 500, face: 'cover', frontface: 'show', backface: 'show' } },
  'sphere.brace-03': { n: 40, size: 500, duration: 30, defaults: { contrast: 10, corner: 10, roll: 0, diameter: 1220, fade: 0, zoom: 700, perspective: 700, face: 'cover', frontface: 'hide', backface: 'show' } },
  'sphere.generative-02': { n: 100, size: 100, duration: 9, defaults: { contrast: 150, corner: 10, roll: 0, diameter: 700, fade: 0, zoom: 450, perspective: 2000, face: 'billboard' } },
  'sphere.generative-03': { n: 100, size: 100, duration: 15, defaults: { contrast: 150, corner: 10, roll: 0, diameter: 700, fade: 0, zoom: 450, perspective: 2000, face: 'billboard' } },
  'sphere.generative-04': { n: 100, size: 100, duration: 10, defaults: { contrast: 150, corner: 10, roll: 0, diameter: 700, fade: 0, zoom: 450, perspective: 2000, face: 'billboard' } },
  'showcase.showcase-01': { n: 7, size: 702, duration: 9.45, defaults: { gap: 134, corner: 10, angle: -51, x: 30, y: 0, z: 0, zoom: 100, perspective: 139, offsetX: 0, offsetY: 15, spread: 0, blur: 100, opacity: 25 }, animation: { direction: 'reverse', easingCurve: 'natural' } },
  'showcase.showcase-02': { n: 5, size: 829, duration: 6.25, defaults: { gap: 160, corner: 10, x: 30, y: 0, z: 0, zoom: 100, perspective: 139, offsetX: 0, offsetY: 15, spread: 0, blur: 100, opacity: 25 }, animation: { direction: 'reverse', easingCurve: 'natural' } },
  'showcase.showcase-03': { n: 6, size: 379, duration: 7.8, defaults: { gap: 160, corner: 10, x: 30, y: 0, z: 0, zoom: 273, perspective: 139, offsetX: 0, offsetY: 15, spread: 0, blur: 100, opacity: 25 }, animation: { direction: 'reverse', easingCurve: 'natural' } },
  'showcase.showcase-04': { n: 6, size: 379, duration: 7.8, defaults: { gap: 160, corner: 10, x: 30, y: 0, z: 0, zoom: 273, perspective: 139, offsetX: 0, offsetY: 15, spread: 0, blur: 100, opacity: 25 }, animation: { direction: 'reverse', easingCurve: 'natural' } },
  'showcase.showcase-05': { n: 6, size: 379, duration: 7.8, defaults: { gap: 160, corner: 10, x: 30, y: -30, z: 0, zoom: 273, perspective: 139, offsetX: 0, offsetY: 15, spread: 0, blur: 100, opacity: 25 }, animation: { direction: 'forward', easingCurve: 'natural' } },
  'showcase.showcase-06': { n: 6, size: 379, duration: 7.8, defaults: { gap: 160, corner: 10, x: 30, y: -30, z: 0, zoom: 221, perspective: 915, offsetX: 0, offsetY: 15, spread: 0, blur: 100, opacity: 25 }, animation: { direction: 'forward', easingCurve: 'natural' } },
  'sliders.slider-01': { n: 5, size: 350, duration: 13, defaults: { gap: 11, corner: 10, align: 'center', focus: false, zoom: 100, offsetX: 0, offsetY: 0 } },
  'sliders.slider-02': { n: 5, size: 350, duration: 13, defaults: { gap: 18, corner: 10, align: 'center', focus: false, zoom: 100, offsetX: 0, offsetY: 0 }, animation: { direction: 'reverse', easingCurve: 'natural' } },
  'sliders.slider-03': { n: 5, size: 350, duration: 13, defaults: { gap: 82, corner: 10, align: 'center', focus: false, zoom: 100, offsetX: 0, offsetY: 0 }, animation: { direction: 'reverse', easingCurve: 'natural' } },
  'sliders.slider-04': { n: 5, size: 350, duration: 13, defaults: { gap: 89, corner: 10, align: 'center', focus: false, zoom: 100, offsetX: 0, offsetY: 0 }, animation: { direction: 'reverse', easingCurve: 'natural' } },
  'sliders.slider-05': { n: 5, size: 350, duration: 13, defaults: { gap: 30, contrast: 10, corner: 10, align: 'center', focus: false, zoom: 100, offsetX: 0, offsetY: 0 } },
  'sliders.slider-06': { n: 5, size: 350, duration: 13, defaults: { gap: 35, contrast: 10, corner: 10, align: 'center', focus: false, zoom: 100, offsetX: 0, offsetY: 0 }, animation: { direction: 'reverse', easingCurve: 'natural' } },
  'sliders.slider-07': { n: 5, size: 350, duration: 13, defaults: { gap: 11, corner: 10, align: 'center', focus: false, zoom: 100, offsetX: 0, offsetY: 0 }, animation: { direction: 'reverse', easingCurve: 'linear' } },
  'sliders.slider-08': { n: 5, size: 350, duration: 13, defaults: { gap: 18, corner: 10, align: 'center', focus: false, zoom: 100, offsetX: 0, offsetY: 0 }, animation: { direction: 'reverse', easingCurve: 'linear' } },
  'sliders.slider-09': { n: 5, size: 350, duration: 13, defaults: { gap: 11, corner: 10, align: 'center', focus: false, zoom: 100, offsetX: 0, offsetY: 0 }, animation: { direction: 'reverse', easingCurve: 'natural' } },
  'sliders.slider-10': { n: 5, size: 350, duration: 13, defaults: { gap: 18, corner: 10, align: 'center', focus: false, zoom: 100, offsetX: 0, offsetY: 0 }, animation: { direction: 'reverse', easingCurve: 'natural' } },
  'sliders.slider-11': { n: 9, size: 500, duration: 13.41, defaults: { gap: -85, contrast: 35, corner: 10, align: 'center', focus: false, zoom: 50, offsetX: 0, offsetY: 0 }, animation: { direction: 'reverse', easingCurve: 'glide' } },
  'sliders.slider-12': { n: 9, size: 500, duration: 13.41, defaults: { gap: -85, contrast: 35, corner: 10, align: 'center', focus: false, zoom: 50, offsetX: 0, offsetY: 0 }, animation: { direction: 'forward', easingCurve: 'glide' } },
  ...Object.fromEntries(Array.from({ length: 7 }, (_, index) => [`sliders.scale-${String(index + 1).padStart(2, '0')}`, {
    n: 9, size: 175, duration: 23.4,
    defaults: { gap: 0, contrast: 50, corner: 0, align: index >= 5 ? 'end' : index === 2 ? 'start' : 'center', focus: false, zoom: 100, offsetX: 0, offsetY: 0 },
    animation: { direction: index >= 5 ? 'forward' as const : 'reverse' as const, easingCurve: 'natural' },
  }])) as Record<string, Partial<Profile>>,
  'spinner.spinner-02': { n: 6, duration: 12, defaults: { contrast: 0, corner: 10, shape: 'squircle', diameter: 70, hinge: 0, fade: 0, x: 0, y: 0, z: 0, zoom: 85, perspective: 125, offsetX: 0, offsetY: 0, axis: 'horizontal', frontface: 'show', backface: 'show' } },
  'spinner.spinner-03': { n: 32, duration: 64, defaults: { contrast: 0, corner: 10, shape: 'squircle', diameter: 500, hinge: 0, fade: 0, x: -60, y: 60, z: 90, zoom: 50, perspective: 1500, offsetX: 0, offsetY: 0, axis: 'vertical', frontface: 'show', backface: 'show' } },
  'spinner.spinner-04': { n: 18, duration: 36, defaults: { contrast: 0, corner: 10, shape: 'squircle', diameter: 70, hinge: 0, fade: 0, x: -18, y: -4, z: 0, zoom: 85, perspective: 840, offsetX: 0, offsetY: 7, axis: 'vertical', frontface: 'show', backface: 'show' } },
  'spinner.spinner-05': { n: 32, duration: 64, defaults: { contrast: 0, corner: 10, shape: 'squircle', diameter: 70, hinge: 0, fade: 0, x: 0, y: 0, z: 0, zoom: 85, perspective: 1000, offsetX: 0, offsetY: 0, axis: 'horizontal', frontface: 'show', backface: 'show' } },
  'spinner.spinner-06': { n: 40, duration: 80, defaults: { contrast: 0, corner: 10, shape: 'squircle', diameter: 1000, hinge: 0, fade: 0, x: 20, y: 0, z: 0, zoom: 39, perspective: 125, offsetX: 0, offsetY: 0, axis: 'vertical', frontface: 'show', backface: 'show' } },
  'spinner.hinge-01': { n: 9, duration: 12, defaults: { contrast: 0, corner: 10, shape: 'squircle', diameter: 70, hinge: 282, fade: 0, x: -45, y: -45, z: 0, zoom: 75, perspective: 125, offsetX: 0, offsetY: 0, axis: 'horizontal', frontface: 'show', backface: 'show' } },
  'spinner.hinge-02': { n: 9, duration: 12, defaults: { contrast: 0, corner: 10, shape: 'squircle', diameter: 70, hinge: 282, fade: 0, x: -45, y: 0, z: 0, zoom: 75, perspective: 125, offsetX: 0, offsetY: 0, axis: 'horizontal', frontface: 'show', backface: 'show' } },
  'spinner.hinge-03': { n: 9, duration: 12, defaults: { contrast: 0, corner: 10, shape: 'squircle', diameter: 70, hinge: 282, fade: 0, x: 0, y: -30, z: 0, zoom: 75, perspective: 125, offsetX: 0, offsetY: 0, axis: 'horizontal', frontface: 'show', backface: 'show' } },
  'spinner.hinge-04': { n: 12, duration: 12, defaults: { contrast: 0, corner: 10, shape: 'squircle', diameter: 70, hinge: 282, fade: 0, x: 0, y: -15, z: 0, zoom: 75, perspective: 1345, offsetX: -5, offsetY: 0, axis: 'horizontal', frontface: 'show', backface: 'show' } },
  'spinner.hinge-05': { n: 12, duration: 15, defaults: { contrast: 0, corner: 10, shape: 'squircle', diameter: 70, hinge: 280, fade: 0, x: -115, y: -35, z: -15, zoom: 75, perspective: 1000, offsetX: 0, offsetY: 0, axis: 'horizontal', frontface: 'show', backface: 'show', flex: 50, taper: 100, mass: 100, softness: 0 } },
  'spinner.fan-01': { n: 12, duration: 24, defaults: { contrast: 0, corner: 10, shape: 'squircle', rotation: 180, diameter: 70, hinge: 75, fade: 0, x: 0, y: -60, z: -180, zoom: 125, perspective: 250, offsetX: -16, offsetY: 0, axis: 'vertical', frontface: 'show', backface: 'hide' } },
  'spinner.fan-02': { n: 6, duration: 12, defaults: { contrast: 0, corner: 10, shape: 'squircle', rotation: 0, diameter: 50, hinge: 0, fade: 0, x: 0, y: 0, z: 0, zoom: 180, perspective: 150, offsetX: 0, offsetY: 34, axis: 'horizontal', frontface: 'show', backface: 'show' } },
  'spinner.fan-03': { n: 9, duration: 18, defaults: { contrast: 0, corner: 10, shape: 'squircle', rotation: 0, diameter: 440, hinge: 0, fade: 13, x: -26, y: 120, z: 0, zoom: 127, perspective: 1000, offsetX: 34, offsetY: 5, axis: 'vertical', frontface: 'show', backface: 'hide' } },
  'sphere.generative-01': { n: 100, size: 100, duration: 30, defaults: { contrast: 150, corner: 10, diameter: 700, fade: 0, zoom: 450, perspective: 2000 } },
  'spinner.spinner-01': { n: 6, duration: 12, defaults: { contrast: 0, corner: 10, shape: 'squircle', diameter: 70, hinge: 0, fade: 0, rotation: 0, x: 0, y: 0, z: 0, zoom: 85, perspective: 125, offsetX: 0, offsetY: 0, frontface: 'show', backface: 'show', axis: 'horizontal' } },
  'stack.stack-01': { n: 9, duration: 13.5, defaults: { visible: 3, size: 20, contrast: 49, corner: 20, gap: 100, horizontal: 0, vertical: 15, fade: 0, spread: 0, x: 0, y: 0, z: 0, zoom: 100, perspective: 100, offsetX: 0, offsetY: 0, face: 'cover', align: 'center' } },
  'stack.stairs-01': { n: 9, duration: 13.5, defaults: { visible: 5, size: 20, contrast: 0, corner: 20, gap: 30, horizontal: 0, vertical: 22, fade: 0, spread: -52, direction: 0, amplitude: 90, x: 0, y: 0, z: 0, zoom: 100, perspective: 100, offsetX: 0, offsetY: 0, face: 'cover', align: 'center', distribution: 'radial' } },
  'stack.arc-01': { n: 9, duration: 13.5, defaults: { visible: 5, size: 20, contrast: 0, corner: 20, gap: 10, horizontal: 0, vertical: 0, fade: 0, spread: 30, direction: 40, amplitude: 95, x: 0, y: 0, z: 0, zoom: 100, perspective: 100, offsetX: 0, offsetY: 0, face: 'cover', align: 'center', distribution: 'flat' } },
  'stack.radial-01': { n: 10, duration: 2.5, defaults: { visible: 10, size: 20, contrast: 0, corner: 0, gap: 10, horizontal: 0, vertical: 0, fade: 0, spread: 120, direction: 0, amplitude: 0, x: 0, y: 0, z: 0, zoom: 100, perspective: 0, offsetX: 0, offsetY: 0, face: 'cover', align: 'center', distribution: 'flat' } },
  'stack.infinite-01': { n: 10, duration: 12.5, defaults: { visible: 10, size: 20, contrast: 20, corner: 0, gap: 60, horizontal: 0, vertical: 35, fade: 0, spread: 0, x: 30, y: 0, z: 0, zoom: 100, perspective: 600, offsetX: 0, offsetY: 0, face: 'cover', align: 'center', distribution: 'composition' } },
  'stack.infinite-02': { n: 10, duration: 12.5, defaults: { visible: 10, size: 20, contrast: 20, corner: 0, gap: 200, horizontal: 0, vertical: 35, fade: 0, spread: 0, x: 15, y: 0, z: 0, zoom: 100, perspective: 600, offsetX: 0, offsetY: 0, face: 'cover', align: 'center', distribution: 'composition' } },
  'stack.infinite-03': { n: 10, duration: 12.5, defaults: { visible: 10, size: 20, contrast: 20, corner: 0, gap: 127, horizontal: 0, vertical: 0, fade: 0, spread: 0, x: -38, y: -15, z: 0, zoom: 100, perspective: 893, offsetX: 0, offsetY: 0, face: 'cover', align: 'center', distribution: 'composition' } },
  'stack.infinite-04': { n: 10, duration: 12.5, defaults: { visible: 10, size: 20, contrast: 20, corner: 0, gap: 130, horizontal: 0, vertical: 0, fade: 0, spread: 0, x: -12, y: -30, z: 0, zoom: 100, perspective: 875, offsetX: 0, offsetY: 0, face: 'cover', align: 'center', distribution: 'composition' } },
  'stickers.poster-01': { n: 8, size: 150, duration: 19, defaults: { corner: 0, roll: 0, peel: 50, curl: 30, spread: 0, angle: 'normal', amount: 'normal', backface: 'image', stroke: 0 } },
  'stickers.poster-02': { n: 8, size: 150, duration: 19, defaults: { corner: 0, roll: 0, peel: 310, curl: 30, spread: 0, angle: 'normal', amount: 'normal', backface: 'image', stroke: 0 } },
  'stickers.poster-03': { n: 8, size: 150, duration: 19, defaults: { corner: 0, roll: 0, peel: 310, curl: 15, spread: 0, angle: 'random', amount: 'normal', backface: 'image', stroke: 0 } },
  'stickers.poster-04': { n: 9, size: 150, duration: 13, defaults: { corner: 0, roll: 0, peel: 270, curl: 15, spread: 0, angle: 'normal', amount: 'normal', backface: 'image', stroke: 0 } },
  'stickers.poster-05': { n: 9, size: 150, duration: 13, defaults: { corner: 0, roll: 0, peel: 0, curl: 15, spread: 0, angle: 'normal', amount: 'normal', backface: 'image', stroke: 0 } },
  'stickers.poster-06': { n: 8, size: 150, duration: 20, defaults: { corner: 0, roll: 20, peel: 310, curl: 15, spread: 31, angle: 'random', amount: 'normal', backface: 'image', stroke: 0 } },
  'stickers.stickers-01': { n: 17, size: 50, duration: 36, defaults: { roll: 90, corner: 20, curl: 15, spread: 42, peel: 0, angle: 'random', amount: 'random', backface: 'sticker', stroke: 0 } },
  'stickers.stickers-02': { n: 1, size: 100, duration: 0, defaults: { roll: 0, corner: 20, curl: 15, spread: 0, peel: 50, angle: 'normal', amount: 'normal', backface: 'sticker', stroke: 0 } },
  'stickers.stickers-03': { n: 9, size: 100, duration: 0, defaults: { roll: 21, corner: 20, curl: 15, spread: 37, peel: 50, angle: 'random', amount: 'normal', backface: 'sticker', stroke: 0 } },
  'twist.twist-01': { n: 8, size: 75, duration: 14, defaults: { axis: 'vertical', flex: 100 } },
  'twist.twist-02': { n: 8, size: 75, duration: 14, defaults: { corner: 0, flex: 100, x: 0, y: 0, z: 0, zoom: 50, perspective: 1500, offsetX: 0, offsetY: 0, axis: 'horizontal' } },
  'twist.twist-03': { n: 8, size: 90, duration: 10, defaults: { corner: 0, flex: 100, gap: 20, angle: 0, x: 0, y: 0, z: 0, zoom: 25, perspective: 2000, offsetX: 0, offsetY: 0, axis: 'vertical' }, animation: { direction: 'forward', easingCurve: 'natural' } },
  'twist.twist-04': { n: 8, size: 90, duration: 10, defaults: { corner: 0, flex: 75, gap: 20, angle: 90, x: 0, y: 0, z: 0, zoom: 25, perspective: 2000, offsetX: 0, offsetY: 0, axis: 'horizontal' }, animation: { direction: 'forward', easingCurve: 'natural' } },
  'twist.twist-05': { n: 8, size: 90, duration: 10, defaults: { corner: 0, flex: 75, gap: 20, angle: 0, x: 0, y: 0, z: 0, zoom: 25, perspective: 2000, offsetX: 0, offsetY: 0, axis: 'horizontal' }, animation: { direction: 'forward', easingCurve: 'natural' } },
  'twist.twist-06': { n: 8, size: 90, duration: 10, defaults: { corner: 0, flex: 75, gap: 20, angle: 0, x: 0, y: -30, z: 0, zoom: 25, perspective: 2000, offsetX: 6, offsetY: 0, axis: 'vertical' }, animation: { direction: 'forward', easingCurve: 'natural' } },
  'wheel.arc-01': { n: 8, size: 500, duration: 4.2, defaults: { gap: 20, diameter: 2500, zoom: 75 } },
  'wheel.wheel-01': { n: 20, size: 75, duration: 20, defaults: { contrast: 0, corner: 10, gap: 0, diameter: 700, ellipticity: 0, zoom: 100, offsetX: 0, offsetY: 15, spread: 0, blur: 200, opacity: 15, face: 'radial' } },
  'wheel.wheel-02': { n: 24, size: 60, duration: 12, defaults: { contrast: 0, corner: 10, gap: 200, diameter: 400, ellipticity: 0, zoom: 100, offsetX: 0, offsetY: 15, spread: 0, blur: 200, opacity: 15, face: 'billboard' } },
  'wheel.wheel-03': { n: 12, size: 170, duration: 12, defaults: { contrast: 0, corner: 10, gap: 0, diameter: 400, ellipticity: 0, zoom: 100, offsetX: 0, offsetY: 15, spread: 0, blur: 200, opacity: 15, face: 'billboard' } },
  'wheel.wheel-04': { n: 10, size: 170, duration: 10, defaults: { contrast: 0, corner: 10, gap: 38, diameter: 340, ellipticity: 0, zoom: 100, offsetX: 0, offsetY: 15, spread: 0, blur: 200, opacity: 15, face: 'radial' } },
  'wheel.wheel-05': { n: 12, size: 200, duration: 12, defaults: { contrast: 0, corner: 10, gap: 0, diameter: 650, ellipticity: 0.33, axis: 37, zoom: 100, offsetX: 0, offsetY: 15, spread: 0, blur: 200, opacity: 15, face: 'billboard' } },
  'orbit.lightroom-01': { n: 10, duration: 20, defaults: { contrast: 0, corner: 10, shape: 'squircle', surface: 'wrap', face: 'cover', rotation: 0, flip: 'yes', gap: 6, diameter: 0, fade: 0, frontface: 'show', backface: 'show', x: 0, y: 0, z: 0, zoom: 100, perspective: 1600 }, animation: { direction: 'reverse', easingCurve: 'linear' } },
  'orbit.lightroom-02': { n: 10, duration: 20, defaults: { contrast: 0, corner: 10, shape: 'squircle', surface: 'flat', face: 'cover', rotation: -90, flip: 'yes', gap: 6, diameter: 0, bloom: 0, fade: 0, frontface: 'show', backface: 'show', x: 0, y: 0, z: 90, zoom: 110, perspective: 1500 }, animation: { direction: 'reverse', easingCurve: 'linear' } },
  'orbit.lightroom-03': { n: 10, duration: 20, defaults: { contrast: 0, corner: 10, shape: 'squircle', surface: 'flat', face: 'cover', rotation: -90, flip: 'yes', gap: 6, diameter: 0, bloom: 0, fade: 0, frontface: 'show', backface: 'show', x: 0, y: 0, z: 51, zoom: 105, perspective: 1500 }, animation: { direction: 'reverse', easingCurve: 'glide' } },
  'orbit.lightroom-04': { n: 24, duration: 30, defaults: { contrast: 0, corner: 0, shape: 'squircle', surface: 'flat', face: 'cover', rotation: 0, flip: 'yes', gap: 0, diameter: 1000, bloom: 0, fade: 0, frontface: 'show', backface: 'show', x: 0, y: 0, z: 0, zoom: 25, perspective: 2000 }, animation: { direction: 'reverse', easingCurve: 'linear' } },
  'orbit.lightroom-05': { n: 6, duration: 18, defaults: { contrast: 0, corner: 0, shape: 'squircle', surface: 'flat', face: 'cover', flip: 'yes', rotation: 0, gap: 15, diameter: 120, bloom: 0, fade: 0, frontface: 'show', backface: 'hide', x: 0, y: 0, z: 0, zoom: 125, perspective: 2000 }, animation: { direction: 'forward', easingCurve: 'natural' } },
  'orbit.lightroom-06': { n: 6, duration: 18, defaults: { contrast: 0, corner: 0, shape: 'squircle', surface: 'flat', face: 'cover', flip: 'yes', rotation: 90, gap: 15, diameter: 120, bloom: 0, fade: 0, frontface: 'show', backface: 'hide', x: 0, y: 0, z: -90, zoom: 125, perspective: 2000 }, animation: { direction: 'forward', easingCurve: 'natural' } },
  'orbit.lightroom-07': { n: 12, duration: 36, defaults: { contrast: 0, corner: 0, shape: 'squircle', surface: 'flat', face: 'cover', flip: 'no', rotation: 0, gap: 15, diameter: 58, bloom: 0, fade: 0, frontface: 'show', backface: 'hide', x: 0, y: 0, z: 0, zoom: 37, perspective: 2000 }, animation: { direction: 'forward', easingCurve: 'natural' } },
  'orbit.lightroom-08': { n: 12, duration: 36, defaults: { contrast: 0, corner: 0, shape: 'squircle', surface: 'flat', face: 'cover', flip: 'no', rotation: -90, gap: 15, diameter: 58, bloom: 0, fade: 0, frontface: 'show', backface: 'hide', x: 0, y: 0, z: 90, zoom: 42, perspective: 2000 }, animation: { direction: 'forward', easingCurve: 'natural' } },
  'orbit.bloom-01': { n: 12, duration: 20, defaults: { contrast: 0, corner: 10, shape: 'squircle', surface: 'flat', face: 'cover', flip: 'no', rotation: 0, gap: 18, diameter: 0, bloom: 15, fade: 25, frontface: 'show', backface: 'show', x: 0, y: 0, z: 0, zoom: 85, perspective: 610 }, animation: { direction: 'reverse', easingCurve: 'natural' } },
  'orbit.bloom-02': { n: 12, duration: 10, defaults: { contrast: 200, corner: 10, shape: 'squircle', surface: 'flat', face: 'billboard', flip: 'no', rotation: 0, gap: 0, diameter: 0, bloom: 0, fade: 0, frontface: 'show', backface: 'show', x: 0, y: 85, z: 90, zoom: 40, perspective: 2000, offsetX: 5, offsetY: 0 }, animation: { direction: 'reverse', easingCurve: 'linear' } },
  'orbit.bloom-03': { n: 12, duration: 10, defaults: { contrast: 200, corner: 10, shape: 'squircle', surface: 'flat', face: 'billboard', flip: 'no', rotation: 0, gap: 0, diameter: 0, bloom: 0, fade: 0, frontface: 'show', backface: 'show', x: 24, y: 75, z: 90, zoom: 40, perspective: 2000, offsetX: 5, offsetY: 7 }, animation: { direction: 'reverse', easingCurve: 'linear' } },
  'orbit.bloom-04': { n: 12, duration: 10, defaults: { contrast: 0, corner: 10, shape: 'squircle', surface: 'flat', face: 'billboard', flip: 'no', rotation: 0, gap: 0, diameter: 0, bloom: -44, fade: 0, frontface: 'show', backface: 'show', x: 97, y: -40, z: 0, zoom: 55, perspective: 2000 }, animation: { direction: 'reverse', easingCurve: 'linear' } },
  'orbit.bloom-05': { n: 16, duration: 12, defaults: { contrast: 0, corner: 10, shape: 'squircle', surface: 'flat', face: 'cover', flip: 'no', rotation: 0, gap: 49, diameter: 0, bloom: 0, fade: 0, frontface: 'show', backface: 'show', x: 90, y: 0, z: 0, zoom: 119, perspective: 610 }, animation: { direction: 'reverse', easingCurve: 'linear' } },
  'wheel.arc-02': { n: 8, size: 500, duration: 13.5, defaults: { gap: 20, diameter: 2500, zoom: 75 } },
  'wheel.arc-03': { n: 8, size: 500, duration: 13.5, defaults: { gap: 20, diameter: 2500, zoom: 75 } },
};

const range = (key: string, label: string, def: number, min = 0, max = 1000, step = 1, unit?: string): RangeControl => ({
  type: 'range', path: `params.${key}`, label, def, min, max, step, format: 'none', ...(unit ? { unit } : {}),
});
const segment = (key: string, label: string, def: string, values: string[]): SegmentedControl => ({
  type: 'segment', path: `params.${key}`, label, def, options: values.map(value => ({ value, label: value[0].toUpperCase() + value.slice(1) })),
});
const toggle = (key: string, label: string, def: boolean): ControlDef => ({ type: 'toggle', path: `params.${key}`, label, def });

function controlsFor(family: MovoFamily, d: Record<string, number | string | boolean>, variant: string): ControlDef[] {
  const dimension = d.rows !== undefined && d.columns === undefined ? 'rows' : 'columns';
  const controls: ControlDef[] = [
    { type: 'header', label: 'Cards' },
    range('count', 'Count', Number(d.count ?? 0), 1, 120, 1),
    ...(family === 'orbit' || family === 'spinner' ? [] : [range('size', 'Size', Number(d.size ?? 0), 1, 1200, 1, 'px')]),
    { ...range('corner', 'Corner', Number(d.corner ?? 0) / 100, 0, 0.5, 0.01), path: 'style.card.radius', format: 'percent' },
    { ...segment('shape', 'Shape', String(d.shape ?? 'normal'), ['normal', 'squircle']), path: 'style.card.shape' },
    { type: 'header', label: 'Distribution' },
  ];
  const addRange = (key: string, label = key, unit?: string, step = 1) => controls.push(range(key, label[0].toUpperCase() + label.slice(1), Number(d[key] ?? 0), -2000, 3000, step, unit));
  if (family === 'frames') {
    addRange('gap', 'gap', 'px');
    if (variant.startsWith('perspective')) {
      addRange(dimension); addRange('symmetry'); addRange('fadeAmount', 'Fade'); addRange('x', 'X'); addRange('y', 'Y'); addRange('z', 'Z');
      controls.push(segment('axis', 'Axis', String(d.axis ?? 'vertical'), ['vertical', 'horizontal']));
      controls.push(segment('fill', 'Fill', String(d.fill ?? 'yes'), ['yes', 'no']));
    } else if (variant.startsWith('ticker')) {
      addRange(dimension); addRange('symmetry'); addRange('fadeAmount', 'Fade'); addRange('x', 'X'); addRange('y', 'Y'); addRange('z', 'Z');
      controls.push(segment('axis', 'Axis', String(d.axis ?? 'vertical'), ['vertical', 'horizontal']));
      controls.push(segment('fill', 'Fill', String(d.fill ?? 'yes'), ['yes', 'no']));
    } else if (variant.startsWith('organic')) {
      addRange(dimension); addRange('symmetry'); addRange('fadeAmount', 'Fade'); addRange('x', 'X'); addRange('y', 'Y'); addRange('z', 'Z');
      controls.push(segment('axis', 'Axis', String(d.axis ?? 'vertical'), ['vertical', 'horizontal']));
      controls.push(segment('fill', 'Fill', String(d.fill ?? 'yes'), ['yes', 'no']));
      if (d.mode === 'wave') {
        addRange('depth'); addRange('frequency'); addRange('waveSpeed', 'Wave Speed', '×', 0.01); addRange('orbit');
        if (d.ripple !== undefined) controls.push(segment('ripple', 'Ripple', String(d.ripple), ['ripple', 'wave']));
        if (d.rippleAxis !== undefined) controls.push(segment('rippleAxis', 'Ripple Axis', String(d.rippleAxis), ['vertical', 'horizontal']));
      } else {
        addRange('curvature'); addRange('radius');
      }
      controls.push(segment('mode', 'Mode', String(d.mode ?? 'organic'), ['organic', 'wave']));
      controls.push(segment('surface', 'Surface', String(d.surface ?? 'flat'), ['flat', 'wrap']));
      controls.push(segment('backface', 'Backface', String(d.backface ?? 'show'), ['show', 'hide']));
    } else {
      addRange(dimension); addRange('symmetry'); addRange('fadeAmount', 'Fade'); addRange('x', 'X'); addRange('y', 'Y'); addRange('z', 'Z');
      controls.push(segment('axis', 'Axis', String(d.axis ?? 'vertical'), ['vertical', 'horizontal']));
      controls.push(segment('fill', 'Fill', String(d.fill ?? 'yes'), ['yes', 'no']));
    }
  } else if (family === 'orbit') {
    addRange('contrast'); addRange('gap', 'gap', '%'); addRange('diameter'); addRange('rotation'); addRange('fadeAmount', 'Fade'); addRange('x', 'X'); addRange('y', 'Y'); addRange('z', 'Z');
    if (d.bloom !== undefined) addRange('bloom');
    controls.push(segment('fadeMode', 'Fade Mode', String(d.fadeMode ?? 'alpha'), ['alpha', 'solid']));
    controls.push(range('offsetX', 'Offset X', Number(d.offsetX ?? 0), -100, 100, 0.1, '%'));
    controls.push(range('offsetY', 'Offset Y', Number(d.offsetY ?? 0), -100, 100, 0.1, '%'));
    controls.push(segment('surface', 'Surface', String(d.surface ?? 'flat'), ['flat', 'wrap']));
    controls.push(segment('face', 'Face', String(d.face ?? 'cover'), ['cover', 'billboard']));
    controls.push(segment('flip', 'Flip', String(d.flip ?? 'no'), ['no', 'yes']));
    controls.push(segment('frontface', 'Frontface', String(d.frontface ?? 'show'), ['show', 'hide']));
    controls.push(segment('backface', 'Backface', String(d.backface ?? 'show'), ['show', 'hide']));
  } else if (family === 'paper') {
    addRange('crumple'); addRange('memory'); addRange('density'); addRange('sharpness'); addRange('texture'); addRange('variants'); addRange('tilt'); addRange('rotation');
    if (variant.startsWith('paper-carousel')) {
      addRange('visible'); addRange('gap', 'gap', '%'); addRange('roll'); addRange('x', 'X'); addRange('y', 'Y'); addRange('z', 'Z');
      addRange('offsetX', 'Offset X', '%'); addRange('offsetY', 'Offset Y', '%');
      if (d.lightAngle !== undefined) addRange('lightAngle', 'Light angle');
      if (d.distance !== undefined) addRange('distance');
      if (d.blur !== undefined) addRange('blur', 'Blur', 'px');
      if (d.opacity !== undefined) addRange('opacity', 'Opacity', '%');
    }
    controls.push(segment('faces', 'Faces', String(d.faces ?? (variant.startsWith('paper-ball') ? 'double' : 'single')), ['single', 'double']));
  } else if (family === 'showcase') {
    addRange('gap', 'gap', '%'); addRange('angle'); addRange('x', 'X'); addRange('y', 'Y'); addRange('z', 'Z');
  } else if (family === 'sliders') {
    addRange('gap', 'gap', '%'); controls.push(segment('align', 'Align', String(d.align ?? 'center'), ['start', 'center', 'end'])); controls.push(toggle('focus', 'Focus', Boolean(d.focus)));
    controls.push({
      ...range('contrast', 'Contrast', Number(d.contrast ?? 50), 0, 100, 1, '%'),
      showIf: state => Boolean(state.params.focus),
    });
    controls.push({
      ...segment('focusAlignment', 'Focus', 'center', ['start', 'center', 'end']),
      showIf: state => Boolean(state.params.focus),
    });
    controls.push({
      ...segment('isolation', 'Isolation', 'off', ['off', 'on']),
      showIf: state => Boolean(state.params.focus),
    });
  } else if (family === 'sphere') {
    addRange('diameter'); addRange('fadeAmount', 'Fade'); addRange('contrast'); addRange('roll');
    controls.push(segment('face', 'Face', String(d.face ?? 'cover'), ['cover', 'billboard']));
    controls.push(segment('frontface', 'Frontface', String(d.frontface ?? 'show'), ['show', 'hide']));
    controls.push(segment('backface', 'Backface', String(d.backface ?? 'show'), ['show', 'hide']));
  } else if (family === 'spinner') {
    addRange('contrast'); addRange('diameter'); addRange('hinge'); addRange('rotation'); addRange('fadeAmount', 'Fade');
    addRange('x', 'X'); addRange('y', 'Y'); addRange('z', 'Z');
    controls.push(segment('axis', 'Axis', String(d.axis ?? 'vertical'), ['vertical', 'horizontal']));
    controls.push(segment('frontface', 'Frontface', String(d.frontface ?? 'show'), ['show', 'hide']));
    controls.push(segment('backface', 'Backface', String(d.backface ?? 'show'), ['show', 'hide']));
    if (d.flex !== undefined) addRange('flex');
    if (d.taper !== undefined) addRange('taper');
    if (d.mass !== undefined) addRange('mass');
    if (d.softness !== undefined) addRange('softness');
    if (d.offsetX !== undefined) addRange('offsetX', 'Offset X');
    if (d.offsetY !== undefined) addRange('offsetY', 'Offset Y');
  } else if (family === 'stack') {
    addRange('visible'); addRange('contrast'); addRange('gap', 'gap', '%');
    addRange('horizontal', 'Horizontal', '%'); addRange('vertical', 'Vertical', '%'); addRange('fadeAmount', 'Fade', '%');
    addRange('spread', 'Spread', '°');
    if (d.direction !== undefined) addRange('direction', 'Direction', '°');
    if (d.amplitude !== undefined) addRange('amplitude', 'Amplitude', '%');
    addRange('x', 'X'); addRange('y', 'Y'); addRange('z', 'Z');
    addRange('offsetX', 'Offset X', '%'); addRange('offsetY', 'Offset Y', '%');
    controls.push(segment('face', 'Face', String(d.face ?? 'cover'), ['cover', 'billboard']));
    controls.push(segment('align', 'Align', String(d.align ?? 'center'), ['start', 'center', 'end']));
    if (d.distribution !== undefined) controls.push(segment('distribution', 'Distribution', String(d.distribution), ['flat', 'radial', 'composition']));
  } else if (family === 'stickers') {
    addRange('roll'); addRange('peel'); addRange('curl', 'curl', '%'); addRange('spread', 'spread', '%'); addRange('stroke');
    controls.push(segment('angle', 'Angle', String(d.angle ?? 'normal'), ['normal', 'random']));
    controls.push(segment('amount', 'Amount', String(d.amount ?? 'normal'), ['normal', 'random']));
    controls.push(segment('backface', 'Backface', String(d.backface ?? 'image'), ['image', 'sticker']));
  } else if (family === 'twist') {
    controls.push(segment('axis', 'Axis', String(d.axis ?? 'vertical'), ['vertical', 'horizontal'])); addRange('flex', 'Flex', '%');
    if (d.gap !== undefined) addRange('gap', 'gap', '%');
    if (d.angle !== undefined) addRange('angle', 'Angle', '°');
    addRange('x', 'X'); addRange('y', 'Y'); addRange('z', 'Z');
    addRange('offsetX', 'Offset X', '%'); addRange('offsetY', 'Offset Y', '%');
  } else {
    addRange('contrast'); addRange('gap'); addRange('diameter');
    if (d.ellipticity !== undefined) addRange('ellipticity');
    if (d.axis !== undefined) addRange('axis', 'Axis', '°');
    controls.push(segment('face', 'Face', String(d.face ?? 'radial'), ['radial', 'billboard']));
    if (d.spread !== undefined) addRange('spread', 'Spread', 'px');
    if (d.blur !== undefined) addRange('blur', 'Blur', 'px');
    if (d.opacity !== undefined) addRange('opacity', 'Opacity', '%');
    addRange('offsetX', 'Offset X', 'px'); addRange('offsetY', 'Offset Y', 'px');
  }
  if (d.zoom !== undefined) addRange('zoom', 'zoom', '%', 0.1);
  if (d.perspective !== undefined) addRange('perspective');
  if (d.shadow !== undefined) controls.push(toggle('shadow', 'Shadow', Boolean(d.shadow)));
  return controls;
}

const slug = (name: string) => name.toLowerCase().replace(/\s+/g, '-');

export const MOVO_TEMPLATES: Template[] = catalog.flatMap(({ family, names }) => names.map((name): Template => {
  const key = `${family}.${slug(name)}`;
  const base = familyDefaults[family];
  const exact = measured[key] ?? {};
  const n = exact.n ?? base.n;
  const size = exact.size ?? base.size;
  const duration = exact.duration ?? base.duration;
  const values: Record<string, number | string | boolean> = { ...base.defaults, ...(exact.defaults ?? {}), count: n, size };
  if (family === 'frames' && exact.defaults) {
    if (Object.hasOwn(exact.defaults, 'rows') && !Object.hasOwn(exact.defaults, 'columns')) delete values.columns;
    if (Object.hasOwn(exact.defaults, 'columns') && !Object.hasOwn(exact.defaults, 'rows')) delete values.rows;
    if (slug(name).startsWith('organic') && !Object.hasOwn(exact.defaults, 'curvature')) delete values.curvature;
    if (slug(name).startsWith('organic') && !Object.hasOwn(exact.defaults, 'radius')) delete values.radius;
  }
  if (typeof values.fade === 'number') {
    values.fadeAmount = values.fade;
    delete values.fade;
  }
  return {
    id: `movo.${key}`,
    name,
    cat: `movo-${family}` as Template['cat'],
    desc: `Clean-room ${family} motion template, based on the MOVO editor profile.`,
    movo: {
      family,
      variant: name,
      evidence: exact.duration !== undefined ? 'profiled' : 'pending',
      ...(exact.animation ? { animation: exact.animation } : key === 'frames.perspective-01' ? { animation: { alternate: true, movement: 'continuous', direction: 'forward', speed: 2, easingCurve: 'linear' } } : {}),
    },
    n,
    aspect: 1,
    frame: '4:5',
    dur: duration,
    // Orbit and Spinner profiles expose no Size control. Their base height is
    // already in render units; dividing by the profile seed makes cards tiny.
    cardH: family === 'orbit' || family === 'spinner' ? 0.8 : 0.8 / Math.max(1, size),
    style: {
      card: { radius: Number(values.corner ?? 0) / 100, shape: String(values.shape ?? 'normal') as 'normal' | 'squircle' },
      bg: { mode: 'solid', c: ['#000000'] },
    },
    params: controlsFor(family, values, slug(name)),
    ...(fillGrid(family, slug(name)) ? { fill: fillGrid(family, slug(name)) } : {}),
    layout: movoLayout(family, slug(name)),
  };
}));
