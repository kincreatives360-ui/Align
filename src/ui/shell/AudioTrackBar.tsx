import { useProject } from '../../state/store';
import { useClock } from '../../state/clockStore';
import { syncAudioPlayback } from '../../media/audio';
import { shotEffectiveDuration } from '../../engine/timing';
import { toast } from '../../state/toastStore';
import { CloseIcon } from '../icons/CloseIcon';
import { Switch } from '../controls/Toggle';

interface Props {
  totalDuration: number;
}

/**
 * Audio track bar docked inside the timeline:
 * displays decoded RMS waveform bars, estimated beat markers, playhead cursor,
 * volume, beat-reactive modulation toggle, BPM adjustment, and remove button.
 */
export function AudioTrackBar({ totalDuration }: Props) {
  const audio = useProject(s => s.state.audio);
  const t = useClock(s => s.t);

  if (!audio) return null;

  const spanDuration = Math.max(0.1, totalDuration);
  const playheadPct = Math.min(100, Math.max(0, (t / spanDuration) * 100));

  const bpm = Math.max(40, Math.min(240, audio.beatBpm || 120));
  const beatStep = 60 / bpm;
  const beatMarks: number[] = [];
  for (let bt = beatStep; bt < spanDuration && beatMarks.length < 120; bt += beatStep) {
    beatMarks.push((bt / spanDuration) * 100);
  }

  const updateAudio = (patch: Partial<typeof audio>, commitNow = true) => {
    useProject.getState().mutate(s => ({
      ...s,
      audio: s.audio ? { ...s.audio, ...patch } : null,
    }));
    if (commitNow) useProject.getState().commit();
  };

  const syncCutsToBeats = () => {
    const beatPeriod = 60 / Math.max(40, bpm);
    const curShots = useProject.getState().state.shots;
    useProject.getState().mutate(s => ({
      ...s,
      shots: s.shots.map(sh => {
        const eff = shotEffectiveDuration(sh);
        const beats = Math.max(2, Math.round(eff / beatPeriod));
        const snappedDur = Number((beats * beatPeriod).toFixed(2));
        const tr = sh.transitionIn.kind !== 'cut'
          ? { ...sh.transitionIn, duration: Number(Math.min(snappedDur * 0.4, beatPeriod).toFixed(2)) }
          : sh.transitionIn;
        return {
          ...sh,
          animation: { ...sh.animation, duration: snappedDur },
          timing: { trimIn: 0, trimOut: 0 },
          transitionIn: tr,
        };
      }),
    }));
    useProject.getState().commit();
    toast(`Synced ${curShots.length} shot${curShots.length === 1 ? '' : 's'} to ${bpm} BPM`);
  };

  return (
    <div className="audio-bar">
      <div className="audio-meta">
        <span className="audio-name" title={audio.name}>
          {audio.name}
        </span>
        <span className="audio-bpm" title="Detected tempo (editable)">
          {bpm} BPM
        </span>
        <button
          type="button"
          className="ib ghost sm"
          title="Snap shot durations and transitions to detected audio beats"
          onClick={syncCutsToBeats}
        >
          Sync cuts
        </button>
        <label className="audio-vol" title="Audio volume">
          <span>Vol</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={audio.volume}
            onChange={e => updateAudio({ volume: Number(e.target.value) }, false)}
            onPointerUp={() => useProject.getState().commit()}
          />
        </label>
        <div className="audio-react" title="Pulse camera zoom & bloom on detected beats">
          <span>Beat react</span>
          <Switch
            checked={audio.beatReact > 0}
            label="Toggle beat-reactive modulation"
            onChange={next => updateAudio({ beatReact: next ? 1 : 0 })}
          />
        </div>
        <div className="audio-bands" role="group" aria-label="Frequency band">
          {(
            [
              { id: 'full', label: 'Full' },
              { id: 'bass', label: 'Bass' },
              { id: 'mid', label: 'Mid' },
              { id: 'treble', label: 'High' },
            ] as const
          ).map(b => (
            <button
              key={b.id}
              type="button"
              className={`audio-band${(audio.reactBand ?? 'bass') === b.id ? ' on' : ''}`}
              onClick={() => updateAudio({ reactBand: b.id })}
            >
              {b.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="ib ghost audio-del"
          aria-label="Remove audio track"
          title="Remove audio track"
          onClick={() => {
            syncAudioPlayback(null, 0, false);
            useProject.getState().mutate(s => ({ ...s, audio: null }));
            useProject.getState().commit();
          }}
        >
          <CloseIcon size={12} />
        </button>
      </div>

      <div
        className="audio-wave"
        role="slider"
        aria-label="Audio waveform scrub"
        aria-valuemin={0}
        aria-valuemax={Number(spanDuration.toFixed(2))}
        aria-valuenow={Number(t.toFixed(2))}
        tabIndex={0}
        onPointerDown={e => {
          const rect = e.currentTarget.getBoundingClientRect();
          if (rect.width <= 0) return;
          const frac = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
          useClock.getState().seek(frac * spanDuration);
        }}
        onKeyDown={e => {
          const step = e.shiftKey ? Math.max(0.5, spanDuration * 0.1) : Math.max(0.1, spanDuration * 0.02);
          if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
            e.preventDefault();
            useClock.getState().seek(Math.min(spanDuration, t + step));
          } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
            e.preventDefault();
            useClock.getState().seek(Math.max(0, t - step));
          } else if (e.key === 'Home') {
            e.preventDefault();
            useClock.getState().seek(0);
          } else if (e.key === 'End') {
            e.preventDefault();
            useClock.getState().seek(spanDuration);
          }
        }}
      >
        {(
          (audio.reactBand === 'bass' && audio.bass?.length)
            ? audio.bass
            : (audio.reactBand === 'mid' && audio.mid?.length)
              ? audio.mid
              : (audio.reactBand === 'treble' && audio.treble?.length)
                ? audio.treble
                : audio.peaks
        ).map((peak, idx) => (
          <span
            key={idx}
            className="audio-peak"
            style={{ height: `${Math.max(12, Math.round(peak * 100))}%` }}
          />
        ))}
        {beatMarks.map((pct, i) => (
          <span
            key={i}
            className="audio-beat"
            style={{ left: `${pct}%` }}
            aria-hidden="true"
          />
        ))}
        <span
          className="audio-playhead"
          style={{ left: `${playheadPct}%` }}
          aria-hidden="true"
        />
      </div>
    </div>
  );
}
