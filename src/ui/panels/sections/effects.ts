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

export const EFFECT_SECTIONS: ControlSection[] = [
  grainSection,
  vignetteSection,
  bloomSection,
  chromaSection,
  contrastSection,
  saturationSection,
  exposureSection,
];
