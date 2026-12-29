import { useState } from 'react';
import { useProject } from '../../state/store';
import { CloseIcon } from '../icons/CloseIcon';
import { useClock } from '../../state/clockStore';
import { getActiveShot } from '../../state/shots';
import { getPath } from '../../state/path';
import { resolveAtTime, sequenceTimeline, shotEffectiveDuration } from '../../engine/timing';
import type { Keyframe } from '../../state/types';
import { Section } from '../controls/Section';
import { Select } from '../controls/Select';
import { BezierCurveEditor, type CubicCurve } from '../controls/BezierCurveEditor';

const KEYFRAME_PARAMS = [
  { value: 'style.camera.zoom', label: 'Camera Zoom' },
  { value: 'style.camera.orbit', label: 'Camera Orbit' },
  { value: 'style.camera.tilt', label: 'Camera Tilt' },
  { value: 'style.card.opacity', label: 'Card Opacity' },
  { value: 'style.fx.bloom', label: 'Bloom Glow' },
  { value: 'style.blur.depth', label: 'Depth Blur' },
];

const DEFAULT_CURVE: CubicCurve = [0.42, 0, 0.58, 1];

/**
 * Keyframe & easing curve controls for the active shot.
 * Stores normalized (0..1) keyframes per parameter in `shot.keyframes`
 * and shot-level cubic-bezier easing in `shot.easingCurve`.
 */
export function KeyframesSection() {
  const state = useProject(s => s.state);
  const t = useClock(s => s.t);
  const [param, setParam] = useState<string>(KEYFRAME_PARAMS[0].value);
  const [selectedKfTime, setSelectedKfTime] = useState<number | null>(null);

  const activeShot = getActiveShot(state);
  const seq = sequenceTimeline(state.shots);
  const span = seq.shots.find(s => s.shot.id === activeShot.id);
  const resolved = resolveAtTime(state.shots, t);

  const localTime =
    resolved && resolved.primary.shot.id === activeShot.id
      ? resolved.primary.localTime
      : Math.max(0, Math.min(span?.duration ?? 6, t - (span?.start ?? 0)));
  const duration = Math.max(0.1, span?.duration ?? shotEffectiveDuration(activeShot));
  const normT = Number(Math.min(1, Math.max(0, localTime / duration)).toFixed(3));

  const keyframesMap = activeShot.keyframes ?? {};
  const list: Keyframe[] = keyframesMap[param] ?? [];
  const totalCount = Object.values(keyframesMap).reduce((sum, arr) => sum + arr.length, 0);
  const shotCurve: CubicCurve = activeShot.easingCurve ?? DEFAULT_CURVE;
  const selectedIdx = selectedKfTime !== null ? list.findIndex(k => k.time === selectedKfTime) : -1;
  const editingSegment = selectedIdx >= 0 && selectedIdx < list.length - 1;
  const activeCurve: CubicCurve = editingSegment ? (list[selectedIdx].curve ?? shotCurve) : shotCurve;
  const curveLabel = editingSegment
    ? `Segment ${Math.round(list[selectedIdx].time * 100)}% → ${Math.round(list[selectedIdx + 1].time * 100)}% curve`
    : 'Default interpolation curve';

  const updateShot = (updater: (shot: typeof activeShot) => typeof activeShot, commitNow = true) => {
    useProject.getState().mutate(s => ({
      ...s,
      shots: s.shots.map(sh => (sh.id === activeShot.id ? updater(sh) : sh)),
    }));
    if (commitNow) useProject.getState().commit();
  };

  const upsertKeyframe = () => {
    const rawVal = getPath(state, param);
    const value = typeof rawVal === 'number' && Number.isFinite(rawVal) ? Number(rawVal.toFixed(3)) : 0;

    updateShot(sh => {
      const prev = sh.keyframes?.[param] ?? [];
      const filtered = prev.filter(k => Math.abs(k.time - normT) > 0.015);
      const nextList: Keyframe[] = [...filtered, { time: normT, value }].sort((a, b) => a.time - b.time);
      return {
        ...sh,
        keyframes: { ...(sh.keyframes ?? {}), [param]: nextList },
      };
    });
  };

  const removeKeyframe = (kfTime: number) => {
    updateShot(sh => {
      const prev = sh.keyframes?.[param] ?? [];
      const nextList = prev.filter(k => k.time !== kfTime);
      const nextMap = { ...(sh.keyframes ?? {}) };
      if (nextList.length === 0) delete nextMap[param];
      else nextMap[param] = nextList;
      return { ...sh, keyframes: nextMap };
    });
  };

  const resetAll = () => {
    updateShot(sh => ({ ...sh, keyframes: {}, easingCurve: undefined }));
  };

  return (
    <Section
      id="keyframes"
      title="Keyframes & Easing"
      subtitle={totalCount > 0 ? `${totalCount} keyframe${totalCount === 1 ? '' : 's'}` : undefined}
      flat
      modified={totalCount > 0 || Boolean(activeShot.easingCurve)}
      onReset={resetAll}
    >
      <Select
        def={{
          type: 'select',
          path: 'keyframes.param',
          label: 'Property',
          options: KEYFRAME_PARAMS,
          def: KEYFRAME_PARAMS[0].value,
        }}
        value={param}
        onChange={setParam}
        onCommit={() => {}}
      />

      <div className="kf-bar">
        <span className="kf-time">
          @ {Math.round(normT * 100)}% ({localTime.toFixed(1)}s)
        </span>
        <button
          type="button"
          className="ib kf-add"
          onClick={upsertKeyframe}
          title="Record current property value at the playhead time"
        >
          + Keyframe
        </button>
      </div>

      {list.length > 0 ? (
        <div className="kf-list">
          {list.map((kf, idx) => {
            const isSel = selectedKfTime === kf.time;
            const hasNext = idx < list.length - 1;
            return (
              <div key={kf.time} className={`kf-chip${isSel ? ' on' : ''}`}>
                <button
                  type="button"
                  className="kf-chip-jump"
                  onClick={() => {
                    setSelectedKfTime(isSel ? null : kf.time);
                    const start = span?.start ?? 0;
                    useClock.getState().pause();
                    useClock.getState().seek(start + kf.time * duration);
                  }}
                  title={hasNext ? 'Seek and edit this segment easing curve' : 'Seek playhead to this keyframe'}
                >
                  {Math.round(kf.time * 100)}% · {kf.value}
                </button>
                <button
                  type="button"
                  className="kf-chip-del"
                  aria-label={`Delete keyframe at ${Math.round(kf.time * 100)}%`}
                  onClick={() => {
                    if (isSel) setSelectedKfTime(null);
                    removeKeyframe(kf.time);
                  }}
                >
                  <CloseIcon size={11} />
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="hint">
          Adjust a property above, scrub the timeline, and click + Keyframe to animate it across this shot.
        </p>
      )}

      <BezierCurveEditor
        label={curveLabel}
        value={activeCurve}
        onChange={next => {
          if (editingSegment && selectedKfTime !== null) {
            updateShot(sh => ({
              ...sh,
              keyframes: {
                ...(sh.keyframes ?? {}),
                [param]: (sh.keyframes?.[param] ?? []).map(k =>
                  k.time === selectedKfTime ? { ...k, curve: next } : k,
                ),
              },
            }), false);
          } else {
            updateShot(sh => ({ ...sh, easingCurve: next }), false);
          }
        }}
        onCommit={next => {
          if (editingSegment && selectedKfTime !== null) {
            updateShot(sh => ({
              ...sh,
              keyframes: {
                ...(sh.keyframes ?? {}),
                [param]: (sh.keyframes?.[param] ?? []).map(k =>
                  k.time === selectedKfTime ? { ...k, curve: next } : k,
                ),
              },
            }), true);
          } else {
            updateShot(sh => ({ ...sh, easingCurve: next }), true);
          }
        }}
      />
    </Section>
  );
}
