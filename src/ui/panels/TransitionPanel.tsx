import { useEffect, useRef } from 'react';
import { useProject } from '../../state/store';
import { useUi } from '../../state/uiStore';
import { useClock } from '../../state/clockStore';
import { toast } from '../../state/toastStore';
import { sequenceTimeline } from '../../engine/timing';
import type { MorphSequence, TransitionDirection, TransitionKind } from '../../state/types';
import { ChevronLeftIcon } from '../icons/ChevronLeftIcon';
import { PlayIcon } from '../icons/PlayIcon';
import { Section } from '../controls/Section';
import { Row } from '../controls/Row';
import { Slider } from '../controls/Slider';
import { Select } from '../controls/Select';
import { ColorInput } from '../controls/ColorInput';
import { BezierCurveEditor, type CubicCurve } from '../controls/BezierCurveEditor';

const KINDS: Array<{ id: TransitionKind; label: string }> = [
  { id: 'cut', label: 'Cut' },
  { id: 'morph', label: 'Morph' },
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

const MORPH_SEQUENCES: Array<{ value: MorphSequence; label: string }> = [
  { value: 'cascade', label: 'Cascade (Front → Back)' },
  { value: 'reverse', label: 'Reverse (Back → Front)' },
  { value: 'center-out', label: 'Center Out' },
  { value: 'edges-in', label: 'Edges In' },
  { value: 'simultaneous', label: 'Simultaneous' },
];

const EASINGS = [
  { value: 'power2.inOut', label: 'power2.inOut' },
  { value: 'power1.inOut', label: 'power1.inOut' },
  { value: 'power3.inOut', label: 'power3.inOut' },
  { value: 'power2.in', label: 'power2.in' },
  { value: 'power2.out', label: 'power2.out' },
  { value: 'linear', label: 'linear' },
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
        <>
          <button
            type="button"
            className="ib panel-full"
            title="Play through this transition"
            onClick={previewTransition}
          >
            <PlayIcon size={13} />
            <span>Preview transition</span>
          </button>

          {shots.length > 2 && (
            <button
              type="button"
              className="ib ghost sm panel-full-center"
              onClick={() => {
                const clone = structuredClone(tr);
                useProject.getState().mutate(s => ({
                  ...s,
                  shots: s.shots.map((sh, i) => (i === 0 ? sh : { ...sh, transitionIn: structuredClone(clone) })),
                }));
                useProject.getState().commit();
                toast(`Applied ${tr.kind} transition to all shot joins`);
              }}
            >
              Apply to all joins
            </button>
          )}

          <Section id="x-transition" title="Settings" flat>
            <Slider
              def={{
                type: 'range',
                path: 'transition.duration',
                label: 'Duration',
                min: 0.1,
                max: 2.5,
                step: 0.05,
                def: 0.6,
                unit: 's',
              }}
              value={tr.duration || 0.6}
              onChange={v => {
                useProject.getState().updateTransition(shot.id, { duration: v }, false);
                seekToJoinMidpoint();
              }}
              onCommit={() => useProject.getState().commit()}
            />

            <Select
              def={{
                type: 'select',
                path: 'transition.easing',
                label: 'Easing',
                options: EASINGS,
                def: 'power2.inOut',
              }}
              value={tr.easing}
              onChange={v => {
                useProject.getState().updateTransition(shot.id, { easing: v });
                seekToJoinMidpoint();
              }}
              onCommit={() => {}}
            />

            <BezierCurveEditor
              label="Curve"
              value={(tr.curve as CubicCurve | undefined) ?? [0.42, 0, 0.58, 1]}
              onChange={curve => {
                useProject.getState().updateTransition(shot.id, { curve }, false);
                seekToJoinMidpoint();
              }}
              onCommit={curve => useProject.getState().updateTransition(shot.id, { curve }, true)}
            />

            {tr.kind === 'morph' && (
              <>
                <Select
                  def={{
                    type: 'select',
                    path: 'transition.morphSequence',
                    label: 'Sequence',
                    options: MORPH_SEQUENCES,
                    def: 'cascade',
                  }}
                  value={tr.morphSequence ?? 'cascade'}
                  onChange={v => {
                    useProject.getState().updateTransition(shot.id, { morphSequence: v as MorphSequence });
                    seekToJoinMidpoint();
                  }}
                  onCommit={() => {}}
                />
                {(tr.morphSequence ?? 'cascade') !== 'simultaneous' && (
                  <Slider
                    def={{
                      type: 'range',
                      path: 'transition.morphSpread',
                      label: 'Stagger',
                      min: 0,
                      max: 0.85,
                      step: 0.05,
                      def: 0.45,
                      format: 'percent',
                    }}
                    value={tr.morphSpread ?? 0.45}
                    onChange={v => {
                      useProject.getState().updateTransition(shot.id, { morphSpread: v }, false);
                      seekToJoinMidpoint();
                    }}
                    onCommit={() => useProject.getState().commit()}
                  />
                )}
              </>
            )}

            {NEEDS_DIR.has(tr.kind) && (
              <Row label="Direction">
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
              </Row>
            )}

            {NEEDS_SOFT.has(tr.kind) && (
              <Slider
                def={{
                  type: 'range',
                  path: 'transition.softness',
                  label: 'Softness',
                  min: 0,
                  max: 0.4,
                  step: 0.02,
                  def: 0.08,
                  format: 'percent',
                }}
                value={tr.softness ?? 0.08}
                onChange={v => {
                  useProject.getState().updateTransition(shot.id, { softness: v }, false);
                  seekToJoinMidpoint();
                }}
                onCommit={() => useProject.getState().commit()}
              />
            )}

            {tr.kind === 'dip' && (
              <ColorInput
                def={{
                  type: 'color',
                  path: 'transition.color',
                  label: 'Dip color',
                  def: '#000000',
                }}
                value={tr.color ?? '#000000'}
                onChange={v => {
                  useProject.getState().updateTransition(shot.id, { color: v }, false);
                  seekToJoinMidpoint();
                }}
                onCommit={() => useProject.getState().commit()}
              />
            )}
          </Section>
        </>
      )}

      {shots.length > 1 && (
        <button type="button" className="ib panel-full" onClick={applyAll}>
          Apply to all joins
        </button>
      )}
    </div>
  );
}
