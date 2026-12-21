import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, WheelEvent as ReactWheelEvent } from 'react';
import { useClock } from '../../state/clockStore';
import { useProject } from '../../state/store';
import { useUi } from '../../state/uiStore';
import { toast } from '../../state/toastStore';
import {
  formatTime,
  resolveAtTime,
  sequenceTimeline,
  shotBaseDuration,
  wrapTime,
} from '../../engine/timing';
import { TimelinePlayButton } from './TimelinePlayButton';
import { ShotClip } from './ShotClip';
import { TrimTrack } from './TrimTrack';
import { AudioTrackBar } from './AudioTrackBar';
import { ingestAudioFile } from '../../media/audio';
import { LockIcon } from '../icons/LockIcon';
import { ZoomOutIcon } from '../icons/ZoomOutIcon';
import { ZoomInIcon } from '../icons/ZoomInIcon';
import { RestartIcon } from '../icons/RestartIcon';
import { ChevronLeftIcon } from '../icons/ChevronLeftIcon';
import { ChevronRightIcon } from '../icons/ChevronRightIcon';
import { SplitIcon } from '../icons/SplitIcon';
import { ScissorsIcon } from '../icons/ScissorsIcon';
import { CopyIcon } from '../icons/CopyIcon';
import { PlusIcon } from '../icons/PlusIcon';
import { TransitionIcon } from '../icons/TransitionIcon';

function rulerStep(totalDuration: number, zoom: number): number {
  const effective = totalDuration / Math.max(1, zoom);
  if (effective <= 10) return 1;
  if (effective <= 24) return 2;
  if (effective <= 60) return 5;
  return 10;
}

/**
 * Multishot timeline bar docked below the stage:
 * transport controls, sequence ruler, shot clips, transition joins,
 * timeline zoom, follow-playhead sync, and Trim Mode.
 */
export function Timeline() {
  const scrollRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const dragFromRef = useRef<number | null>(null);
  const [trackWidth, setTrackWidth] = useState(600);
  const [actionsOpen, setActionsOpen] = useState(false);

  const time = useClock(s => s.t);
  const project = useProject(s => s.state);
  const rev = useProject(s => s.rev);
  const trimShotId = useUi(s => s.trimShotId);
  const transitionShotId = useUi(s => s.transitionShotId);
  const zoom = useUi(s => s.timelineZoom);
  const followPlayhead = useUi(s => s.followPlayhead);

  void rev;

  const shots = project.shots;
  const seq = sequenceTimeline(shots);
  const total = seq.totalDuration;
  const wrapped = wrapTime(time, total);
  const fraction = total > 0 ? wrapped / total : 0;

  const activeShot = shots.find(s => s.id === project.activeShotId) ?? shots[0];
  const trimShot = trimShotId ? shots.find(s => s.id === trimShotId) ?? null : null;
  const fps = activeShot?.animation.previewFps || 60;
  const frameStep = 1 / fps;

  useEffect(() => {
    const el = trackRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      setTrackWidth(el.clientWidth || 600);
    });
    ro.observe(el);
    setTrackWidth(el.clientWidth || 600);
    return () => ro.disconnect();
  }, [zoom, trimShotId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        useProject.getState().duplicateShot();
        return;
      }
      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        if (e.key === 'Home') {
          e.preventDefault();
          useClock.getState().restart();
          return;
        }
        if (e.key === 'End') {
          e.preventDefault();
          useClock.getState().seek(Math.max(0, total - frameStep));
          return;
        }
        if (e.key === 'ArrowLeft' && !trimShot) {
          e.preventDefault();
          const mult = e.shiftKey ? 10 : 1;
          useClock.getState().seek(Math.max(0, useClock.getState().t - frameStep * mult));
          return;
        }
        if (e.key === 'ArrowRight' && !trimShot) {
          e.preventDefault();
          const mult = e.shiftKey ? 10 : 1;
          useClock.getState().seek(wrapTime(useClock.getState().t + frameStep * mult, total));
          return;
        }
        if (e.key.toLowerCase() === 's' && activeShot && !trimShot) {
          e.preventDefault();
          const curWrapped = wrapTime(useClock.getState().t, total);
          const resolved = resolveAtTime(shots, curWrapped);
          if (resolved && resolved.primary.shot.id === activeShot.id) {
            const base = shotBaseDuration(activeShot);
            const localOffset = resolved.primary.localTime - (activeShot.timing.trimIn ?? 0);
            useProject.getState().splitShot(activeShot.id, localOffset, base);
          }
          return;
        }
        if ((e.key === 'Backspace' || e.key === 'Delete') && activeShot && shots.length > 1 && !trimShot) {
          e.preventDefault();
          const name = activeShot.name;
          useProject.getState().deleteShot(activeShot.id);
          toast(`${name} deleted · Ctrl+Z to undo`);
          return;
        }
      }
      if (e.altKey && e.key === '[' && activeShot) {
        e.preventDefault();
        const resolved = resolveAtTime(shots, useClock.getState().t);
        if (resolved && resolved.primary.shot.id === activeShot.id) {
          useProject.getState().updateShotTiming(activeShot.id, {
            trimIn: Number(resolved.primary.localTime.toFixed(2)),
          });
        }
        return;
      }
      if (e.altKey && e.key === ']' && activeShot) {
        e.preventDefault();
        const resolved = resolveAtTime(shots, useClock.getState().t);
        if (resolved && resolved.primary.shot.id === activeShot.id) {
          const base = shotBaseDuration(activeShot);
          useProject.getState().updateShotTiming(activeShot.id, {
            trimOut: Number(Math.max(0, base - resolved.primary.localTime).toFixed(2)),
          });
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeShot, shots]);

  const seekFromClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    const nextT = frac * total * 0.9999;
    useClock.getState().seek(nextT);
    if (useUi.getState().followPlayhead && shots.length > 1) {
      const resolved = resolveAtTime(shots, nextT);
      if (resolved && resolved.primary.shot.id !== useProject.getState().state.activeShotId) {
        useProject.getState().selectShot(resolved.primary.shot.id);
      }
    }
  };

  const onTrackPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (trimShot) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('.tl-clip, .tl-join, .tl-remove, .tl-edge')) return;
    const el = trackRef.current;
    if (!el) return;
    el.setPointerCapture(e.pointerId);

    const wasPlaying = useClock.getState().playing;
    useClock.getState().pause();
    seekFromClientX(e.clientX);

    const move = (ev: PointerEvent) => seekFromClientX(ev.clientX);
    const up = () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      if (wasPlaying) useClock.getState().play();
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };

  const onWheel = (e: ReactWheelEvent<HTMLDivElement>) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.25 : -0.25;
    useUi.getState().setTimelineZoom(zoom + delta);
  };

  const handleSplit = () => {
    if (!activeShot) return;
    const resolved = resolveAtTime(shots, wrapped);
    if (!resolved || resolved.primary.shot.id !== activeShot.id) return;
    const base = shotBaseDuration(activeShot);
    const localOffset = resolved.primary.localTime - (activeShot.timing.trimIn ?? 0);
    useProject.getState().splitShot(activeShot.id, localOffset, base);
  };

  const stepTicks: number[] = [];
  const tickInterval = rulerStep(total, zoom);
  for (let s = 0; s <= total; s += tickInterval) stepTicks.push(s);

  return (
    <div className="timeline" id="timeline" onWheel={onWheel}>
      <div className="tl-bar">
        <div className="tl-left">
          {shots.length > 1 && (
            <button
              type="button"
              className={`ib ghost tl-icon tl-sync${followPlayhead ? ' on' : ''}`}
              aria-pressed={followPlayhead}
              aria-label="Follow playhead in inspector"
              title={followPlayhead ? 'Sync inspector to playhead (On)' : 'Sync inspector to playhead (Off)'}
              onClick={() => useUi.getState().toggleFollowPlayhead()}
            >
              <LockIcon size={14} />
            </button>
          )}
          <div className="tl-zoom" role="group" aria-label="Timeline zoom">
            <button
              type="button"
              className="ib ghost tl-icon"
              aria-label="Zoom out timeline"
              title="Zoom out timeline (Ctrl+Wheel)"
              disabled={zoom <= 1}
              onClick={() => useUi.getState().setTimelineZoom(zoom - 0.5)}
            >
              <ZoomOutIcon size={14} />
            </button>
            <span className="tl-zoom-val" title="Current timeline zoom">
              {zoom.toFixed(1).replace(/\.0$/, '')}×
            </span>
            <button
              type="button"
              className="ib ghost tl-icon"
              aria-label="Zoom in timeline"
              title="Zoom in timeline (Ctrl+Wheel)"
              disabled={zoom >= 6}
              onClick={() => useUi.getState().setTimelineZoom(zoom + 0.5)}
            >
              <ZoomInIcon size={14} />
            </button>
          </div>
        </div>

        <div className="tl-transport">
          <button
            type="button"
            className="ib ghost tl-icon"
            aria-label="To start"
            title="Jump to start (Home)"
            onClick={() => useClock.getState().restart()}
          >
            <RestartIcon />
          </button>
          <button
            type="button"
            className="ib ghost tl-icon"
            aria-label="Previous frame"
            title="Previous frame (←)"
            onClick={() => useClock.getState().seek(Math.max(0, wrapped - frameStep))}
          >
            <ChevronLeftIcon />
          </button>
          <TimelinePlayButton />
          <button
            type="button"
            className="ib ghost tl-icon"
            aria-label="Next frame"
            title="Next frame (→)"
            onClick={() => useClock.getState().seek(wrapTime(wrapped + frameStep, total))}
          >
            <ChevronRightIcon />
          </button>
          <div className="time" title="Current time / Total sequence duration">
            <span>{formatTime(wrapped, total)}</span>
            <span className="len"> / {formatTime(total, total)}</span>
          </div>
        </div>

        <div className="tl-actions">
          <input
            ref={audioInputRef}
            type="file"
            accept="audio/*"
            hidden
            onChange={async e => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              try {
                const track = await ingestAudioFile(file);
                useProject.getState().mutate(s => ({ ...s, audio: track }));
                useProject.getState().commit();
                toast(`Loaded audio "${track.name}" (${track.beatBpm} BPM)`);
              } catch {
                toast('Could not decode audio file', 'error');
              }
            }}
          />
          <div className={`tl-actions-extra${actionsOpen ? ' open' : ''}`}>
            <button
              type="button"
              className={`ib ghost tl-audio-btn${project.audio ? ' on' : ''}`}
              aria-label="Import audio track"
              title="Import music/audio for beat-sync & waveform"
              onClick={() => {
                setActionsOpen(false);
                audioInputRef.current?.click();
              }}
            >
              + Audio
            </button>
            <button
              type="button"
              className="ib ghost tl-icon"
              aria-label="Split shot at playhead"
              title="Split active shot at playhead"
              onClick={() => {
                setActionsOpen(false);
                handleSplit();
              }}
            >
              <SplitIcon size={14} />
            </button>
            <button
              type="button"
              className={`ib ghost tl-icon${trimShot ? ' on' : ''}`}
              aria-label="Trim shot"
              title="Trim active shot (or double-click a shot)"
              onClick={() => {
                setActionsOpen(false);
                if (trimShot) useUi.getState().closeTrim();
                else if (activeShot) useUi.getState().openTrim(activeShot.id);
              }}
            >
              <ScissorsIcon size={14} />
            </button>
            <button
              type="button"
              className="ib ghost tl-icon"
              aria-label="Duplicate shot"
              title={`Duplicate active shot (${typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent) ? '⌘D' : 'Ctrl+D'})`}
              onClick={() => {
                setActionsOpen(false);
                useProject.getState().duplicateShot();
              }}
            >
              <CopyIcon size={14} />
            </button>
          </div>
          <button
            type="button"
            className={`ib ghost tl-icon tl-more${actionsOpen ? ' on' : ''}`}
            aria-label="More timeline actions"
            aria-expanded={actionsOpen}
            title="More timeline actions"
            onClick={() => setActionsOpen(v => !v)}
          >
            ⋯
          </button>
          <button
            type="button"
            className="ib tl-icon tl-add"
            aria-label="Add a shot"
            title="Add new shot to sequence"
            onClick={() => useProject.getState().addShot()}
          >
            <PlusIcon />
          </button>
        </div>
      </div>

      {trimShot ? (
        <TrimTrack shot={trimShot} />
      ) : (
        <div ref={scrollRef} className="tl-scroll">
          <div
            ref={trackRef}
            className="tl-track"
            style={{ width: `${zoom * 100}%` }}
            onPointerDown={onTrackPointerDown}
          >
            <div className="tl-ruler">
              {stepTicks
                .filter((s, idx) => !(idx === stepTicks.length - 2 && (total - s) / total < 0.14))
                .map((s, idx, arr) => (
                  <div
                    key={s}
                    className={`tl-tick${s === 0 ? ' start' : ''}${idx === arr.length - 1 && s / total > 0.9 ? ' end' : ''}`}
                    style={{ left: `${(s / total) * 100}%` }}
                  >
                    {s}s
                  </div>
                ))}
            </div>

            <div className="tl-shots">
              {seq.shots.map((span, idx) => {
                const incomingJoin = idx > 0
                  ? seq.joins.find(j => j.toIndex === idx)?.duration ?? 0
                  : seq.seam?.duration ?? 0;
                const outgoingJoin = idx < shots.length - 1
                  ? seq.joins.some(j => j.fromIndex === idx)
                  : Boolean(seq.seam);

                return (
                  <ShotClip
                    key={span.shot.id}
                    span={span}
                    totalDuration={total}
                    active={span.shot.id === project.activeShotId}
                    canDelete={shots.length > 1}
                    joinDuration={incomingJoin}
                    hasOutgoingJoin={outgoingJoin}
                    trackWidthPx={trackWidth}
                    onDragStart={i => { dragFromRef.current = i; }}
                    onDropOn={toIndex => {
                      const from = dragFromRef.current;
                      dragFromRef.current = null;
                      if (from !== null && from !== toIndex) {
                        useProject.getState().reorderShots(from, toIndex);
                      }
                    }}
                  />
                );
              })}

              {seq.seam && (
                <div
                  className="tl-seam"
                  style={{ width: `${(seq.seam.duration / total) * 100}%` }}
                  title="Loop seam transition into Shot 1"
                />
              )}

              {shots.length > 1 && seq.shots.map((span, idx) => {
                const leftPct = total > 0 ? (span.start / total) * 100 : 0;
                const isPressed = transitionShotId === span.shot.id;
                const tr = span.shot.transitionIn;
                return (
                  <button
                    key={`join-${span.shot.id}`}
                    type="button"
                    className={`tl-join${tr.kind !== 'cut' ? ' has' : ''}${isPressed ? ' on' : ''}`}
                    style={{ left: `${leftPct}%` }}
                    aria-pressed={isPressed}
                    aria-label={idx === 0 ? 'Edit loop seam transition' : `Edit transition into ${span.shot.name}`}
                    title={idx === 0 ? `Loop seam transition: ${tr.kind}` : `Transition into ${span.shot.name}: ${tr.kind}`}
                    onPointerDown={e => e.stopPropagation()}
                    onClick={e => {
                      e.stopPropagation();
                      const nextOpen = isPressed ? null : span.shot.id;
                      useUi.getState().openTransition(nextOpen);
                      if (nextOpen && tr.kind !== 'cut') {
                        const join = idx === 0 ? seq.seam : seq.joins.find(j => j.toIndex === idx);
                        if (join && join.duration > 0) {
                          useClock.getState().pause();
                          useClock.getState().seek(join.start + join.duration * 0.5);
                        }
                      }
                    }}
                  >
                    {tr.kind === 'cut' ? <PlusIcon /> : <TransitionIcon size={11} />}
                  </button>
                );
              })}
            </div>

            <div
              className="tl-playhead"
              style={{ left: `${fraction * 100}%` }}
              aria-hidden="true"
            />
          </div>
        </div>
      )}
      <AudioTrackBar totalDuration={total} />
    </div>
  );
}
