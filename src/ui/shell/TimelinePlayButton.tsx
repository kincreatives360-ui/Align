import { useClock } from '../../state/clockStore';
import { PlayIcon } from '../icons/PlayIcon';
import { PauseIcon } from '../icons/PauseIcon';

/** Play / pause on the timeline itself. */
export function TimelinePlayButton() {
  const playing = useClock(s => s.playing);

  return (
    <button
      className="ib ghost tl-icon"
      aria-label={playing ? 'Pause' : 'Play'}
      title={playing ? 'Pause (Space)' : 'Play (Space)'}
      onClick={() => useClock.getState().toggle()}
    >
      {playing ? <PauseIcon size={14} /> : <PlayIcon size={14} />}
    </button>
  );
}
