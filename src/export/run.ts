import type { FrameState, ProjectState } from '../state/types';
import { useExport } from '../state/exportStore';
import { Renderer } from '../render/Renderer';
import { buildFrame } from '../engine/buildFrame';
import { syncLabels } from '../engine/layout';
import { clipLength, clipInfo, resolveAtTime, shotEffectiveDuration, wrapTime } from '../engine/timing';
import { morphFrame } from '../engine/morph';
import { shotAsProjectState } from '../state/shots';
import { byId } from '../templates/registry';
import { renderSurfaceFrame, renderSurfaceMorph } from '../templates/surface/surfaceBridge';
import { prepareFrame } from '../media/video';
import { setVideosPlaying } from '../media/video';
import { exportVideo, exportGif, exportImage, exportSequence, download, type ExportResult } from '../engine/export';
import { useClock } from '../state/clockStore';
import { TextAnimationRenderer } from '../textEffects/TextAnimationRenderer';
import { isTextAnimation } from '../templates/textAnimations';
import { getMedia } from '../media/store';
import { getLogoElement } from '../brand/brand';
import { applyShotKeyframes } from '../engine/keyframes';
import { applyAudioBeatReact } from '../media/audio';
import { evalCameraStops } from '../engine/layerAnimators';
import { renderShotLayers } from '../engine/kineticLayerRenderer';
import { splitGpuShaderLayers } from '../render/shaderPipeline';

/**
 * Produce the file for the current export settings.
 *
 * This is the seam between the UI and the encoder (WebCodecs, GIF, PNG
 * sequence — built in a later milestone). Everything the button needs is
 * already here: it sets progress on `useExport` and resolves when done.
 */

interface AppLike {
  prepareFrame?: (T: number) => Promise<void>;
  drawExport: (T: number, W: number, H: number) => void;
  snapshot: (T: number, W: number, H: number, opts?: { transparent?: boolean; opaque?: boolean }) => ImageData;
  canvas: HTMLCanvasElement;
  logos: Map<string, HTMLImageElement>;
  state: ProjectState;
}

function resolveExportStates(state: ProjectState, T: number) {
  const shots = state.shots ?? [];
  const isMultishot =
    shots.length > 1 ||
    (shots[0]?.timing.trimIn ?? 0) > 0 ||
    (shots[0]?.timing.trimOut ?? 0) > 0;
  const resolved = isMultishot ? resolveAtTime(shots, T) : null;
  const rawPrimary = resolved ? shotAsProjectState(state, resolved.primary.shot) : state;
  const primaryShot = resolved ? resolved.primary.shot : shots[0];
  const primaryDuration = primaryShot ? shotEffectiveDuration(primaryShot) : 6;
  const primaryTime = resolved ? resolved.primary.localTime : T;
  const keyframedPrimary = primaryShot
    ? applyShotKeyframes(rawPrimary, primaryShot, primaryTime, primaryDuration)
    : rawPrimary;
  const primaryState = applyAudioBeatReact(keyframedPrimary, T);

  const incState = resolved?.incoming
    ? (() => {
        const rawInc = shotAsProjectState(state, resolved.incoming.shot);
        const kfInc = applyShotKeyframes(
          rawInc,
          resolved.incoming.shot,
          resolved.incoming.localTime,
          shotEffectiveDuration(resolved.incoming.shot),
        );
        return applyAudioBeatReact(kfInc, T);
      })()
    : null;

  return { resolved, primaryState, primaryTime, primaryShot, primaryDur: primaryDuration, incState };
}

function makeAppLike(
  state: ProjectState,
  renderer: Renderer,
  logos: Map<string, HTMLImageElement>,
  textRenderer: TextAnimationRenderer,
  forceTransparent?: boolean,
): AppLike {
  let textOverlay: HTMLCanvasElement | null = null;

  const buildResolvedFrame = (
    T: number,
    W: number,
    H: number,
    transparentOverride?: boolean,
  ) => {
    const { resolved, primaryState: rawPrimaryState, primaryTime, primaryShot, primaryDur, incState } = resolveExportStates(state, T);
    let primaryState = rawPrimaryState;

    if (transparentOverride !== undefined && primaryState.style.bg.transparent !== transparentOverride) {
      primaryState = {
        ...primaryState,
        style: {
          ...primaryState.style,
          bg: { ...primaryState.style.bg, transparent: transparentOverride },
        },
      };
    }

    if (primaryShot?.cameraStops && primaryShot.cameraStops.length > 0) {
      const normT = primaryDur > 0 ? primaryTime / primaryDur : 0;
      const camInterp = evalCameraStops(
        primaryShot.cameraStops,
        primaryShot.cameraPathMode ?? 'spline',
        normT,
        primaryState.style.camera,
      );
      primaryState = {
        ...primaryState,
        style: {
          ...primaryState.style,
          camera: { ...primaryState.style.camera, ...camInterp },
        },
      };
    }

    const desc = buildFrame(primaryState, primaryTime, W, H, { resBoost: 1.15 });
    syncLabels({ state: primaryState, logos, renderer, textOverlay }, W, H, primaryTime);
    const primaryLayer = byId(primaryState.templateId).kind === 'surface'
      ? renderSurfaceFrame(primaryState, primaryTime, W, H)
      : null;

    const toDesc = resolved?.incoming && resolved.transition && incState
      ? buildFrame(incState, resolved.incoming.localTime, W, H, { resBoost: 1.15 })
      : null;
    const incomingLayer = resolved?.incoming && resolved.transition && incState && byId(incState.templateId).kind === 'surface'
      ? renderSurfaceFrame(incState, resolved.incoming.localTime, W, H)
      : null;

    return { resolved, primaryState, primaryTime, primaryShot, primaryDur, incState, desc, primaryLayer, toDesc, incomingLayer };
  };

  return {
    prepareFrame: async (T: number) => {
      await prepareFrame(T);
      const shots = state.shots ?? [];
      const isMultishot =
        shots.length > 1 ||
        (shots[0]?.timing.trimIn ?? 0) > 0 ||
        (shots[0]?.timing.trimOut ?? 0) > 0;
      const resolved = isMultishot ? resolveAtTime(shots, T) : null;
      const activeStyle = resolved ? resolved.primary.shot.style : state.style;
      const activeTime = resolved ? resolved.primary.localTime : T;
      textOverlay = activeStyle.title.on && activeStyle.anim.on && isTextAnimation(activeStyle.anim.kind)
        ? await textRenderer.render(activeStyle, activeTime, renderer.canvas.width, renderer.canvas.height)
        : null;
    },
    drawExport: (T: number, W: number, H: number) => {
      const { resolved, primaryState, primaryTime, primaryShot, primaryDur, incState, desc, primaryLayer, toDesc, incomingLayer } = buildResolvedFrame(T, W, H, forceTransparent ? true : undefined);
      if (resolved?.incoming && resolved.transition && incState && toDesc) {
        const tr = resolved.transition.transition;
        if (tr.kind === 'morph') {
          if (primaryLayer && incomingLayer) {
            const morphedLayer = renderSurfaceMorph(
              primaryState,
              incState,
              primaryTime,
              resolved.incoming.localTime,
              resolved.transition.progress,
              W,
              H,
              tr.morphSpread ?? 0.45,
            );
            renderer.render(morphFrame(desc, toDesc, resolved.transition.progress, tr), null, morphedLayer);
          } else if (primaryLayer || incomingLayer) {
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
          primaryDur,
        );
        if (gpuPasses.length > 0) {
          renderer.applyGpuEffects(gpuPasses, W, H);
        }
        if (remainingLayers.length > 0) {
          const composited = renderShotLayers(
            remainingLayers,
            renderer.canvas,
            W,
            H,
            primaryTime,
            primaryDur,
            primaryState.media.images,
          );
          if (composited) {
            renderer.drawFullCanvasOverlay(composited, W, H);
          }
        }
      }
    },
    snapshot: (T: number, W: number, H: number, opts = {}) => {
      const transparentOverride = opts.opaque ? false : opts.transparent;
      const { resolved, primaryState, primaryTime, primaryShot, primaryDur, incState, desc, primaryLayer, toDesc, incomingLayer } = buildResolvedFrame(T, W, H, transparentOverride);
      let imgData: ImageData;
      if (resolved?.incoming && resolved.transition && incState && toDesc) {
        const tr = resolved.transition.transition;
        if (tr.kind === 'morph') {
          if (primaryLayer && incomingLayer) {
            const morphedLayer = renderSurfaceMorph(
              primaryState,
              incState,
              primaryTime,
              resolved.incoming.localTime,
              resolved.transition.progress,
              W,
              H,
              tr.morphSpread ?? 0.45,
            );
            imgData = renderer.snapshot(morphFrame(desc, toDesc, resolved.transition.progress, tr), undefined, morphedLayer);
          } else if (primaryLayer || incomingLayer) {
            imgData = renderer.snapshotTransition(desc, toDesc, {
              ...tr,
              kind: 'blur',
              progress: resolved.transition.progress,
            }, undefined, primaryLayer, incomingLayer);
          } else {
            imgData = renderer.snapshot(morphFrame(desc, toDesc, resolved.transition.progress, tr));
          }
        } else {
          imgData = renderer.snapshotTransition(desc, toDesc, {
            ...tr,
            progress: resolved.transition.progress,
          }, undefined, primaryLayer, incomingLayer);
        }
      } else {
        imgData = renderer.snapshot(desc, undefined, primaryLayer);
      }
      if (primaryShot?.layers && primaryShot.layers.some(l => l.visible) && typeof document !== 'undefined') {
        const tmp = document.createElement('canvas');
        tmp.width = W;
        tmp.height = H;
        const tCtx = tmp.getContext('2d');
        if (tCtx) {
          tCtx.putImageData(imgData, 0, 0);
          const composited = renderShotLayers(
            primaryShot.layers,
            tmp,
            W,
            H,
            primaryTime,
            primaryDur,
            primaryState.media.images,
          );
          const cCtx = composited?.getContext('2d');
          if (cCtx) return cCtx.getImageData(0, 0, W, H);
        }
      }
      return imgData;
    },
    canvas: renderer.canvas,
    logos,
    state,
  };
}

export async function runExport(state: ProjectState): Promise<void> {
  const store = useExport.getState();
  let renderer: Renderer | null = null;
  const textRenderer = new TextAnimationRenderer();

  // Pause preview during export to prevent conflicts with shared video pool
  const clock = useClock.getState();
  const wasPlaying = clock.playing;
  if (wasPlaying) clock.pause();
  setVideosPlaying(false);

  try {
    const controller = store.start('Preparing frames…');

    const ex = state.export;
    const kind = ex.kind;
    const frame = state.frame;

    // Calculate dimensions using long-edge sizing; video/gif/sequence require even dimensions for H.264/VP9
    const aspects: Record<string, [number, number]> = {
      '16:9': [16, 9], '4:3': [4, 3], '4:5': [4, 5], '1:1': [1, 1],
      '9:16': [9, 16], '5:4': [5, 4], '3:4': [3, 4], '2:3': [2, 3],
    };
    const [a, b] = aspects[frame.aspect] || [16, 9];
    const longEdge = kind === 'image' ? ex.scale : ex.res;
    const maxSide = Math.max(a, b);
    const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);
    const W = kind === 'image' ? Math.round((longEdge * a) / maxSide) : even((longEdge * a) / maxSide);
    const H = kind === 'image' ? Math.round((longEdge * b) / maxSide) : even((longEdge * b) / maxSide);
    const useSupersample = kind === 'video' && Boolean(ex.supersample);
    const ssScale = useSupersample ? Math.min(2, 3840 / Math.max(W, H)) : 1;
    const renderW = ssScale > 1.05 ? even(W * ssScale) : W;
    const renderH = ssScale > 1.05 ? even(H * ssScale) : H;

    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = renderW;
    exportCanvas.height = renderH;
    renderer = new Renderer(exportCanvas);

    const naturalDuration = clipLength(state);
    const duration = ex.duration || naturalDuration;
    // Seamless mode: retime to fit whole number of loops
    let effectiveDuration = duration;
    if (ex.seamless && duration > 0) {
      const info = clipInfo(state);
      const loops = Math.max(1, Math.round(duration / info.loop));
      effectiveDuration = loops * info.loop;
    }
    const fps = ex.fps;
    const quality = ex.quality;
    const format = ex.format;
    const motionBlurSamples = ex.motionBlur ? 4 : 1;

    // We need logos for label rendering - get from mediaSource across all shots
    const { elementFor } = await import('../media/mediaSource');
    const logos = new Map<string, HTMLImageElement>();
    const allMedia = [
      ...state.media.images,
      ...(state.shots ?? []).flatMap(s => s.media.images),
    ];
    for (const item of allMedia) {
      const el = elementFor(item);
      if (el && item.kind === 'image' && el instanceof HTMLImageElement) logos.set(item.id, el);
    }
    const logoIds = new Set<string>();
    if (state.style.logo.id) logoIds.add(state.style.logo.id);
    for (const ov of state.style.overlays ?? []) {
      if (ov.logoId) logoIds.add(ov.logoId);
    }
    for (const shot of state.shots ?? []) {
      if (shot.style.logo.id) logoIds.add(shot.style.logo.id);
      for (const ov of shot.style.overlays ?? []) {
        if (ov.logoId) logoIds.add(ov.logoId);
      }
    }
    for (const logoId of logoIds) {
      if (!logos.has(logoId)) {
        const brandLogo = await getLogoElement(logoId);
        if (brandLogo) logos.set(logoId, brandLogo);
      }
    }

    const videoAlpha = kind === 'video' && format === 'webm' && Boolean(ex.alpha);
    let exportAudio: { blob: Blob; volume: number; offset: number } | null = null;
    if (kind === 'video' && state.audio && ex.includeAudio !== false) {
      const rec = await getMedia(state.audio.id).catch(() => undefined);
      if (rec?.blob) {
        exportAudio = {
          blob: rec.blob,
          volume: state.audio.volume,
          offset: state.audio.offset,
        };
      }
    }

    const appLike = makeAppLike(state, renderer!, logos, textRenderer, videoAlpha);
    const signal = controller.signal;

    const onProgress = (p: number) => store.update(p);

    let result: ExportResult;

    switch (kind) {
      case 'video':
        result = await exportVideo(appLike, { format, W, H, renderW, renderH, fps, quality, duration: effectiveDuration, motionBlurSamples, alpha: videoAlpha, audio: exportAudio, onProgress, signal });
        break;
      case 'gif':
        result = await exportGif(appLike, { W, H, fps: ex.gifFps || 25, colors: ex.gifColors || 256, duration: effectiveDuration, motionBlurSamples, onProgress, signal });
        break;
      case 'image':
        result = await exportImage(appLike, {
          T: wrapTime(clock.t, naturalDuration),
          W,
          H,
          format: ex.img as 'png' | 'jpeg' | 'webp',
          transparent: ex.transparent,
        });
        break;
      case 'sequence':
        result = await exportSequence(appLike, { W, H, fps: ex.seqFps || 30, duration: effectiveDuration, transparent: ex.transparent, motionBlurSamples, onProgress, signal });
        break;
      default:
        throw new Error(`Unknown export kind: ${kind}`);
    }

    const dlResult = await download(result.blob, result.filename);
    if (dlResult === 'declined') {
      store.fail('Save cancelled');
      return;
    }
    store.finish();
  } catch (err) {
    store.fail(err instanceof Error ? err.message : 'Export failed');
    throw err;
  } finally {
    // Restore preview playback state
    if (wasPlaying) {
      useClock.getState().play();
      setVideosPlaying(true);
    }
    renderer?.dispose(true);
    textRenderer.dispose();
  }
}

let queueDraining = false;

/** Enqueue an export job so users can keep queuing formats/aspects without blocking. */
export function enqueueExport(state: ProjectState, label?: string): string {
  const store = useExport.getState();
  const kind = state.export.kind;
  const tag = label || `${kind.toUpperCase()} · ${state.frame.aspect}`;
  const id = store.enqueue({
    label: tag,
    kind,
    aspect: state.frame.aspect,
    state: structuredClone(state),
  });
  void drainExportQueue();
  return id;
}

async function drainExportQueue(): Promise<void> {
  if (queueDraining) return;
  queueDraining = true;
  try {
    while (true) {
      const next = useExport.getState().queue.find(j => j.status === 'queued');
      if (!next) break;
      useExport.getState().updateJob(next.id, { status: 'running', progress: 0 });
      try {
        await runExport(next.state);
        useExport.getState().updateJob(next.id, { status: 'done', progress: 1 });
      } catch (err) {
        const isAbort = err instanceof DOMException && err.name === 'AbortError';
        useExport.getState().updateJob(next.id, {
          status: isAbort ? 'cancelled' : 'error',
          error: err instanceof Error ? err.message : 'Export failed',
        });
      } finally {
        useExport.getState().reset();
      }
    }
  } finally {
    queueDraining = false;
  }
}

export async function runBatchExport(state: ProjectState, aspects: FrameState['aspect'][]): Promise<void> {
  if (aspects.length === 0) return;
  const [bw, bh] = state.frame.aspect.split(':').map(Number);
  const baseRatio = bw && bh ? bw / bh : 16 / 9;

  for (const aspect of aspects) {
    const [tw, th] = aspect.split(':').map(Number);
    const targetRatio = tw && th ? tw / th : baseRatio;
    const zoomScale = targetRatio < baseRatio ? Math.max(0.55, Math.sqrt(targetRatio / baseRatio)) : 1;

    const variant: ProjectState = {
      ...state,
      frame: { ...state.frame, aspect },
      style: {
        ...state.style,
        camera: {
          ...state.style.camera,
          zoom: Number((state.style.camera.zoom * zoomScale).toFixed(2)),
        },
      },
      shots: state.shots.map(sh => ({
        ...sh,
        style: {
          ...sh.style,
          camera: {
            ...sh.style.camera,
            zoom: Number((sh.style.camera.zoom * zoomScale).toFixed(2)),
          },
        },
      })),
    };
    await runExport(variant);
  }
}
