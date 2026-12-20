import { beforeEach, describe, expect, it } from 'vitest';
import { useProject } from './store';

describe('multishot store actions', () => {
  beforeEach(() => {
    useProject.getState().reset();
  });

  it('adds, duplicates, reorders, splits, and deletes shots with undo/redo', () => {
    const store = useProject.getState();
    expect(store.state.shots).toHaveLength(1);

    // Add second shot
    store.addShot({ name: 'Shot 2' });
    expect(useProject.getState().state.shots).toHaveLength(2);
    const s2Id = useProject.getState().state.shots[1].id;
    expect(useProject.getState().state.activeShotId).toBe(s2Id);

    // Root mirror stays synced with active shot
    useProject.getState().set('style.bg.mode', 'aurora');
    useProject.getState().commit();
    expect(useProject.getState().state.shots[1].style.bg.mode).toBe('aurora');
    expect(useProject.getState().state.shots[0].style.bg.mode).toBe('solid');

    // Duplicate & reorder
    useProject.getState().duplicateShot(s2Id);
    expect(useProject.getState().state.shots).toHaveLength(3);
    useProject.getState().reorderShots(2, 0);
    expect(useProject.getState().state.shots[0].name).toBe('Shot 2 copy');

    // Split shot 0 at 3s of 10s
    const splitId = useProject.getState().state.shots[0].id;
    useProject.getState().splitShot(splitId, 3, 10);
    const afterSplit = useProject.getState().state.shots;
    expect(afterSplit).toHaveLength(4);
    expect(afterSplit[0].timing).toEqual({ trimIn: 0, trimOut: 7 });
    expect(afterSplit[1].timing).toEqual({ trimIn: 3, trimOut: 0 });

    // Transition defaults to 0.6s when leaving 'cut'
    useProject.getState().updateTransition(afterSplit[1].id, { kind: 'crossfade' });
    expect(useProject.getState().state.shots[1].transitionIn.duration).toBe(0.6);

    // Delete down to 1 shot; deleting the last shot is a no-op
    useProject.getState().deleteShot(afterSplit[3].id);
    useProject.getState().deleteShot(afterSplit[2].id);
    useProject.getState().deleteShot(afterSplit[1].id);
    expect(useProject.getState().state.shots).toHaveLength(1);
    useProject.getState().deleteShot(useProject.getState().state.shots[0].id);
    expect(useProject.getState().state.shots).toHaveLength(1);

    // Undo restores deleted shots
    useProject.getState().undo();
    expect(useProject.getState().state.shots).toHaveLength(2);
    useProject.getState().redo();
    expect(useProject.getState().state.shots).toHaveLength(1);
  });
});
