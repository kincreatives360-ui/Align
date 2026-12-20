import { useEffect, useState } from 'react';
import type { DragEvent, MouseEvent, PointerEvent as ReactPointerEvent } from 'react';
import type { ShotSpan } from '../../engine/timing';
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
    const target = e.currentTarget;
    target.setPointerCapture(e.pointerId);
    const startX = e.clientX;
    const initialIn = shot.timing.trimIn;
    const initialOut = shot.timing.trimOut;
    const pxPerSec = trackWidthPx > 0 && totalDuration > 0 ? trackWidthPx / totalDuration : 30;

    const move = (ev: PointerEvent) => {
      const dt = (ev.clientX - startX) / pxPerSec;
      if (edge === 'in') {
        const nextIn = Math.max(0, Math.min(baseDuration - initialOut - MIN_DURATION, initialIn + dt));
        useProject.getState().updateShotTiming(shot.id, { trimIn: Number(nextIn.toFixed(2)) }, false);
      } else {
        const nextOut = Math.max(0, Math.min(baseDuration - initialIn - MIN_DURATION, initialOut - dt));
        useProject.getState().updateShotTiming(shot.id, { trimOut: Number(nextOut.toFixed(2)) }, false);
      }
    };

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

  const handleDragStart = (e: DragEvent<HTMLDivElement>) => {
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
      title={`${shot.name} · ${duration.toFixed(2)}s (double-click to trim)`}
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
      <span className="tl-pill name">{shot.name}</span>
      <span className="tl-pill len" title={isTrimmed ? 'Trimmed duration' : 'Shot duration'}>
        {isTrimmed && <ScissorsIcon size={10} />}
        {duration.toFixed(2)}s
      </span>

      {active && (
        <>
          <div
            className="tl-edge in"
            title="Drag to trim start"
            onPointerDown={startEdgeTrim('in')}
          />
          <div
            className="tl-edge out"
            title="Drag to trim end"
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
