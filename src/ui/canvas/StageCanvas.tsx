import { useEffect, useRef, useState } from 'react';
import { Renderer } from '../../render/Renderer';
import { buildFrame } from '../../engine/buildFrame';
import { overlayLayerBox, syncLabels } from '../../engine/layout';
import { useProject } from '../../state/store';
import { useClock } from '../../state/clockStore';
import { useUi } from '../../state/uiStore';
import { mat4, lookAt } from '../../engine/math';
import type { FrameDescriptor } from '../../state/types';
import { setMediaChangeListener, setVideosPlaying, elementFor } from '../../media/mediaSource';
import { syncVideos } from '../../media/video';
import { getCachedLogo, getLogoElement } from '../../brand/brand';
import { isPreviewFrameDue } from '../../engine/animation';
import { resolveAtTime } from '../../engine/timing';
import { morphFrame } from '../../engine/morph';
import { shotAsProjectState } from '../../state/shots';
import { byId } from '../../templates/registry';
import {
  hitTestSurfaceSolarLayer,
  onSurfaceTemplateLoaded,
  renderSurfaceFrame,
  renderSurfaceMorph,
} from '../../templates/surface/surfaceBridge';
import { TextAnimationRenderer } from '../../textEffects/TextAnimationRenderer';
import { isTextAnimation } from '../../templates/textAnimations';
import { shotEffectiveDuration } from '../../engine/timing';
import { syncAudioPlayback, applyAudioBeatReact } from '../../media/audio';
import { applyShotKeyframes } from '../../engine/keyframes';
import { evalCameraStops } from '../../engine/layerAnimators';
import { renderShotLayers } from '../../engine/kineticLayerRenderer';
import { splitGpuShaderLayers } from '../../render/shaderPipeline';
import { syncProceduralSfx } from '../../media/sfxEngine';
import { addFiles } from '../../media/ingest';
import { toast } from '../../state/toastStore';
import { getActiveShotIndex } from '../../state/shots';
import { TransformOverlay } from './TransformOverlay';

/** Cap the backing store at 2x so a 3x phone does not render 9 pixels per CSS pixel. */
const MAX_DPR = 2;

const overlayStyle: React.CSSProperties = {
  position: 'absolute',
  inset: 0,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: 24,
  textAlign: 'center',
  font: '500 13px/1.5 Inter, system-ui, sans-serif',
  color: 'var(--text, #ddd)',
  background: 'rgba(0,0,0,0.55)',
};

/**
 * The WebGL surface.
 *
 * React owns the element and nothing else: the drawing loop reads the stores
 * imperatively, so no React re-render ever touches a pixel.
 *
 * What the loop does each animation frame:
 *   1. If the clock is playing, advance it. (The old loop did this only when the
 *      project was "dirty", and nothing marked it dirty during playback, so Play
 *      did nothing.)
 *   2. Size the backing store in DEVICE pixels. (The old loop used CSS pixels for
 *      the render size on a dpr-sized canvas, so retina screens showed the image
 *      in one corner.)
 *   3. Draw if anything changed: project edit, playhead moved (play, scrub, arrow
 *      keys), canvas resized, context restored, or a media file finished loading.
 */
function hitTestAlignCard(desc: FrameDescriptor | null, nx: number, ny: number): number | null {
  if (!desc || !desc.cards.length || desc.W <= 0 || desc.H <= 0) return null;
  const cam = desc.camera;
  const proj = mat4.perspective(cam.fov, desc.W / desc.H, 0.05, 200);
  const view = lookAt(cam.eye, cam.target || [0, 0, 0], cam.up || [0, 1, 0]);
  const vp = mat4.mul(proj, view);

  const hits: { index: number; depth: number }[] = [];
  for (let i = 0; i < desc.cards.length; i++) {
    const c = desc.cards[i];
    if (c.opacity <= 0.02) continue;
    const m = c.m || mat4.model(c.x, c.y, c.z, c.rx, c.ry, c.rz, c.sx, c.sy);
    const mvp = mat4.mul(vp, m);
    const hw = c.w * 0.5;
    const hh = c.h * 0.5;
    const corners: [number, number][] = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
    let minX = 2, maxX = -2, minY = 2, maxY = -2;
    for (const [cx, cy] of corners) {
      const px = mvp[0] * cx + mvp[4] * cy + mvp[12];
      const py = mvp[1] * cx + mvp[5] * cy + mvp[13];
      const pw = mvp[3] * cx + mvp[7] * cy + mvp[15];
      if (Math.abs(pw) < 1e-4) continue;
      const sx = (px / pw) * 0.5 + 0.5;
      const sy = 0.5 - (py / pw) * 0.5;
      if (sx < minX) minX = sx;
      if (sx > maxX) maxX = sx;
      if (sy < minY) minY = sy;
      if (sy > maxY) maxY = sy;
    }
    if (nx >= minX && nx <= maxX && ny >= minY && ny <= maxY) {
      const depth = mat4.transform(view, c.x, c.y, c.z)[2];
      hits.push({ index: i, depth });
    }
  }
  if (!hits.length) return null;
  hits.sort((a, b) => b.depth - a.depth);
  return hits[0].index;
}

export function StageCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const lastDescRef = useRef<FrameDescriptor | null>(null);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    moved: boolean;
    shift: boolean;
    orbit0: number;
    tilt0: number;
    zoom0: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lost, setLost] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let renderer: Renderer | null = null;
    const textRenderer = new TextAnimationRenderer();
    let contextLost = false;
    let force = true;
    let lastT = Number.NaN;
    let lastDrawAt = Number.NEGATIVE_INFINITY;
    let reported = false;
    let raf = 0;
    let last = performance.now();
    let textFrame = 0;

    const create = () => {
      try {
        // preserveDrawingBuffer is required on the onscreen #canvas because Copy PNG
        // and Save Project Thumbnail read `#canvas` outside the RAF turn on click.
        renderer = new Renderer(canvas, { preserveDrawingBuffer: true });
        renderer.onInvalidate = () => { force = true; };
        setError(null);
      } catch (e) {
        renderer = null;
        setError(e instanceof Error ? e.message : 'WebGL could not start.');
      }
    };

    const onLost = (e: Event) => {
      e.preventDefault(); // required, or the browser never fires "restored"
      contextLost = true;
      setLost(true);
    };

    const onRestored = () => {
      contextLost = false;
      setLost(false);
      renderer?.abandon(); // its GPU objects died with the old context
      create();
      force = true; // nothing else would trigger a redraw
      reported = false;
    };

    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onRestored);

    create();

    // A loading image, video frame, or fetched Surface JSON needs a redraw even if nothing else changed.
    setMediaChangeListener(() => {
      force = true;
    });
    const unsubSurface = onSurfaceTemplateLoaded(() => {
      force = true;
    });
    setVideosPlaying(useClock.getState().playing);
    const unsubClock = useClock.subscribe((s, prev) => {
      if (s.playing !== prev.playing) setVideosPlaying(s.playing);
    });

    // Track canvas CSS dimensions via ResizeObserver instead of polling getBoundingClientRect() every frame
    let cssW = Math.max(1, Math.round(canvas.getBoundingClientRect().width));
    let cssH = Math.max(1, Math.round(canvas.getBoundingClientRect().height));
    const syncSize = (w: number, h: number) => {
      const nw = Math.max(1, Math.round(w));
      const nh = Math.max(1, Math.round(h));
      if (nw !== cssW || nh !== cssH) {
        cssW = nw;
        cssH = nh;
        force = true;
      }
    };
    const resizeObserver = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver((entries) => {
          const entry = entries[0];
          if (entry) syncSize(entry.contentRect.width, entry.contentRect.height);
        })
      : null;
    resizeObserver?.observe(canvas);

    const loop = (now: number) => {
      if (document.hidden) {
        raf = 0;
        return;
      }
      raf = requestAnimationFrame(loop);

      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
      last = now;

      if (useClock.getState().playing) useClock.getState().advance(dt);
      const t = useClock.getState().t;

      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      const pw = Math.max(1, Math.round(cssW * dpr));
      const ph = Math.max(1, Math.round(cssH * dpr));
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw; // resizing clears the buffer...
        canvas.height = ph;
        force = true; // ...so we must draw again
      }

      if (!renderer || contextLost) return;

      // Sync videos to composition clock during preview playback AND paused scrubbing
      const clockState = useClock.getState();
      if (clockState.playing || clockState.t !== lastT) {
        syncVideos(t);
      }

      const store = useProject.getState();
      syncAudioPlayback(store.state.audio, t, clockState.playing);
      if (!(store.dirty || force || t !== lastT)) return;
      const urgent = store.dirty || force;
      if (clockState.playing && t !== lastT && !isPreviewFrameDue(lastDrawAt, now, store.state.animation.previewFps, urgent)) return;

      try {
        // buildFrame needs CSS pixels for layout; then we set device pixels on the descriptor

        const shots = store.state.shots;
        const isMultishot =
          shots.length > 1 ||
          (shots[0]?.timing.trimIn ?? 0) > 0 ||
          (shots[0]?.timing.trimOut ?? 0) > 0;
        const resolved = isMultishot ? resolveAtTime(shots, t) : null;
        const rawPrimary = resolved
          ? shotAsProjectState(store.state, resolved.primary.shot)
          : store.state;
        const primaryShot = resolved ? resolved.primary.shot : shots[0];
        const primaryDuration = primaryShot ? shotEffectiveDuration(primaryShot) : 6;
        const primaryTime = resolved ? resolved.primary.localTime : t;
        const keyframedPrimary = primaryShot
          ? applyShotKeyframes(rawPrimary, primaryShot, primaryTime, primaryDuration)
          : rawPrimary;
        const primaryState = applyAudioBeatReact(keyframedPrimary, t);
        if (primaryShot?.cameraStops && primaryShot.cameraStops.length > 0) {
          const normT = primaryDuration > 0 ? primaryTime / primaryDuration : 0;
          const camInterp = evalCameraStops(
            primaryShot.cameraStops,
            primaryShot.cameraPathMode ?? 'spline',
            normT,
            primaryState.style.camera,
          );
          primaryState.style = {
            ...primaryState.style,
            camera: { ...primaryState.style.camera, ...camInterp },
          };
        }
        syncProceduralSfx(
          store.state.sfx,
          primaryTime,
          clockState.playing,
          Boolean(primaryShot?.layers?.some(l => l.visible && l.animators.length > 0)),
        );

        const desc = buildFrame(primaryState, primaryTime, cssW, cssH);
        desc.W = pw;
        desc.H = ph;
        lastDescRef.current = desc;

        const incomingState = resolved?.incoming
          ? (() => {
              const rawInc = shotAsProjectState(store.state, resolved.incoming.shot);
              const kfInc = applyShotKeyframes(
                rawInc,
                resolved.incoming.shot,
                resolved.incoming.localTime,
                shotEffectiveDuration(resolved.incoming.shot),
              );
              return applyAudioBeatReact(kfInc, t);
            })()
          : null;

        const toDesc = resolved?.incoming && incomingState
          ? (() => {
              const d = buildFrame(incomingState, resolved.incoming.localTime, cssW, cssH);
              d.W = pw;
              d.H = ph;
              return d;
            })()
          : null;

        const logos = new Map<string, HTMLImageElement>();
        const allMedia = isMultishot
          ? shots.flatMap(s => s.media.images)
          : store.state.media.images;
        for (const item of allMedia) {
          const el = elementFor(item);
          if (el && el instanceof HTMLImageElement) {
            logos.set(item.id, el);
          }
        }
        const logoIdsToFetch = [
          primaryState.style.logo?.id,
          ...(primaryState.style.overlays ?? []).map(o => o.logoId),
        ].filter((id): id is string => Boolean(id));
        for (const logoId of logoIdsToFetch) {
          if (!logos.has(logoId)) {
            const cached = getCachedLogo(logoId);
            if (cached) {
              logos.set(logoId, cached);
            } else {
              void getLogoElement(logoId).then(() => { force = true; });
            }
          }
        }
        const primaryLayer = byId(primaryState.templateId).kind === 'surface'
          ? renderSurfaceFrame(primaryState, primaryTime, pw, ph)
          : null;
        const incomingLayer = incomingState && resolved?.incoming && byId(incomingState.templateId).kind === 'surface'
          ? renderSurfaceFrame(incomingState, resolved.incoming.localTime, pw, ph)
          : null;

        const draw = (textOverlay: HTMLCanvasElement | null) => {
          if (renderer && !contextLost) {
            syncLabels({ state: primaryState, logos, renderer, textOverlay }, pw, ph, primaryTime);
            if (toDesc && resolved?.transition && incomingState && resolved.incoming) {
              const tr = resolved.transition.transition;
              if (tr.kind === 'morph') {
                if (primaryLayer && incomingLayer) {
                  const morphedLayer = renderSurfaceMorph(
                    primaryState,
                    incomingState,
                    primaryTime,
                    resolved.incoming.localTime,
                    resolved.transition.progress,
                    pw,
                    ph,
                    tr.morphSpread ?? 0.45,
                  );
                  renderer.render(
                    morphFrame(desc, toDesc, resolved.transition.progress, tr),
                    null,
                    morphedLayer,
                  );
                } else if (primaryLayer || incomingLayer) {
                  // Cross-engine morph (Align <-> Surface): smooth GPU blur dissolve
                  renderer.renderTransition(desc, toDesc, {
                    ...tr,
                    kind: 'blur',
                    progress: resolved.transition.progress,
                  }, undefined, primaryLayer, incomingLayer);
                } else {
                  renderer.render(morphFrame(desc, toDesc, resolved.transition.progress, tr));
                }
              } else {
                renderer.renderTransition(desc, toDesc, {
                  ...tr,
                  progress: resolved.transition.progress,
                }, undefined, primaryLayer, incomingLayer);
              }
            } else {
              renderer.render(desc, null, primaryLayer);
            }
            if (primaryShot?.layers && primaryShot.layers.some(l => l.visible)) {
              const { gpuPasses, remainingLayers } = splitGpuShaderLayers(
                primaryShot.layers,
                primaryTime,
                primaryDuration,
              );
              if (gpuPasses.length > 0) {
                renderer.applyGpuEffects(gpuPasses, pw, ph);
              }
              if (remainingLayers.length > 0) {
                const composited = renderShotLayers(
                  remainingLayers,
                  renderer.canvas,
                  pw,
                  ph,
                  primaryTime,
                  primaryDuration,
                  primaryState.media.images,
                );
                if (composited) {
                  renderer.drawFullCanvasOverlay(composited, pw, ph);
                }
              }
            }
          }
        };
        if (primaryState.style.title.on && primaryState.style.anim.on && isTextAnimation(primaryState.style.anim.kind)) {
          const frameId = ++textFrame;
          void textRenderer.render(primaryState.style, primaryTime, pw, ph).then(overlay => {
            if (frameId === textFrame) draw(overlay);
          }).catch(err => {
            if (!reported) {
              reported = true;
              console.error('Align: text animation frame failed', err);
            }
          });
        } else {
          textFrame++;
          draw(null);
        }
      lastDrawAt = now;
      } catch (err) {
        if (!reported) {
          reported = true;
          console.error('Align: frame failed to render', err);
        }
      }
      lastT = t;
      force = false;
      store.clearDirty();
    };
    const onVisibility = () => {
      if (document.hidden) {
        if (raf) {
          cancelAnimationFrame(raf);
          raf = 0;
        }
      } else if (!raf) {
        last = performance.now();
        force = true;
        raf = requestAnimationFrame(loop);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    if (!document.hidden) {
      raf = requestAnimationFrame(loop);
    }

    return () => {
      if (raf) cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onVisibility);
      resizeObserver?.disconnect();
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      unsubClock();
      unsubSurface();
      setMediaChangeListener(() => { });
      renderer?.dispose();
      renderer = null;
      textRenderer.dispose();
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    const cam = useProject.getState().state.style.camera;
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
      shift: e.shiftKey,
      orbit0: cam.orbit,
      tilt0: cam.tilt,
      zoom0: cam.zoom,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) > 4) {
      drag.moved = true;
    }
    if (!drag.moved) return;

    if (drag.shift || e.shiftKey) {
      const nextZoom = Math.max(0.1, Math.min(6, Number((drag.zoom0 - dy * 0.008).toFixed(2))));
      useProject.getState().set('style.camera.zoom', nextZoom);
    } else {
      const nextOrbit = Math.max(-180, Math.min(180, Number((drag.orbit0 + dx * 0.35).toFixed(1))));
      const nextTilt = Math.max(-180, Math.min(180, Number((drag.tilt0 + dy * 0.35).toFixed(1))));
      useProject.getState().mutate(s => ({
        ...s,
        style: {
          ...s.style,
          camera: { ...s.style.camera, orbit: nextOrbit, tilt: nextTilt },
        },
      }));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (!drag) return;
    if (drag.moved) {
      useProject.getState().commit();
      useUi.getState().setCanvasSelection({ kind: 'camera' });
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;

    const state = useProject.getState().state;
    const ui = useUi.getState();
    const tpl = byId(state.templateId);

    if (tpl.surface?.familyId === 'universe') {
      const hitSolar = hitTestSurfaceSolarLayer(nx, ny);
      if (hitSolar) {
        ui.setCanvasSelection({ kind: 'solar-layer', id: hitSolar });
        ui.setSelectedLayerId(null);
        ui.setRightTab('motion');
        ui.openSection('solar-elements');
        return;
      }
    }

    const overlays = state.style.overlays ?? [];
    for (let i = overlays.length - 1; i >= 0; i--) {
      const ov = overlays[i];
      if (!ov.on) continue;
      const box = overlayLayerBox(ov, 1000, 1000, state.composition.padding);
      if (Math.abs(nx - box.cx) <= Math.max(0.06, box.w / 2) && Math.abs(ny - box.cy) <= Math.max(0.05, box.h / 2)) {
        ui.setCanvasSelection({ kind: 'overlay', id: ov.id });
        ui.setRail('elements');
        ui.openSection('layouts-overlays');
        return;
      }
    }

    // Hit-test visible ShotLayers (text, shape, media) in reverse render order (top-most first)
    const activeShot = state.shots[getActiveShotIndex(state)];
    const shotLayers = activeShot?.layers ?? [];
    for (let i = shotLayers.length - 1; i >= 0; i--) {
      const layer = shotLayers[i];
      if (!layer.visible) continue;
      if (layer.kind !== 'text' && layer.kind !== 'shape' && layer.kind !== 'media' && layer.kind !== 'vector') continue;
      const lcx = 0.5 + layer.x;
      const lcy = 0.5 + layer.y;
      const sc = Math.max(0.1, layer.scale || 1);
      let lw = 0.3 * sc;
      let lh = 0.16 * sc;
      if (layer.kind === 'shape' && layer.shape) {
        lw = Math.max(0.06, layer.shape.width * sc);
        lh = Math.max(0.06, layer.shape.height * sc);
      } else if (layer.kind === 'media') {
        lw = 0.6 * sc;
        lh = 0.6 * sc;
      } else if (layer.kind === 'text' && layer.text) {
        const textLen = Math.max(3, layer.text.content.length);
        lw = Math.min(0.9, Math.max(0.12, textLen * layer.text.size * 0.55 * sc));
        lh = Math.max(0.08, layer.text.size * 1.4 * sc);
      }
      if (Math.abs(nx - lcx) <= lw / 2 && Math.abs(ny - lcy) <= lh / 2) {
        ui.setCanvasSelection({ kind: 'shot-layer', id: layer.id });
        ui.setSelectedLayerId(layer.id);
        ui.setRightOpen(true);
        return;
      }
    }

    if (state.style.title.on && state.style.title.text.trim()) {
      const ty = state.style.title.y ?? 0.5;
      if (Math.abs(ny - ty) < 0.08 && nx > 0.12 && nx < 0.88) {
        ui.setCanvasSelection({ kind: 'title' });
        ui.setRail('elements');
        return;
      }
    }

    if (state.style.labels.on) {
      const inCornerX = nx < 0.32 || nx > 0.68;
      const inCornerY = ny < 0.16 || ny > 0.84;
      if (inCornerX && inCornerY) {
        ui.setCanvasSelection({ kind: 'labels' });
        ui.setRail('elements');
        return;
      }
    }

    if (state.style.logo.on) {
      const pos = state.style.logo.pos;
      const hitLogo =
        (pos === 'tl' && nx < 0.25 && ny < 0.25) ||
        (pos === 'tr' && nx > 0.75 && ny < 0.25) ||
        (pos === 'bl' && nx < 0.25 && ny > 0.75) ||
        (pos === 'br' && nx > 0.75 && ny > 0.75) ||
        (pos === 'center' && Math.abs(nx - 0.5) < 0.18 && Math.abs(ny - 0.5) < 0.18);
      if (hitLogo) {
        ui.setCanvasSelection({ kind: 'logo' });
        ui.setRail('elements');
        return;
      }
    }

    const alignCard = tpl.kind === 'surface' ? null : hitTestAlignCard(lastDescRef.current, nx, ny);
    const hitSurfaceCard = tpl.kind === 'surface' && nx > 0.15 && nx < 0.85 && ny > 0.12 && ny < 0.88;
    if (alignCard !== null || hitSurfaceCard) {
      const cardIdx = alignCard ?? 0;
      if (alignCard !== null && state.style.blur.on && lastDescRef.current?.cards?.length) {
        const zs = lastDescRef.current.cards.map(c => c.z ?? 0);
        const minZ = Math.min(...zs);
        const maxZ = Math.max(...zs);
        const focus = maxZ - minZ > 0.001
          ? Number(((zs[cardIdx] - minZ) / (maxZ - minZ)).toFixed(2))
          : 0.5;
        useProject.getState().set('style.blur.focus', focus);
        useProject.getState().commit();
      }
      ui.setCanvasSelection({ kind: 'card', index: cardIdx });
      ui.setSelectedLayerId(null);
      ui.setRightOpen(true);
      return;
    }

    ui.setCanvasSelection({ kind: 'camera' });
    ui.setSelectedLayerId(null);
    ui.setRightTab('look');
    ui.openSection('v-cam');
  };

  const handlePointerCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    const cam = useProject.getState().state.style.camera;
    const nextZoom = Math.max(0.1, Math.min(6, Number((cam.zoom - e.deltaY * 0.0012).toFixed(2))));
    useProject.getState().set('style.camera.zoom', nextZoom);
    useProject.getState().commit();
  };

  const handleDragOver = (e: React.DragEvent<HTMLCanvasElement>) => {
    if (
      e.dataTransfer.types.includes('application/x-align-media') ||
      e.dataTransfer.types.includes('Files')
    ) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
    }
  };

  const handleDrop = async (e: React.DragEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;

    const state = useProject.getState().state;
    const tpl = byId(state.templateId);
    const hitCard = tpl.kind === 'surface' ? null : hitTestAlignCard(lastDescRef.current, nx, ny);
    const sel = useUi.getState().canvasSelection;
    const cardIndex = hitCard ?? (sel?.kind === 'card' ? sel.index : 0);

    const mediaId = e.dataTransfer.getData('application/x-align-media');
    if (mediaId) {
      const item = state.media.images.find(m => m.id === mediaId);
      if (!item) return;
      useProject.getState().mutate(s => ({
        ...s,
        media: {
          ...s.media,
          pins: { ...(s.media.pins ?? {}), [cardIndex]: mediaId },
        },
      }));
      useProject.getState().commit();
      toast(`Pinned "${item.name}" to Card #${cardIndex + 1}`);
      return;
    }

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const prevLen = useProject.getState().state.media.images.length;
      const added = await addFiles(e.dataTransfer.files);
      if (added > 0) {
        const nextImages = useProject.getState().state.media.images;
        const firstNew = nextImages[prevLen];
        if (firstNew) {
          useProject.getState().mutate(s => ({
            ...s,
            media: {
              ...s.media,
              pins: { ...(s.media.pins ?? {}), [cardIndex]: firstNew.id },
            },
          }));
          useProject.getState().commit();
          toast(`Pinned "${firstNew.name}" to Card #${cardIndex + 1}`);
        }
      }
    }
  };

  return (
    <>
      <canvas
        ref={canvasRef}
        id="canvas"
        data-lost={lost ? '1' : undefined}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onWheel={handleWheel}
        onDragOver={handleDragOver}
        onDrop={(e) => { void handleDrop(e); }}
      />
      <TransformOverlay getDesc={() => lastDescRef.current} />
      {(error || lost) && (
        <div style={overlayStyle} role="status">
          {error ? `The preview can't start: ${error}` : 'The graphics context was lost. Restoring…'}
        </div>
      )}
    </>
  );
}
