import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react';
import type { ShotState } from '../../state/types';
import { useProject } from '../../state/store';
import { useClock } from '../../state/clockStore';
import { useUi } from '../../state/uiStore';
import { sequenceTimeline, shotBaseDuration } from '../../engine/timing';
import { getBeatMarkers, snapThresholdSec, snapTime } from '../../engine/timelineSnap';
import { renderShotThumb } from '../../render/thumbnailManager';
import { ResetIcon } from '../icons/ResetIcon';
import { CheckIcon } from '../icons/CheckIcon';

interface Props {
  shot: ShotState;
}

const MIN_REMAINING = 0.2;

/**
 * Single-shot Trim Mode track: 1s ruler, dimmed cut regions, and
 * keyboard-accessible In/Out slider handles.
 */
export function TrimTrack({ shot }: Props) {
  const stripRef = useRef<HTMLDivElement>(null);
  const [frames, setFrames] = useState<string[]>([]);
  const clockT = useClock(s => s.t);
  const shots = useProject(s => s.state.shots);
  const frameAspect = useProject(s => s.state.frame.aspect);
  const baseDur = shotBaseDuration(shot);
  const fps = shot.animation.previewFps || 60;
  const frameStep = 1 / fps;

  const trimIn = Math.max(0, Math.min(baseDur - MIN_REMAINING, shot.timing.trimIn));
  const trimOut = Math.max(0, Math.min(baseDur - trimIn - MIN_REMAINING, shot.timing.trimOut));
  const inFrac = baseDur > 0 ? trimIn / baseDur : 0;
  const outFrac = baseDur > 0 ? (baseDur - trimOut) / baseDur : 1;

  const seq = sequenceTimeline(shots);
  const span = seq.shots.find(s => s.shot.id === shot.id);
  const localPlayhead = span ? Math.max(0, Math.min(baseDur, trimIn + (clockT - span.start))) : trimIn;
  const playheadFrac = baseDur > 0 ? localPlayhead / baseDur : 0;

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      const project = useProject.getState().state;
      const count = 6;
      const urls: string[] = [];
      for (let i = 0; i < count; i++) {
        const url = renderShotThumb(project, shot, ((i + 0.5) / count) * baseDur);
        if (url) urls.push(url);
      }
      if (!cancelled && urls.length > 0) setFrames(urls);
    }, 30);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [shot.id, shot.templateId, baseDur, frameAspect]);

  const ticks: number[] = [];
  const step = baseDur > 16 ? 2 : 1;
  for (let s = 0; s <= baseDur; s += step) ticks.push(s);

  const startHandleDrag = (edge: 'in' | 'out') => (e: ReactPointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const target = e.currentTarget;
    target.setPointerCapture(e.pointerId);

    const updateFromClientX = (clientX: number, shiftKey = false) => {
      const strip = stripRef.current;
      if (!strip) return;
      const rect = strip.getBoundingClientRect();
      const frac = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
      let t = frac * baseDur;
      if (useUi.getState().snapToGrid && !shiftKey) {
        const grid: number[] = [];
        for (let s = 0; s <= baseDur + 1e-4; s += 0.5) grid.push(Number(s.toFixed(3)));
        for (const b of getBeatMarkers(useProject.getState().state.audio, baseDur)) grid.push(b);
        t = snapTime(t, grid, snapThresholdSec(baseDur, rect.width));
      }
      if (edge === 'in') {
        const nextIn = Math.max(0, Math.min(baseDur - trimOut - MIN_REMAINING, t));
        useProject.getState().updateShotTiming(shot.id, { trimIn: Number(nextIn.toFixed(2)) }, false);
      } else {
        const nextOut = Math.max(0, Math.min(baseDur - trimIn - MIN_REMAINING, baseDur - t));
        useProject.getState().updateShotTiming(shot.id, { trimOut: Number(nextOut.toFixed(2)) }, false);
      }
    };

    const move = (ev: PointerEvent) => updateFromClientX(ev.clientX, ev.shiftKey);
    const up = () => {
      target.removeEventListener('pointermove', move);
      target.removeEventListener('pointerup', up);
      target.removeEventListener('pointercancel', up);
      useProject.getState().commit();
    };
    target.addEventListener('pointermove', move);
    target.addEventListener('pointerup', up);
    target.addEventListener('pointercancel', up);
  };

  const onHandleKey = (edge: 'in' | 'out') => (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const mult = e.shiftKey ? 10 : 1;
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const delta = (e.key === 'ArrowRight' ? 1 : -1) * frameStep * mult;
    if (edge === 'in') {
      const nextIn = Math.max(0, Math.min(baseDur - trimOut - MIN_REMAINING, trimIn + delta));
      useProject.getState().updateShotTiming(shot.id, { trimIn: Number(nextIn.toFixed(3)) });
    } else {
      const nextOut = Math.max(0, Math.min(baseDur - trimIn - MIN_REMAINING, trimOut - delta));
      useProject.getState().updateShotTiming(shot.id, { trimOut: Number(nextOut.toFixed(3)) });
    }
  };

  return (
    <div className="tl-trim">
      <div className="tl-trim-head">
        <span className="hint">
          Trimming <b>{shot.name}</b> · {(baseDur - trimIn - trimOut).toFixed(2)}s of {baseDur.toFixed(2)}s
        </span>
        <div className="tl-trim-btns">
          <button
            type="button"
            className="ib tl-icon"
            aria-label="Reset trim"
            title="Reset trim to full shot"
            onClick={() => useProject.getState().updateShotTiming(shot.id, { trimIn: 0, trimOut: 0 })}
          >
            <ResetIcon />
          </button>
          <button
            type="button"
            className="btn-primary tl-icon"
            aria-label="Done"
            title="Done trimming"
            onClick={() => useUi.getState().closeTrim()}
          >
            <CheckIcon />
          </button>
        </div>
      </div>

      <div className="tl-ruler">
        {ticks
          .filter((s, idx) => {
            if (idx === ticks.length - 2 && (baseDur - s) / baseDur < 0.1) return false;
            return true;
          })
          .map((s, idx, arr) => (
            <div
              key={s}
              className={`tl-tick${s === 0 ? ' start' : ''}${idx === arr.length - 1 && s / baseDur > 0.9 ? ' end' : ''}`}
              style={{ left: `${(s / baseDur) * 100}%` }}
            >
              {s}s
            </div>
          ))}
      </div>

      <div
        ref={stripRef}
        className="tl-trim-strip"
        onPointerDown={e => {
          if (!span) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
          const targetLocal = frac * baseDur;
          useClock.getState().pause();
          useClock.getState().seek(Math.max(0, span.start + (targetLocal - trimIn)));
        }}
      >
        <div className="tl-trim-bg">
          {frames.length > 0 && (
            <span className="tl-frames" aria-hidden="true">
              {frames.map((src, i) => (
                <img key={i} src={src} alt="" />
              ))}
            </span>
          )}
          <div className="tl-trim-cut" style={{ left: 0, width: `${inFrac * 100}%` }} />
          <div className="tl-trim-cut" style={{ left: `${outFrac * 100}%`, right: 0 }} />
        </div>
        <div className="tl-trim-playhead" style={{ left: `${playheadFrac * 100}%` }} aria-hidden="true" />
        <div
          className="tl-trim-range"
          style={{ left: `${inFrac * 100}%`, width: `${Math.max(0, outFrac - inFrac) * 100}%` }}
        >
          <div
            className="tl-trim-handle in"
            role="slider"
            tabIndex={0}
            aria-label="Trim in"
            aria-valuemin={0}
            aria-valuemax={Number((baseDur - trimOut - MIN_REMAINING).toFixed(2))}
            aria-valuenow={Number(trimIn.toFixed(2))}
            aria-valuetext={`${trimIn.toFixed(2)}s`}
            onPointerDown={startHandleDrag('in')}
            onKeyDown={onHandleKey('in')}
          />
          <div
            className="tl-trim-handle out"
            role="slider"
            tabIndex={0}
            aria-label="Trim out"
            aria-valuemin={Number((trimIn + MIN_REMAINING).toFixed(2))}
            aria-valuemax={Number(baseDur.toFixed(2))}
            aria-valuenow={Number((baseDur - trimOut).toFixed(2))}
            aria-valuetext={`${(baseDur - trimOut).toFixed(2)}s`}
            onPointerDown={startHandleDrag('out')}
            onKeyDown={onHandleKey('out')}
          />
        </div>
      </div>
    </div>
  );
}
