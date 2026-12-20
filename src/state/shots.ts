import type { ProjectState, ShotState } from './types';
import { createShot } from './defaults';

/** Return the index of `activeShotId` in `shots`, falling back to `0`. */
export function getActiveShotIndex(state: Pick<ProjectState, 'shots' | 'activeShotId'>): number {
  if (!state.shots.length) return 0;
  const idx = state.shots.findIndex(s => s.id === state.activeShotId);
  return idx >= 0 ? idx : 0;
}

/** Return the active shot, or a fallback shot if `shots` is unexpectedly empty. */
export function getActiveShot(state: ProjectState): ShotState {
  if (!state.shots.length) {
    return createShot({
      id: state.activeShotId || 'shot-1',
      templateId: state.templateId,
      params: state.params,
      style: state.style,
      animation: state.animation,
      composition: state.composition,
      media: state.media,
    });
  }
  return state.shots[getActiveShotIndex(state)];
}

/**
 * Copy root active-shot fields (`templateId`, `params`, `style`, `animation`,
 * `composition`, `media`) into `shots[activeIdx]`.
 */
export function syncRootToActiveShot(state: ProjectState): ProjectState {
  if (!state.shots.length) {
    const shot = getActiveShot(state);
    return { ...state, shots: [shot], activeShotId: shot.id };
  }
  const idx = getActiveShotIndex(state);
  const current = state.shots[idx];
  const updated: ShotState = {
    ...current,
    templateId: state.templateId,
    params: state.params,
    style: state.style,
    animation: state.animation,
    composition: state.composition,
    media: state.media,
  };
  const shots = state.shots.slice();
  shots[idx] = updated;
  return { ...state, shots, activeShotId: updated.id };
}

/**
 * Copy `shots[activeIdx]` fields onto the root active-shot mirror so existing
 * single-shot selectors and `buildFrame(state, ...)` stay in sync.
 */
export function syncActiveShotToRoot(state: ProjectState): ProjectState {
  if (!state.shots.length) return syncRootToActiveShot(state);
  const idx = getActiveShotIndex(state);
  const active = state.shots[idx];
  return {
    ...state,
    activeShotId: active.id,
    templateId: active.templateId,
    params: active.params,
    style: active.style,
    animation: active.animation,
    composition: active.composition,
    media: active.media,
  };
}

/**
 * Project any `ShotState` into a `ProjectState` view so `buildFrame` and
 * `syncLabels` can render an arbitrary shot in a multishot sequence.
 */
export function shotAsProjectState(state: ProjectState, shot: ShotState): ProjectState {
  return {
    ...state,
    activeShotId: shot.id,
    templateId: shot.templateId,
    params: shot.params,
    style: shot.style,
    animation: shot.animation,
    composition: shot.composition,
    media: shot.media,
  };
}
