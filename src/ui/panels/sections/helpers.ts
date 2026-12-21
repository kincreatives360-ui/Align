import type { BgMode, ProjectState } from '../../../state/types';

/**
 * Shared predicates for the look inspector's conditional controls.
 *
 * `showIf` receives the whole project, so these narrow it down to the one
 * field a group of controls actually depends on.
 */

/** True while the background is exactly this mode. */
export const bgIs =
  (mode: BgMode) =>
  (s: ProjectState): boolean =>
    s.style.bg.mode === mode;

/** True while the background is one of these modes. */
export const bgIn =
  (list: BgMode[]) =>
  (s: ProjectState): boolean =>
    list.includes(s.style.bg.mode);

/** True while the background is gradiental (linear/radial/reflected/diamond/conic). */
export const bgIsGradiental = bgIn(['linear', 'radial', 'reflected', 'diamond', 'conic']);

/** True while the background is animated (mesh/aurora/plasma). */
export const bgIsAnimated = bgIn(['mesh', 'aurora', 'plasma']);

/** True while the background uses scaled modes (radial/diamond/mesh/grid/dots/plasma). */
export const bgIsScaled = bgIn(['radial', 'diamond', 'mesh', 'grid', 'dots', 'plasma']);

/** Modes that show a second colour stop (c.1). */
export const bgUsesSecondColour: (s: ProjectState) => boolean = (s) => {
  switch (s.style.bg.mode) {
    case 'linear':
    case 'radial':
    case 'reflected':
    case 'diamond':
    case 'conic':
    case 'mesh':
    case 'aurora':
    case 'spotlight':
      return true;
    case 'plasma':
    case 'grid':
    case 'dots':
    case 'holo':
      return false;
    default:
      return false;
  }
};

/** Modes that show a third colour stop (c.2). */
export const bgUsesThirdColour: (s: ProjectState) => boolean = (s) => {
  const m = s.style.bg.mode;
  if (m === 'mesh' || m === 'aurora' || m === 'plasma' || m === 'grid' || m === 'dots') return true;
  if ((m === 'linear' || m === 'radial' || m === 'reflected' || m === 'diamond' || m === 'conic') && (s.style.bg.stopCount ?? 2) >= 3) {
    return true;
  }
  return false;
};

/** Modes that show a fourth colour stop (c.3). */
export const bgUsesFourthColour: (s: ProjectState) => boolean = (s) => {
  const m = s.style.bg.mode;
  if (m === 'mesh' || m === 'aurora') return true;
  if ((m === 'linear' || m === 'radial' || m === 'reflected' || m === 'diamond' || m === 'conic') && (s.style.bg.stopCount ?? 2) >= 4) {
    return true;
  }
  return false;
};