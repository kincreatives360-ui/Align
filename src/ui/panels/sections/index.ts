import type { ControlSection } from '../../../state/controls';
import { backgroundSection } from './background';
import { glassSection, cardGlassSection } from './glass';
import { lensSection } from './lens';
import { cardSection, shadowSection, shadeSection, blurSection } from './cards';
import { cameraSection } from './camera';
import { EFFECT_SECTIONS } from './effects';

export const BASE_SECTIONS: ControlSection[] = [
  backgroundSection,
  cardSection,
  cameraSection,
];

export const STYLES_SECTIONS: ControlSection[] = [
  shadowSection,
  shadeSection,
  blurSection,
  glassSection,
  cardGlassSection,
  lensSection,
  ...EFFECT_SECTIONS,
];

/** The whole look inspector, as data, in display order. */
export const STYLE_SECTIONS: ControlSection[] = [
  ...BASE_SECTIONS,
  ...STYLES_SECTIONS,
];
