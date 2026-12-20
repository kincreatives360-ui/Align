import { useEffect, useRef } from 'react';
import { useProject } from '../../state/store';
import { useUi } from '../../state/uiStore';
import { useClock } from '../../state/clockStore';
import { sequenceTimeline } from '../../engine/timing';
import type { TransitionDirection, TransitionKind } from '../../state/types';
import { ChevronLeftIcon } from '../icons/ChevronLeftIcon';
import { PlayIcon } from '../icons/PlayIcon';

const KINDS: Array<{ id: TransitionKind; label: string }> = [
  { id: 'cut', label: 'Cut' },
  { id: 'crossfade', label: 'Crossfade' },
  { id: 'dip', label: 'Dip' },
  { id: 'slide', label: 'Slide' },
  { id: 'push', label: 'Push' },
  { id: 'wipe', label: 'Wipe' },
  { id: 'zoom', label: 'Zoom' },
  { id: 'blur', label: 'Blur' },
  { id: 'iris', label: 'Iris' },
  { id: 'whip', label: 'Whip' },
];

const EASINGS = [
  'power2.inOut',
  'power1.inOut',
  'power3.inOut',
  'power2.in',
  'power2.out',
  'linear',
];

const DIRECTIONS: Array<{ id: TransitionDirection; label: string }> = [
  { id: 'left', label: '← Left' },
  { id: 'right', label: '→ Right' },
  { id: 'up', label: '↑ Up' },
  { id: 'down', label: '↓ Down' },
];

const NEEDS_DIR = new Set<TransitionKind>(['slide', 'push', 'wipe', 'whip']);
const NEEDS_SOFT = new Set<TransitionKind>(['wipe', 'iris']);

/** Right-panel inspector for editing a shot's incoming transition. */
export function TransitionPanel() {
  const shotId = useUi(s => s.transitionShotId);
  const shots = useProject(s => s.state.shots);
  const index = shots.findIndex(s => s.id === shotId);
  const shot = index >= 0 ? shots[index] : null;
  const previewTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') useUi.getState().openTransition(null);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (previewTimerRef.current !== null) window.clearTimeout(previewTimerRef.current);
    };
  }, []);

  if (!shot) {
    return (
      <div className="trans-panel">
        <button className="ib" onClick={() => useUi.getState().openTransition(null)}>
          <ChevronLeftIcon /> Back to scene
        </button>
      </div>
    );
  }

  const prevShot = shots[(index - 1 + shots.length) % shots.length];
  const tr = shot.transitionIn;
  const isLoopSeam = index === 0;

  const stepJoin = (delta: number) => {
    const nextIdx = (index + delta + shots.length) % shots.length;
    useUi.getState().openTransition(shots[nextIdx].id);
  };

  const seekToJoinMidpoint = () => {
    const nextShots = useProject.getState().state.shots;
    const seq = sequenceTimeline(nextShots);
    const join = index === 0 ? seq.seam : seq.joins.find(j => j.toIndex === index);
    if (!join || join.duration <= 0) return;
    const curT = useClock.getState().t;
    const pad = join.duration * 0.1;
    if (curT < join.start + pad || curT > join.end - pad) {
      useClock.getState().pause();
      useClock.getState().seek(join.start + join.duration * 0.5);
    }
  };

  const previewTransition = () => {
    const nextShots = useProject.getState().state.shots;
    const seq = sequenceTimeline(nextShots);
    const join = index === 0 ? seq.seam : seq.joins.find(j => j.toIndex === index);
    if (!join || join.duration <= 0) return;
    if (previewTimerRef.current !== null) window.clearTimeout(previewTimerRef.current);
    const startT = Math.max(0, join.start - 0.15);
    useClock.getState().seek(startT);
    useClock.getState().play();
    previewTimerRef.current = window.setTimeout(() => {
      useClock.getState().pause();
      previewTimerRef.current = null;
    }, Math.round((join.duration + 0.3) * 1000));
  };

  const selectKind = (kind: TransitionKind) => {
    useProject.getState().updateTransition(shot.id, { kind });
    if (kind !== 'cut') seekToJoinMidpoint();
  };

  const applyAll = () => {
    const store = useProject.getState();
    for (const s of shots) {
      store.updateTransition(s.id, tr, s.id === shots[shots.length - 1].id);
    }
  };

  return (
    <div className="trans-panel">
      <div className="trans-head">
        <button
          className="ib ghost"
          onClick={() => useUi.getState().openTransition(null)}
          aria-label="Back to scene"
        >
          <ChevronLeftIcon />
          <span>Transition</span>
        </button>
        <div className="trans-nav">
          <button className="ib" onClick={() => stepJoin(-1)} aria-label="Previous join">
            Prev
          </button>
          <button className="ib" onClick={() => stepJoin(1)} aria-label="Next join">
            Next
          </button>
        </div>
      </div>

      <div className="trans-route">
        <span>{prevShot.name} → {shot.name}</span>
        {isLoopSeam && <span className="badge">Loop seam</span>}
      </div>

      <div className="trans-grid" role="radiogroup" aria-label="Transition type">
        {KINDS.map(k => (
          <button
            key={k.id}
            type="button"
            className={`trans-kind${tr.kind === k.id ? ' on' : ''}`}
            aria-pressed={tr.kind === k.id}
            onClick={() => selectKind(k.id)}
          >
            {k.label}
          </button>
        ))}
      </div>

      {tr.kind !== 'cut' && (
        <button
          type="button"
          className="ib"
          style={{ width: '100%' }}
          title="Play through this transition"
          onClick={previewTransition}
        >
          <PlayIcon size={13} />
          <span>Preview transition</span>
        </button>
      )}

      {tr.kind !== 'cut' && (
        <div className="sec open">
          <div className="sb" style={{ display: 'flex', paddingTop: 12 }}>
            <div className="row">
              <label htmlFor="tr-dur">Duration</label>
              <div className="ctl">
                <input
                  id="tr-dur"
                  type="range"
                  min={0.1}
                  max={2.5}
                  step={0.05}
                  value={tr.duration || 0.6}
                  style={{ flex: 1 }}
                  onChange={e => {
                    useProject.getState().updateTransition(shot.id, { duration: Number(e.target.value) }, false);
                    seekToJoinMidpoint();
                  }}
                  onPointerUp={() => useProject.getState().commit()}
                />
                <span className="hint" style={{ minWidth: 38, textAlign: 'right' }}>
                  {(tr.duration || 0.6).toFixed(2)}s
                </span>
              </div>
            </div>

            <div className="row">
              <label htmlFor="tr-ease">Easing</label>
              <div className="ctl">
                <select
                  id="tr-ease"
                  className="sel"
                  value={tr.easing}
                  onChange={e => {
                    useProject.getState().updateTransition(shot.id, { easing: e.target.value });
                    seekToJoinMidpoint();
                  }}
                >
                  {EASINGS.map(ez => (
                    <option key={ez} value={ez}>{ez}</option>
                  ))}
                </select>
              </div>
            </div>

            {NEEDS_DIR.has(tr.kind) && (
              <div className="row">
                <label>Direction</label>
                <div className="sg">
                  {DIRECTIONS.map(d => (
                    <button
                      key={d.id}
                      type="button"
                      className={(tr.direction ?? 'left') === d.id ? 'on' : ''}
                      onClick={() => {
                        useProject.getState().updateTransition(shot.id, { direction: d.id });
                        seekToJoinMidpoint();
                      }}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {NEEDS_SOFT.has(tr.kind) && (
              <div className="row">
                <label htmlFor="tr-soft">Softness</label>
                <div className="ctl">
                  <input
                    id="tr-soft"
                    type="range"
                    min={0}
                    max={0.4}
                    step={0.02}
                    value={tr.softness ?? 0.08}
                    style={{ flex: 1 }}
                    onChange={e => {
                      useProject.getState().updateTransition(shot.id, { softness: Number(e.target.value) }, false);
                      seekToJoinMidpoint();
                    }}
                    onPointerUp={() => useProject.getState().commit()}
                  />
                  <span className="hint" style={{ minWidth: 38, textAlign: 'right' }}>
                    {Math.round(((tr.softness ?? 0.08) / 0.4) * 100)}%
                  </span>
                </div>
              </div>
            )}

            {tr.kind === 'dip' && (
              <div className="row">
                <label htmlFor="tr-col">Dip color</label>
                <div className="col">
                  <input
                    id="tr-col"
                    type="color"
                    value={tr.color ?? '#000000'}
                    onChange={e => {
                      useProject.getState().updateTransition(shot.id, { color: e.target.value });
                      seekToJoinMidpoint();
                    }}
                  />
                  <span className="txt" style={{ display: 'flex', alignItems: 'center' }}>
                    {tr.color ?? '#000000'}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {shots.length > 1 && (
        <button type="button" className="ib" style={{ width: '100%' }} onClick={applyAll}>
          Apply to all joins
        </button>
      )}
    </div>
  );
}
