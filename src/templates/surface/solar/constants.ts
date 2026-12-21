import type { UniLayerSpec } from './types';

export const UNI_KINDS: Array<UniLayerSpec['kind']> = ['pill', 'text', 'shape', 'logo', 'image'];
export const SAMPLE_PILLS = ['Surface', 'Motion', 'Studio', 'Live', '3D', 'Kinetic'];
export const SAMPLE_TEXTS = ['SURFACE', 'MOTION', '01', 'STUDIO', 'FORM', 'DEPTH'];
export const SAMPLE_SHAPES = ['Sparkle', 'Ring', 'Asterisk', 'Plus', 'Sunburst', 'Star disc'];

export const DEFAULT_SOLAR_IMAGES = [
  '/banks/system/system-225.jpg',
  '/banks/system/system-229.jpg',
  '/banks/system/system-248.jpg',
  '/banks/system/system-228.jpg',
  '/banks/system/system-241.jpg',
  '/banks/system/system-222.jpg',
];

// 12 well-spaced orbital anchors around the hero card
export const UNI_ANCHORS: Array<[number, number, number]> = [
  [-2.35, 1.35, 0.72],
  [2.35, 1.25, 0.65],
  [-2.15, -1.25, 0.58],
  [2.25, -1.15, 0.8],
  [0.0, 1.85, 0.52],
  [0.0, -1.8, 0.64],
  [-2.85, 0.05, 0.45],
  [2.85, -0.05, 0.75],
  [-1.25, 1.65, 0.85],
  [1.35, -1.55, 0.48],
  [-1.35, -1.65, 0.7],
  [1.25, 1.6, 0.55],
];
