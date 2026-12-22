import { useEffect, useRef, useState } from 'react';
import type { DragEvent, MouseEvent, PointerEvent as ReactPointerEvent } from 'react';
import type { ShotSpan } from '../../engine/timing';
import { sequenceTimeline } from '../../engine/timing';
import { getSnapTargets, snapThresholdSec, snapTime } from '../../engine/timelineSnap';
import { useProject } from '../../state/store';
import { useClock } from '../../state/clockStore';
import { useUi } from '../../state/uiStore';
import { toast } from '../../state/toastStore';
import { renderShotThumb } from '../../render/thumbnailManager';
import { ScissorsIcon } from '../icons/ScissorsIcon';
import { CloseIcon } from '../icons/CloseIcon';

interface Props {
  span: ShotSpan;
  totalDuration: number;
  active: boolean;
  canDelete: boolean;
  joinDuration: number;
  hasOutgoingJoin: boolean;
  trackWidthPx: number;
  onDragStart: (index: number) => void;
  onDropOn: (index: number) => void;
}

const MIN_DURATION = 0.2;

/**
 * A single shot block on the multishot timeline track.
 * Supports click-to-select, double-click-to-trim, drag-to-reorder,
 * direct edge-trim handles when active, and hover delete.
 */
export function ShotClip({
  span,
  totalDuration,
  active,
  canDelete,
  joinDuration,
  hasOutgoingJoin,
  trackWidthPx,
  onDragStart,
  onDropOn,
}: Props) {
  const { shot, index, baseDuration, duration, start, end } = span;
  const frameAspect = useProject(s => s.state.frame.aspect);
  const [frames, setFrames] = useState<string[]>([]);
  const edgeDraggingRef = useRef(false);
  const leftPct = totalDuration > 0 ? (start / totalDuration) * 100 : 0;
  const visualEnd = totalDuration > 0 ? Math.min(end, totalDuration) : end;
  const widthPct = totalDuration > 0 ? Math.max(0, (visualEnd - start) / totalDuration) * 100 : 100;
  const clipPixelWidth = (widthPct / 100) * Math.max(200, trackWidthPx);
  const [aw, ah] = (frameAspect || '5:4').split(':').map(Number);
  const idealTileW = Math.max(28, Math.min(84, Math.round(48 * (aw > 0 && ah > 0 ? aw / ah : 1.25))));
  const tileCount = Math.max(2, Math.min(20, Math.round(clipPixelWidth / idealTileW)));
  const fadePct = duration > 0 && joinDuration > 0 ? Math.min(100, (joinDuration / duration) * 100) : 0;
  const isTrimmed = (shot.timing.trimIn ?? 0) > 0 || (shot.timing.trimOut ?? 0) > 0;

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      const project = useProject.getState().state;
      const urls: string[] = [];
      for (let i = 0; i < tileCount; i++) {
        const localT = (shot.timing.trimIn ?? 0) + ((i + 0.5) / tileCount) * duration;
        const url = renderShotThumb(project, shot, localT);
        if (url) urls.push(url);
      }
      if (!cancelled && urls.length > 0) setFrames(urls);
    }, 40);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [shot.id, shot.templateId, shot.style.bg.mode, shot.style.bg.c[0], shot.media.images.length, duration, tileCount, frameAspect]);

  const select = (e: MouseEvent) => {
    e.stopPropagation();
    useProject.getState().selectShot(shot.id);
    useClock.getState().seek(start);
  };

  const openTrim = (e: MouseEvent) => {
    e.stopPropagation();
    useProject.getState().selectShot(shot.id);
    useUi.getState().openTrim(shot.id);
  };

  const remove = (e: MouseEvent) => {
    e.stopPropagation();
    if (!canDelete) return;
    useProject.getState().deleteShot(shot.id);
    toast(`${shot.name} deleted · Ctrl+Z to undo`);
  };

  const startEdgeTrim = (edge: 'in' | 'out') => (e: ReactPointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.preventDefault();
    edgeDraggingRef.current = true;
    const target = e.currentTarget;
    target.setPointerCapture(e.pointerId);
    const startX = e.clientX;
    const initialIn = shot.timing.trimIn;
    const initialOut = shot.timing.trimOut;
    const initialSpeed = shot.animation.speed || 1;
    const unscaledBase = baseDuration * initialSpeed;
    const pxPerSec = trackWidthPx > 0 && totalDuration > 0 ? trackWidthPx / totalDuration : 30;

    const move = (ev: PointerEvent) => {
      const dt = (ev.clientX - startX) / pxPerSec;
      const proj = useProject.getState().state;
      const ui = useUi.getState();
      const seq = sequenceTimeline(proj.shots);
      const targets = ui.snapToGrid && !ev.shiftKey ? getSnapTargets(seq, totalDuration, proj.audio, ui.timelineZoom) : [];
      const thresh = snapThresholdSec(totalDuration, trackWidthPx);
      if (edge === 'in') {
        let nextIn = Math.max(0, Math.min(baseDuration - initialOut - MIN_DURATION, initialIn + dt));
        if (targets.length > 0) {
          const rawSeq = start + (nextIn - initialIn);
          const snapped = snapTime(rawSeq, targets, thresh);
          nextIn = Math.max(0, Math.min(baseDuration - initialOut - MIN_DURATION, initialIn + (snapped - start)));
        }
        useProject.getState().updateShotTiming(shot.id, { trimIn: Number(nextIn.toFixed(2)) }, false);
      } else if (ev.altKey || (initialOut <= 0.001 && dt > 0)) {
        // Alt+Drag or dragging past baseDuration stretches/compresses shot speed
        let rawEnd = Math.max(start + 0.5, end + dt);
        if (targets.length > 0) rawEnd = Math.max(start + 0.5, snapTime(rawEnd, targets, thresh));
        const targetEff = Math.max(0.5, rawEnd - start);
        const nextSpeed = Math.max(0.25, Math.min(4, unscaledBase / (targetEff + initialIn)));
        useProject.getState().updateShotSpeed(shot.id, nextSpeed, false);
      } else {
        let nextOut = Math.max(0, Math.min(baseDuration - initialIn - MIN_DURATION, initialOut - dt));
        if (targets.length > 0) {
          const rawSeq = end - (nextOut - initialOut);
          const snapped = snapTime(rawSeq, targets, thresh);
          nextOut = Math.max(0, Math.min(baseDuration - initialIn - MIN_DURATION, initialOut - (snapped - end)));
        }
        useProject.getState().updateShotTiming(shot.id, { trimOut: Number(nextOut.toFixed(2)) }, false);
      }
    };

    const up = () => {
      edgeDraggingRef.current = false;
      target.removeEventListener('pointermove', move);
      target.removeEventListener('pointerup', up);
      target.removeEventListener('pointercancel', up);
      useProject.getState().commit();
    };
    target.addEventListener('pointermove', move);
    target.addEventListener('pointerup', up);
    target.addEventListener('pointercancel', up);
  };

  const handleDragStart = (e: DragEvent<HTMLDivElement>) => {
    if (edgeDraggingRef.current) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(index));
    onDragStart(index);
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    onDropOn(index);
  };

  return (
    <div
      className={`tl-clip${active ? ' on' : ''}${joinDuration > 0 ? ' joined' : ''}${hasOutgoingJoin ? ' followed' : ''}`}
      style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
      draggable
      onClick={select}
      onDoubleClick={openTrim}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      title={`${shot.name} · ${duration.toFixed(2)}s (double-click to open layers & trim)`}
    >
      {frames.length > 0 && (
        <span className="tl-frames" aria-hidden="true">
          {frames.map((src, i) => (
            <img key={i} src={src} alt="" />
          ))}
        </span>
      )}
      {fadePct > 0 && (
        <span className="tl-fade" style={{ width: `${fadePct}%` }} aria-hidden="true" />
      )}
      <span className="tl-pill name">
        {shot.name}
        {(shot.layers?.length ?? 0) > 0 && (
          <span className="tl-clip-layers" title={`${(shot.layers?.length ?? 0) + 1} layers inside shot`}>
            · {(shot.layers?.length ?? 0) + 1}L
          </span>
        )}
      </span>
      {active && (
        <button
          type="button"
          className={`tl-pill speed${Math.abs((shot.animation.speed || 1) - 1) > 0.01 ? ' on' : ''}`}
          title="Cycle shot speed (1× → 0.5× → 2×)"
          aria-label={`Shot speed ${Number((shot.animation.speed || 1).toFixed(2))}x`}
          onPointerDown={e => e.stopPropagation()}
          onClick={e => {
            e.stopPropagation();
            const cur = shot.animation.speed || 1;
            const next = Math.abs(cur - 1) < 0.05 ? 0.5 : Math.abs(cur - 0.5) < 0.05 ? 2 : 1;
            useProject.getState().updateShotSpeed(shot.id, next);
          }}
        >
          {Number((shot.animation.speed || 1).toFixed(2))}×
        </button>
      )}
      <span className="tl-pill len" title={isTrimmed ? 'Trimmed duration' : 'Shot duration'}>
        {isTrimmed && <ScissorsIcon size={10} />}
        {duration.toFixed(2)}s
      </span>

      {active && (
        <>
          <div
            className="tl-edge in"
            draggable={false}
            title="Drag to trim start"
            onPointerDown={startEdgeTrim('in')}
          />
          <div
            className="tl-edge out"
            draggable={false}
            title="Drag to trim end · Drag right or Alt+Drag to stretch speed"
            onPointerDown={startEdgeTrim('out')}
          />
        </>
      )}

      {canDelete && (
        <button
          type="button"
          className="tl-remove"
          aria-label={`Delete ${shot.name}`}
          title={`Delete ${shot.name}`}
          onPointerDown={e => e.stopPropagation()}
          onClick={remove}
        >
          <CloseIcon size={10} />
        </button>
      )}
    </div>
  );
}
