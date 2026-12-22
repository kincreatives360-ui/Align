import type { ControlSection } from '../../../state/controls';

export const grainSection: ControlSection = {
  id: 'v-grain',
  title: 'Grain',
  subtitle: 'Film grain texture',
  togglePath: 'style.fx.grainOn',
  controls: [
    { type: 'range', path: 'style.fx.grain', label: 'Amount', min: 0, max: 3, step: 0.01, def: 0.15, format: 'percent' },
    { type: 'range', path: 'style.fx.grainSize', label: 'Size', min: 0.5, max: 4, step: 0.1, def: 1, format: 'multiplier' },
    { type: 'toggle', path: 'style.fx.grainAnimated', label: 'Animate', def: true },
  ],
};

export const vignetteSection: ControlSection = {
  id: 'v-vignette',
  title: 'Vignette',
  subtitle: 'Edge falloff',
  togglePath: 'style.fx.vignetteOn',
  controls: [
    { type: 'range', path: 'style.fx.vignette', label: 'Amount', min: -1.5, max: 4, step: 0.01, def: 0.35, format: 'percent' },
    { type: 'range', path: 'style.fx.vignetteRadius', label: 'Radius', min: 0.1, max: 1.2, step: 0.01, def: 0.3, format: 'percent' },
    { type: 'range', path: 'style.fx.vignetteSoftness', label: 'Softness', min: 0.1, max: 2, step: 0.01, def: 0.75, format: 'percent' },
  ],
};

export const bloomSection: ControlSection = {
  id: 'v-bloom',
  title: 'Bloom',
  subtitle: 'Highlight glow',
  togglePath: 'style.fx.bloomOn',
  controls: [
    { type: 'range', path: 'style.fx.bloom', label: 'Amount', min: 0, max: 4, step: 0.01, def: 0.35, format: 'percent' },
    { type: 'range', path: 'style.fx.bloomThreshold', label: 'Threshold', min: 0, max: 1, step: 0.01, def: 0.5, format: 'percent' },
    { type: 'range', path: 'style.fx.bloomSpread', label: 'Spread', min: 1, max: 6, step: 0.1, def: 4, format: 'none' },
  ],
};

export const chromaSection: ControlSection = {
  id: 'v-chroma',
  title: 'Chromatic',
  subtitle: 'RGB lens split',
  togglePath: 'style.fx.chromaOn',
  controls: [
    { type: 'range', path: 'style.fx.chroma', label: 'Amount', min: -3, max: 4, step: 0.01, def: 0.3, format: 'percent' },
    { type: 'range', path: 'style.fx.chromaAngle', label: 'Angle', min: -180, max: 180, step: 1, def: 0, format: 'degrees' },
  ],
};

export const contrastSection: ControlSection = {
  id: 'v-contrast',
  title: 'Contrast',
  subtitle: 'Tonal range',
  togglePath: 'style.fx.contrastOn',
  controls: [
    { type: 'range', path: 'style.fx.contrast', label: 'Contrast', min: 0, max: 4, step: 0.01, def: 1, format: 'percent' },
    { type: 'range', path: 'style.fx.contrastPivot', label: 'Pivot', min: 0, max: 1, step: 0.01, def: 0.5, format: 'percent' },
  ],
};

export const saturationSection: ControlSection = {
  id: 'v-saturation',
  title: 'Saturation',
  subtitle: 'Colour intensity',
  togglePath: 'style.fx.saturationOn',
  controls: [
    { type: 'range', path: 'style.fx.saturation', label: 'Saturation', min: -1, max: 4, step: 0.01, def: 1, format: 'percent' },
    { type: 'range', path: 'style.fx.vibrance', label: 'Vibrance', min: -1, max: 2, step: 0.01, def: 0, format: 'percent' },
  ],
};

export const exposureSection: ControlSection = {
  id: 'v-exposure',
  title: 'Exposure',
  subtitle: 'Brightness & gamma',
  togglePath: 'style.fx.exposureOn',
  controls: [
    { type: 'range', path: 'style.fx.exposure', label: 'Exposure', min: 0, max: 4, step: 0.01, def: 1, format: 'percent' },
    { type: 'range', path: 'style.fx.gamma', label: 'Gamma', min: 0.3, max: 2.5, step: 0.01, def: 1, format: 'multiplier' },
  ],
};

export const halftoneSection: ControlSection = {
  id: 'v-halftone',
  title: 'Halftone',
  subtitle: 'Print dot screen',
  togglePath: 'style.fx.halftoneOn',
  controls: [
    { type: 'range', path: 'style.fx.halftone', label: 'Amount', min: 0, max: 1, step: 0.01, def: 0.6, format: 'percent' },
    { type: 'range', path: 'style.fx.halftoneSize', label: 'Dot size', min: 3, max: 24, step: 1, def: 8, format: 'none' },
  ],
};

export const scanlinesSection: ControlSection = {
  id: 'v-scanlines',
  title: 'Scanlines',
  subtitle: 'CRT horizontal lines',
  togglePath: 'style.fx.scanlinesOn',
  controls: [
    { type: 'range', path: 'style.fx.scanlines', label: 'Amount', min: 0, max: 1, step: 0.01, def: 0.45, format: 'percent' },
    { type: 'range', path: 'style.fx.scanlinesDensity', label: 'Density', min: 40, max: 420, step: 10, def: 180, format: 'none' },
  ],
};

export const posterizeSection: ControlSection = {
  id: 'v-posterize',
  title: 'Posterize',
  subtitle: 'Quantized tonal steps',
  togglePath: 'style.fx.posterizeOn',
  controls: [
    { type: 'range', path: 'style.fx.posterize', label: 'Levels', min: 2, max: 24, step: 1, def: 6, format: 'none' },
  ],
};

export const pixelateSection: ControlSection = {
  id: 'v-pixelate',
  title: 'Pixelate',
  subtitle: 'Pixel mosaic',
  togglePath: 'style.fx.pixelateOn',
  controls: [
    { type: 'range', path: 'style.fx.pixelate', label: 'Size', min: 2, max: 48, step: 1, def: 8, format: 'none' },
  ],
};

export const halationSection: ControlSection = {
  id: 'v-halation',
  title: 'Halation',
  subtitle: 'Warm film highlight glow',
  togglePath: 'style.fx.halationOn',
  controls: [
    { type: 'range', path: 'style.fx.halation', label: 'Amount', min: 0, max: 2, step: 0.01, def: 0.5, format: 'percent' },
    { type: 'range', path: 'style.fx.halationThresh', label: 'Threshold', min: 0.1, max: 1, step: 0.01, def: 0.65, format: 'percent' },
  ],
};

export const gradientMapSection: ControlSection = {
  id: 'v-gradmap',
  title: 'Gradient Map',
  subtitle: 'Duotone colour grade',
  togglePath: 'style.fx.gradientMapOn',
  controls: [
    { type: 'color', path: 'style.fx.gradientMapA', label: 'Shadows', def: '#0b1026' },
    { type: 'color', path: 'style.fx.gradientMapB', label: 'Highlights', def: '#ffd4a3' },
    { type: 'range', path: 'style.fx.gradientMapMix', label: 'Mix', min: 0, max: 1, step: 0.01, def: 0.75, format: 'percent' },
  ],
};

export const EFFECT_SECTIONS: ControlSection[] = [
  grainSection,
  vignetteSection,
  bloomSection,
  halationSection,
  chromaSection,
  contrastSection,
  saturationSection,
  exposureSection,
  gradientMapSection,
  halftoneSection,
  scanlinesSection,
  posterizeSection,
  pixelateSection,
];
