import type { ControlSection } from '../../../state/controls';
import type { ProjectState, ShotLayer } from '../../../state/types';
import { setPath } from '../../../state/path';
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

function collectVisibleLookTogglePaths(layers: ShotLayer[]): Set<string> {
  const paths = new Set<string>();
  for (const l of layers) {
    if (!l.visible || (l.kind !== 'style' && l.kind !== 'shader')) continue;
    const entries = Array.isArray(l.styles) ? l.styles : l.shader ? [l.shader] : [];
    for (const e of entries) {
      const sec = STYLES_SECTIONS.find(s => s.id === e.id);
      if (sec?.togglePath) paths.add(sec.togglePath);
    }
  }
  return paths;
}

/**
 * When style adjustment layers are deleted or toggled visible/hidden, keep
 * the underlying Scene Look `togglePath` flags on `shots[idx].style` in sync
 * so removing/hiding a Look Style layer immediately removes its canvas effect.
 */
export function applyShotLayersWithLookSync(
  state: ProjectState,
  shotId: string,
  nextLayers: ShotLayer[],
): ProjectState {
  const idx = state.shots.findIndex(sh => sh.id === shotId);
  if (idx < 0) return state;
  const shot = state.shots[idx];
  const prevPaths = collectVisibleLookTogglePaths(shot.layers ?? []);
  const nextPaths = collectVisibleLookTogglePaths(nextLayers);

  let nextStyle = shot.style;
  let styleChanged = false;

  for (const p of prevPaths) {
    if (!nextPaths.has(p)) {
      const patched = setPath({ ...state, style: nextStyle }, p, false);
      nextStyle = patched.style;
      styleChanged = true;
    }
  }
  for (const p of nextPaths) {
    if (!prevPaths.has(p)) {
      const patched = setPath({ ...state, style: nextStyle }, p, true);
      nextStyle = patched.style;
      styleChanged = true;
    }
  }

  return {
    ...state,
    shots: state.shots.map((sh, i) =>
      i === idx ? { ...sh, ...(styleChanged ? { style: nextStyle } : {}), layers: nextLayers } : sh,
    ),
  };
}
