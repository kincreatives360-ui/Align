import { create } from 'zustand';
import type { ProjectState, ShotState, ShotTiming, ShotTransition } from './types';
import { newProject, createShot, nextShotId } from './defaults';
import { setPath } from './path';
import { History } from './history';
import { scheduleSave, scheduleProjectSave } from './persistence';
import { register } from './mediaRegistry';
import { getActiveShotIndex, syncActiveShotToRoot, syncRootToActiveShot } from './shots';

/**
 * The project store.
 *
 * Two methods, and the split between them is what makes undo feel right:
 *
 *   set(path, value)   — continuous change. Called 200× during a slider drag.
 *                        Never pushes an undo snapshot.
 *   commit()           — end of a gesture. Pushes exactly ONE snapshot.
 *
 * Never call `commit()` from inside `set()`.
 */
interface ProjectStore {
  state: ProjectState;

  /** Continuous change — during a drag or while typing. No undo push. */
  set: (path: string, value: unknown) => void;

  /** Apply an arbitrary updater without pushing undo. Pair with `commit()`. */
  mutate: (fn: (state: ProjectState) => ProjectState) => void;

  /** End of a gesture: push exactly one snapshot and save. */
  commit: () => void;

  /** Structural change (new media, new template): push + save + bump `rev`. */
  replace: (state: ProjectState) => void;

  /** Multishot actions. */
  selectShot: (shotId: string) => void;
  addShot: (overrides?: Partial<ShotState>) => void;
  duplicateShot: (shotId?: string) => void;
  deleteShot: (shotId: string) => void;
  reorderShots: (fromIndex: number, toIndex: number) => void;
  splitShot: (shotId: string, splitAtLocalTime: number, baseDuration: number) => void;
  updateShotTiming: (shotId: string, timing: Partial<ShotTiming>, commitHistory?: boolean) => void;
  updateShotSpeed: (shotId: string, speed: number, commitHistory?: boolean) => void;
  updateTransition: (shotId: string, transition: Partial<ShotTransition>, commitHistory?: boolean) => void;

  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;

  /** Bumped on every change — cheap "did it change" check for React. */
  rev: number;

  /** The render loop's signal that a new frame is needed. */
  dirty: boolean;
  markDirty: () => void;
  clearDirty: () => void;

  /** Reset to a fresh project (used by "New project"). */
  reset: () => void;
}

const history = new History();

/** Coalesce the save request — 400ms of quiet before anything is written. */
function persist(state: ProjectState): void {
  scheduleSave(state);
  scheduleProjectSave(state);
}

function syncForPath(path: string, next: ProjectState): ProjectState {
  if (path.startsWith('shots') || path === 'activeShotId') {
    return syncActiveShotToRoot(next);
  }
  return syncRootToActiveShot(next);
}

export const useProject = create<ProjectStore>((set, get) => ({
  state: newProject(),

  set: (path, value) => {
    const cur = get().state;
    const rawNext = setPath(cur, path, value);
    if (rawNext === cur) return;
    const next = syncForPath(path, rawNext);
    set({ state: next, rev: get().rev + 1, dirty: true });
    persist(next);
  },

  mutate: fn => {
    const cur = get().state;
    const rawNext = fn(cur);
    if (rawNext === cur) return;
    const next = rawNext.shots !== cur.shots || rawNext.activeShotId !== cur.activeShotId
      ? syncActiveShotToRoot(rawNext)
      : syncRootToActiveShot(rawNext);
    set({ state: next, rev: get().rev + 1, dirty: true });
    persist(next);
  },

  commit: () => {
    const { state } = get();
    history.push(state);
    set({ canUndo: history.canUndo, canRedo: history.canRedo });
    persist(state);
  },

  replace: rawNext => {
    // Structural change: this must be undoable, so push the snapshot BEFORE
    // reading canUndo/canRedo (the old version read them first and so never
    // enabled the Undo button after opening a file or starting a new project).
    const next = syncActiveShotToRoot(rawNext);
    history.push(next);
    set({ state: next, rev: get().rev + 1, dirty: true, canUndo: history.canUndo, canRedo: history.canRedo });
    persist(next);
  },

  selectShot: shotId => {
    const cur = get().state;
    if (cur.activeShotId === shotId) return;
    if (!cur.shots.some(s => s.id === shotId)) return;
    const next = syncActiveShotToRoot({ ...cur, activeShotId: shotId });
    set({ state: next, rev: get().rev + 1, dirty: true });
    persist(next);
  },

  addShot: overrides => {
    const cur = get().state;
    const used = new Set(cur.shots.map(s => s.name));
    let num = cur.shots.length + 1;
    while (used.has(`Shot ${num}`)) num += 1;
    const shot = createShot({
      name: `Shot ${num}`,
      ...overrides,
      id: overrides?.id ?? nextShotId(),
    });
    const next = syncActiveShotToRoot({
      ...cur,
      shots: [...cur.shots, shot],
      activeShotId: shot.id,
    });
    get().replace(next);
  },

  duplicateShot: shotId => {
    const cur = get().state;
    const idx = shotId
      ? cur.shots.findIndex(s => s.id === shotId)
      : getActiveShotIndex(cur);
    if (idx < 0) return;
    const source = cur.shots[idx];
    const clone: ShotState = {
      ...structuredClone(source),
      id: nextShotId(),
      name: `${source.name} copy`,
      transitionIn: { kind: 'cut', duration: 0, easing: source.transitionIn.easing },
    };
    const shots = cur.shots.slice();
    shots.splice(idx + 1, 0, clone);
    get().replace({ ...cur, shots, activeShotId: clone.id });
  },

  deleteShot: shotId => {
    const cur = get().state;
    if (cur.shots.length <= 1) return;
    const idx = cur.shots.findIndex(s => s.id === shotId);
    if (idx < 0) return;
    const shots = cur.shots.filter(s => s.id !== shotId);
    const nextActiveId = cur.activeShotId === shotId
      ? shots[Math.min(idx, shots.length - 1)].id
      : cur.activeShotId;
    get().replace({ ...cur, shots, activeShotId: nextActiveId });
  },

  reorderShots: (fromIndex, toIndex) => {
    const cur = get().state;
    if (
      fromIndex === toIndex ||
      fromIndex < 0 || fromIndex >= cur.shots.length ||
      toIndex < 0 || toIndex >= cur.shots.length
    ) {
      return;
    }
    const shots = cur.shots.slice();
    const [moved] = shots.splice(fromIndex, 1);
    shots.splice(toIndex, 0, moved);
    get().replace({ ...cur, shots });
  },

  splitShot: (shotId, splitAtLocalTime, baseDuration) => {
    const cur = get().state;
    const idx = cur.shots.findIndex(s => s.id === shotId);
    if (idx < 0) return;
    const source = cur.shots[idx];
    const effective = Math.max(0.2, baseDuration - source.timing.trimIn - source.timing.trimOut);
    if (splitAtLocalTime <= 0.2 || splitAtLocalTime >= effective - 0.2) return;

    const absSplit = source.timing.trimIn + splitAtLocalTime;
    const left: ShotState = {
      ...source,
      timing: {
        trimIn: source.timing.trimIn,
        trimOut: Math.max(0, baseDuration - absSplit),
      },
    };
    const right: ShotState = {
      ...structuredClone(source),
      id: nextShotId(),
      name: `${source.name} (2)`,
      timing: {
        trimIn: absSplit,
        trimOut: source.timing.trimOut,
      },
      transitionIn: { kind: 'cut', duration: 0, easing: source.transitionIn.easing },
    };
    const shots = cur.shots.slice();
    shots.splice(idx, 1, left, right);
    get().replace({ ...cur, shots, activeShotId: right.id });
  },

  updateShotTiming: (shotId, timing, commitHistory = true) => {
    const cur = get().state;
    const idx = cur.shots.findIndex(s => s.id === shotId);
    if (idx < 0) return;
    const prev = cur.shots[idx];
    const nextTiming: ShotTiming = {
      trimIn: Math.max(0, timing.trimIn ?? prev.timing.trimIn),
      trimOut: Math.max(0, timing.trimOut ?? prev.timing.trimOut),
    };
    const shots = cur.shots.slice();
    shots[idx] = { ...prev, timing: nextTiming };
    const next = syncActiveShotToRoot({ ...cur, shots });
    if (commitHistory) {
      get().replace(next);
    } else {
      set({ state: next, rev: get().rev + 1, dirty: true });
      persist(next);
    }
  },

  updateShotSpeed: (shotId, speed, commitHistory = true) => {
    const cur = get().state;
    const idx = cur.shots.findIndex(s => s.id === shotId);
    if (idx < 0) return;
    const clamped = Math.max(0.25, Math.min(4, Number(speed.toFixed(2))));
    const prev = cur.shots[idx];
    const shots = cur.shots.slice();
    shots[idx] = { ...prev, animation: { ...prev.animation, speed: clamped } };
    const next = syncActiveShotToRoot({ ...cur, shots });
    if (commitHistory) {
      get().replace(next);
    } else {
      set({ state: next, rev: get().rev + 1, dirty: true });
      persist(next);
    }
  },

  updateTransition: (shotId, transition, commitHistory = true) => {
    const cur = get().state;
    const idx = cur.shots.findIndex(s => s.id === shotId);
    if (idx < 0) return;
    const prev = cur.shots[idx];
    const nextKind = transition.kind ?? prev.transitionIn.kind;
    let nextDuration = transition.duration ?? prev.transitionIn.duration;
    if (nextKind === 'cut') {
      nextDuration = 0;
    } else if (prev.transitionIn.kind === 'cut' && nextDuration <= 0) {
      nextDuration = 0.6;
    }
    const nextTransition: ShotTransition = {
      ...prev.transitionIn,
      ...transition,
      kind: nextKind,
      duration: Math.max(0, nextDuration),
    };
    const shots = cur.shots.slice();
    shots[idx] = { ...prev, transitionIn: nextTransition };
    const next = syncActiveShotToRoot({ ...cur, shots });
    if (commitHistory) {
      get().replace(next);
    } else {
      set({ state: next, rev: get().rev + 1, dirty: true });
      persist(next);
    }
  },

  undo: () => {
    const { state } = get();
    const prev = history.withLock(() => history.step(-1, state));
    if (!prev) return;
    const synced = syncActiveShotToRoot(prev);
    set({ state: synced, rev: get().rev + 1, dirty: true, canUndo: history.canUndo, canRedo: history.canRedo });
    persist(synced);
  },

  redo: () => {
    const { state } = get();
    const next = history.withLock(() => history.step(1, state));
    if (!next) return;
    const synced = syncActiveShotToRoot(next);
    set({ state: synced, rev: get().rev + 1, dirty: true, canUndo: history.canUndo, canRedo: history.canRedo });
    persist(synced);
  },

  canUndo: false,
  canRedo: false,
  rev: 0,
  dirty: true,
  markDirty: () => {
    if (!get().dirty) set({ dirty: true });
  },
  clearDirty: () => {
    if (get().dirty) set({ dirty: false });
  },

  reset: () => {
    const fresh = newProject();
    history.reset();
    history.push(fresh);
    set({
      state: fresh,
      rev: get().rev + 1,
      dirty: true,
      canUndo: false,
      canRedo: false,
    });
    persist(fresh);
  },
}));

/** Seed the undo stack with the starting state once at boot. */
export function seedHistory(): void {
  history.push(useProject.getState().state);
  useProject.setState({ canUndo: false, canRedo: false });
}

/**
 * Keep the media registry in step with the project automatically, whatever
 * path changed it — set, mutate, undo, redo or a file open. Snapshots store
 * only ids, so this is what makes an id resolvable again later.
 */
useProject.subscribe((state, prev) => {
  if (state.state.media === prev.state.media && state.state.shots === prev.state.shots) return;
  const images = [
    ...state.state.media.images,
    ...state.state.shots.flatMap(s => s.media.images),
  ];
  if (images.length > 0) register(images);
});

/** Exposed for tests. */
export function _history(): History {
  return history;
}
