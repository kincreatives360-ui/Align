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
import { getBeatMarkers, getSnapTargets, snapThresholdSec, snapTime } from '../../engine/timelineSnap';
import { TimelinePlayButton } from './TimelinePlayButton';
import { TimelineScrubber } from './TimelineScrubber';
import { ShotClip } from './ShotClip';
import { TrimTrack } from './TrimTrack';
import { TimelineLayerTracks } from './TimelineLayerTracks';
import { AudioTrackBar } from './AudioTrackBar';
import { ingestAudioFile } from '../../media/audio';
import { LockIcon } from '../icons/LockIcon';
import { MagnetIcon } from '../icons/MagnetIcon';
import { ChevronIcon } from '../icons/ChevronIcon';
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
import { BracketInIcon, BracketOutIcon, MoreIcon } from '../icons/TimelineIcons';
import { CloseIcon } from '../icons/CloseIcon';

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
  const [selectedMarker, setSelectedMarker] = useState<{
    key: string;
    kind: 'cam' | 'kf';
    shotId: string;
    id: string;
    normT: number;
  } | null>(null);

  const time = useClock(s => s.t);
  const project = useProject(s => s.state);
  const rev = useProject(s => s.rev);
  const trimShotId = useUi(s => s.trimShotId);
  const transitionShotId = useUi(s => s.transitionShotId);
  const zoom = useUi(s => s.timelineZoom);
  const timelineCollapsed = useUi(s => s.timelineCollapsed);
  const followPlayhead = useUi(s => s.followPlayhead);
  const snapToGrid = useUi(s => s.snapToGrid);
  const workArea = useUi(s => s.workArea);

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
  const beatMarkers = getBeatMarkers(project.audio, total);
  const snapTargets = getSnapTargets(seq, total, project.audio, zoom);
  const snapThresh = snapThresholdSec(total, trackWidth);
  const hasWorkArea = workArea.in !== null || workArea.out !== null;
  const workIn = Math.max(0, Math.min(total, workArea.in ?? 0));
  const workOut = Math.max(workIn + 0.1, Math.min(total, workArea.out ?? total));

  const startWorkEdgeDrag = (edge: 'in' | 'out') => (e: ReactPointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.preventDefault();
    const el = trackRef.current;
    if (!el || total <= 0) return;

    const move = (ev: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      const frac = Math.max(0, Math.min(1, (ev.clientX - rect.left) / Math.max(1, rect.width)));
      let tSec = frac * total;
      if (useUi.getState().snapToGrid && !ev.shiftKey) {
        tSec = snapTime(tSec, snapTargets, snapThresh);
      }
      if (edge === 'in') {
        useUi.getState().setWorkIn(Math.min(workOut - 0.1, tSec));
      } else {
        useUi.getState().setWorkOut(Math.max(workIn + 0.1, tSec));
      }
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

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
        if (e.key.toLowerCase() === 'i' && !useUi.getState().trimShotId) {
          e.preventDefault();
          const tNow = wrapTime(useClock.getState().t, total);
          useUi.getState().setWorkIn(tNow);
          toast(`Work area In set to ${formatTime(tNow, total)}`);
          return;
        }
        if (e.key.toLowerCase() === 'o' && !useUi.getState().trimShotId) {
          e.preventDefault();
          const tNow = wrapTime(useClock.getState().t, total);
          useUi.getState().setWorkOut(tNow);
          toast(`Work area Out set to ${formatTime(tNow, total)}`);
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
        if ((e.key === 'Backspace' || e.key === 'Delete') && selectedMarker && !trimShot) {
          e.preventDefault();
          deleteMarker(selectedMarker.kind, selectedMarker.shotId, selectedMarker.id, selectedMarker.normT);
          setSelectedMarker(null);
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
      if (e.altKey && e.key.toLowerCase() === 'x') {
        e.preventDefault();
        useUi.getState().clearWorkArea();
        toast('Work area cleared');
        return;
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
  }, [activeShot, shots, trimShotId]);

  const seekFromClientX = (clientX: number, shiftKey = false) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    const rawT = frac * total * 0.9999;
    const nextT = useUi.getState().snapToGrid && !shiftKey
      ? Math.min(total * 0.9999, snapTime(rawT, snapTargets, snapThresh))
      : rawT;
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
    if (target?.closest('.tl-clip, .tl-join, .tl-remove, .tl-edge, .tl-diamond, .tl-work-edge')) return;
    const el = trackRef.current;
    if (!el) return;
    el.setPointerCapture(e.pointerId);

    const wasPlaying = useClock.getState().playing;
    useClock.getState().pause();
    seekFromClientX(e.clientX, e.shiftKey);

    const move = (ev: PointerEvent) => seekFromClientX(ev.clientX, ev.shiftKey);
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
    const resolved = resolveAtTime(shots, wrapped);
    const targetShot = resolved?.primary.shot ?? activeShot;
    if (!targetShot || !resolved) return;
    const base = shotBaseDuration(targetShot);
    const localOffset = resolved.primary.localTime - (targetShot.timing.trimIn ?? 0);
    const effective = Math.max(0.2, base - (targetShot.timing.trimIn ?? 0) - (targetShot.timing.trimOut ?? 0));
    if (localOffset <= 0.2 || localOffset >= effective - 0.2) {
      toast('Move playhead at least 0.2s inside a shot to split', 'info');
      return;
    }
    useProject.getState().splitShot(targetShot.id, localOffset, base);
  };

  const stepTicks: number[] = [];
  const tickInterval = rulerStep(total, zoom);
  for (let s = 0; s <= total; s += tickInterval) stepTicks.push(s);

  const startDiamondDrag = (
    e: ReactPointerEvent<HTMLButtonElement>,
    kind: 'cam' | 'kf',
    shotId: string,
    shotStart: number,
    shotDur: number,
    markerId: string,
    initNormTime: number,
  ) => {
    e.stopPropagation();
    e.preventDefault();
    const key = `${kind}-${shotId}-${markerId}`;
    setSelectedMarker({ key, kind, shotId, id: markerId, normT: initNormTime });
    const startX = e.clientX;
    const shotWidthPx = Math.max(20, (shotDur / Math.max(0.01, total)) * trackWidth);
    let moved = false;
    let latestNorm = initNormTime;

    const onMove = (ev: PointerEvent) => {
      if (Math.abs(ev.clientX - startX) > 2) moved = true;
      const rawNorm = initNormTime + (ev.clientX - startX) / shotWidthPx;
      const rawSeqT = shotStart + rawNorm * shotDur;
      const snappedSeqT = useUi.getState().snapToGrid && !ev.shiftKey
        ? snapTime(rawSeqT, snapTargets, snapThresh)
        : rawSeqT;
      const nextT = Math.max(0, Math.min(1, Number(((snappedSeqT - shotStart) / Math.max(0.01, shotDur)).toFixed(3))));
      latestNorm = nextT;
      useProject.getState().mutate(s => ({
        ...s,
        shots: s.shots.map(sh => {
          if (sh.id !== shotId) return sh;
          if (kind === 'cam') {
            return {
              ...sh,
              cameraStops: (sh.cameraStops ?? []).map(st => (st.id === markerId ? { ...st, time: nextT } : st)),
            };
          }
          const nextKf: Record<string, Array<{ time: number; value: number }>> = {};
          for (const [path, list] of Object.entries(sh.keyframes ?? {})) {
            nextKf[path] = list.map(k => (Math.abs(k.time - initNormTime) < 0.002 ? { ...k, time: nextT } : k));
          }
          return { ...sh, keyframes: nextKf };
        }),
      }));
      setSelectedMarker({ key: `${kind}-${shotId}-${kind === 'kf' ? latestNorm.toFixed(3) : markerId}`, kind, shotId, id: kind === 'kf' ? latestNorm.toFixed(3) : markerId, normT: latestNorm });
      useClock.getState().seek(shotStart + nextT * shotDur);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (moved) {
        useProject.getState().commit();
      } else {
        useProject.getState().selectShot(shotId);
        useClock.getState().seek(shotStart + initNormTime * shotDur);
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const deleteMarker = (kind: 'cam' | 'kf', shotId: string, markerId: string, normTime: number) => {
    useProject.getState().mutate(s => ({
      ...s,
      shots: s.shots.map(sh => {
        if (sh.id !== shotId) return sh;
        if (kind === 'cam') {
          return { ...sh, cameraStops: (sh.cameraStops ?? []).filter(st => st.id !== markerId) };
        }
        const nextKf: Record<string, Array<{ time: number; value: number }>> = {};
        for (const [path, list] of Object.entries(sh.keyframes ?? {})) {
          const filtered = list.filter(k => Math.abs(k.time - normTime) >= 0.002);
          if (filtered.length > 0) nextKf[path] = filtered;
        }
        return { ...sh, keyframes: nextKf };
      }),
    }));
    useProject.getState().commit();
    toast(kind === 'cam' ? 'Camera stop removed' : 'Keyframe removed');
  };

  return (
    <div className={`timeline${timelineCollapsed ? ' collapsed' : ''}`} id="timeline" onWheel={onWheel}>
      <div className="tl-bar">
        <div className="tl-left">
          <button
            type="button"
            className={`ib ghost tl-icon tl-collapse${!timelineCollapsed ? ' open' : ''}`}
            aria-expanded={!timelineCollapsed}
            aria-label={timelineCollapsed ? 'Expand timeline' : 'Collapse timeline'}
            title={timelineCollapsed ? 'Expand timeline' : 'Collapse timeline'}
            onClick={() => useUi.getState().toggleTimelineCollapsed()}
          >
            <ChevronIcon size={14} />
          </button>
          <div className="tl-group tl-modes-group" role="group" aria-label="Timeline track modes">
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
            <button
              type="button"
              className={`ib ghost tl-icon tl-snap${snapToGrid ? ' on' : ''}`}
              aria-pressed={snapToGrid}
              aria-label="Snap to grid and beats"
              title={snapToGrid ? 'Snap to grid, shots & beats (On · hold Shift to bypass)' : 'Snap to grid, shots & beats (Off)'}
              onClick={() => useUi.getState().toggleSnapToGrid()}
            >
              <MagnetIcon size={14} />
            </button>
          </div>
          <div className="tl-group tl-work-group" role="group" aria-label="Work area loop">
            <button
              type="button"
              className={`ib ghost tl-icon tl-work-btn${workArea.in !== null ? ' on' : ''}`}
              aria-label="Set work area In"
              title="Set work area In at playhead (I)"
              onClick={() => {
                useUi.getState().setWorkIn(wrapped);
                toast(`Work area In set to ${formatTime(wrapped, total)}`);
              }}
            >
              <BracketInIcon size={13} />
            </button>
            <button
              type="button"
              className={`ib ghost tl-icon tl-work-btn${workArea.out !== null ? ' on' : ''}`}
              aria-label="Set work area Out"
              title="Set work area Out at playhead (O)"
              onClick={() => {
                useUi.getState().setWorkOut(wrapped);
                toast(`Work area Out set to ${formatTime(wrapped, total)}`);
              }}
            >
              <BracketOutIcon size={13} />
            </button>
            {hasWorkArea && (
              <button
                type="button"
                className={`ib ghost tl-work-pill${workArea.enabled ? ' on' : ''}`}
                aria-pressed={workArea.enabled}
                aria-label="Toggle work area loop"
                title="Toggle work area loop · Alt+X to clear"
                onClick={() => useUi.getState().toggleWorkArea()}
                onContextMenu={e => {
                  e.preventDefault();
                  useUi.getState().clearWorkArea();
                }}
              >
                {formatTime(workIn, total)}–{formatTime(workOut, total)}
              </button>
            )}
            {hasWorkArea && (
              <button
                type="button"
                className="ib ghost tl-icon"
                aria-label="Clear work area"
                title="Clear work area (Alt+X)"
                onClick={() => useUi.getState().clearWorkArea()}
              >
                <CloseIcon size={12} />
              </button>
            )}
          </div>
          <div className="tl-group tl-zoom" role="group" aria-label="Timeline zoom">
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
          <div className="tl-group tl-transport-group" role="group" aria-label="Playback transport">
            <button
              type="button"
              className="ib ghost tl-icon tl-sec-nav"
              aria-label="To start"
              title="Jump to start (Home)"
              onClick={() => useClock.getState().restart()}
            >
              <RestartIcon />
            </button>
            <button
              type="button"
              className="ib ghost tl-icon tl-sec-nav"
              aria-label="Previous frame"
              title="Previous frame (←)"
              onClick={() => useClock.getState().seek(Math.max(0, wrapped - frameStep))}
            >
              <ChevronLeftIcon />
            </button>
            <TimelinePlayButton />
            <button
              type="button"
              className="ib ghost tl-icon tl-sec-nav"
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
        </div>

        {timelineCollapsed && (
          <div className="tl-mini-scrub">
            <TimelineScrubber />
          </div>
        )}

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
              <PlusIcon size={12} />
              <span>Audio</span>
            </button>
            <div className="tl-group tl-edit-group" role="group" aria-label="Shot editing">
              <button
                type="button"
                className="ib ghost tl-icon"
                aria-label="Split shot at playhead"
                title="Split active shot at playhead (S)"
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
          </div>
          <button
            type="button"
            className={`ib ghost tl-icon tl-more${actionsOpen ? ' on' : ''}`}
            aria-label="More timeline actions"
            aria-expanded={actionsOpen}
            title="More timeline actions"
            onClick={() => setActionsOpen(v => !v)}
          >
            <MoreIcon size={14} />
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

      {!timelineCollapsed && (trimShot ? (
        <div className="tl-shot-interior">
          <TrimTrack shot={trimShot} />
          <TimelineLayerTracks
            activeSpan={seq.shots.find(s => s.shot.id === trimShot.id) ?? {
              shot: trimShot,
              index: 0,
              baseDuration: shotBaseDuration(trimShot),
              duration: shotBaseDuration(trimShot),
              start: 0,
              end: shotBaseDuration(trimShot),
            }}
            totalDuration={Math.max(0.2, shotBaseDuration(trimShot))}
            trackWidthPx={trackWidth}
            snapTargets={snapTargets}
            snapThreshold={snapThresh}
            shotInterior
          />
        </div>
      ) : (
        <div ref={scrollRef} className="tl-scroll">
          <div
            ref={trackRef}
            className="tl-track"
            style={{ width: `${zoom * 100}%` }}
            onPointerDown={onTrackPointerDown}
          >
            {beatMarkers.length > 0 && (
              <div className="tl-beats" aria-hidden="true">
                {beatMarkers.map((b, i) => (
                  <span
                    key={`beat-${i}`}
                    className="tl-beat-line"
                    style={{ left: `${(b / Math.max(0.01, total)) * 100}%` }}
                  />
                ))}
              </div>
            )}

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
              {seq.shots.flatMap(span => {
                const markers: Array<{ key: string; kind: 'cam' | 'kf'; id: string; normT: number; seqLeftPct: number; label: string }> = [];
                (span.shot.cameraStops ?? []).forEach((st, idx) => {
                  markers.push({
                    key: `cam-${span.shot.id}-${st.id}`,
                    kind: 'cam',
                    id: st.id,
                    normT: st.time,
                    seqLeftPct: ((span.start + st.time * span.duration) / Math.max(0.01, total)) * 100,
                    label: `Camera stop ${idx + 1} (${Math.round(st.time * 100)}%) · Drag to retime · Right-click or Delete to remove`,
                  });
                });
                const kfByBucket = new Map<string, { normT: number; paths: string[] }>();
                for (const [path, list] of Object.entries(span.shot.keyframes ?? {})) {
                  const shortPath = path.replace(/^style\./, '');
                  for (const k of list) {
                    const bucket = k.time.toFixed(3);
                    const existing = kfByBucket.get(bucket);
                    if (existing) {
                      if (!existing.paths.includes(shortPath)) existing.paths.push(shortPath);
                    } else {
                      kfByBucket.set(bucket, { normT: k.time, paths: [shortPath] });
                    }
                  }
                }
                for (const [bucket, info] of kfByBucket.entries()) {
                  markers.push({
                    key: `kf-${span.shot.id}-${bucket}`,
                    kind: 'kf',
                    id: bucket,
                    normT: info.normT,
                    seqLeftPct: ((span.start + info.normT * span.duration) / Math.max(0.01, total)) * 100,
                    label: `Keyframe (${info.paths.join(', ')}) (${Math.round(info.normT * 100)}%) · Drag to retime · Right-click or Delete to remove`,
                  });
                }
                return markers.map(m => {
                  const isSel = selectedMarker?.key === m.key;
                  return (
                    <button
                      key={m.key}
                      type="button"
                      className={`tl-diamond ${m.kind}${isSel ? ' on' : ''}`}
                      style={{ left: `${m.seqLeftPct}%` }}
                      title={m.label}
                      aria-label={m.label}
                      aria-pressed={isSel}
                      onClick={e => {
                        e.stopPropagation();
                        setSelectedMarker({ key: m.key, kind: m.kind, shotId: span.shot.id, id: m.id, normT: m.normT });
                        useProject.getState().selectShot(span.shot.id);
                        useClock.getState().seek(span.start + m.normT * span.duration);
                      }}
                      onPointerDown={e => {
                        if (e.altKey) {
                          e.stopPropagation();
                          deleteMarker(m.kind, span.shot.id, m.id, m.normT);
                          setSelectedMarker(null);
                          return;
                        }
                        startDiamondDrag(e, m.kind, span.shot.id, span.start, span.duration, m.id, m.normT);
                      }}
                      onKeyDown={e => {
                        if (e.key === 'Delete' || e.key === 'Backspace') {
                          e.preventDefault();
                          e.stopPropagation();
                          deleteMarker(m.kind, span.shot.id, m.id, m.normT);
                          setSelectedMarker(null);
                        }
                      }}
                      onContextMenu={e => {
                        e.preventDefault();
                        e.stopPropagation();
                        deleteMarker(m.kind, span.shot.id, m.id, m.normT);
                        setSelectedMarker(null);
                      }}
                    />
                  );
                });
              })}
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

            {hasWorkArea && total > 0 && (
              <div
                className={`tl-work-area${workArea.enabled ? ' on' : ''}`}
                style={{
                  left: `${(workIn / total) * 100}%`,
                  width: `${Math.max(1, ((workOut - workIn) / total) * 100)}%`,
                }}
                aria-label="Work area loop region"
              >
                <div
                  className="tl-work-edge in"
                  title="Drag work area In"
                  onPointerDown={startWorkEdgeDrag('in')}
                />
                <div
                  className="tl-work-edge out"
                  title="Drag work area Out"
                  onPointerDown={startWorkEdgeDrag('out')}
                />
              </div>
            )}

            <div
              className="tl-playhead"
              style={{ left: `${fraction * 100}%` }}
              aria-hidden="true"
            />
          </div>
        </div>
      ))}
      {!timelineCollapsed && <AudioTrackBar totalDuration={total} />}
    </div>
  );
}
