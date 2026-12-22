import { create } from 'zustand';
import { useProject } from './store';
import { useUi } from './uiStore';
import { sequenceTimeline } from '../engine/timing';

/**
 * The playhead.
 *
 * Time is deliberately *not* part of `ProjectState`: it is not project data,
 * it must never be saved to a file, and it must never appear in an undo
 * snapshot. Keeping it here also means dragging the scrubber does not touch
 * the undo stack at all.
 */
interface ClockStore {
  /** Current playhead position in seconds. */
  t: number;
  playing: boolean;

  advance: (dt: number) => void;
  seek: (t: number) => void;
  toggle: () => void;
  play: () => void;
  pause: () => void;
  restart: () => void;
}

function markDirty() {
  useProject.getState().markDirty();
}

export const useClock = create<ClockStore>((set, get) => ({
  t: 0,
  playing: false,

  advance: dt => {
    const wa = useUi.getState().workArea;
    let next = get().t + dt;
    if (wa.enabled && (wa.in !== null || wa.out !== null)) {
      const total = sequenceTimeline(useProject.getState().state.shots).totalDuration;
      if (total > 0) {
        const loopIn = Math.max(0, wa.in ?? 0);
        const loopOut = Math.min(total, wa.out ?? total);
        const span = loopOut - loopIn;
        if (span > 0.1 && (next < loopIn || next >= loopOut)) {
          next = loopIn + (((next - loopIn) % span + span) % span);
        }
      }
    }
    set({ t: next });
    markDirty();
  },
  seek: t => {
    set({ t: Math.max(0, t) });
    markDirty();
  },
  toggle: () => {
    set({ playing: !get().playing });
    markDirty();
  },
  play: () => {
    set({ playing: true });
    markDirty();
  },
  pause: () => {
    set({ playing: false });
    markDirty();
  },
  restart: () => {
    const wa = useUi.getState().workArea;
    const startT = wa.enabled && wa.in !== null ? wa.in : 0;
    set({ t: startT });
    markDirty();
  },
}));
