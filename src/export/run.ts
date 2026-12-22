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
import { getLogoElement } from '../brand/brand';
import { applyShotKeyframes } from '../engine/keyframes';
import { applyAudioBeatReact } from '../media/audio';
import { evalCameraStops } from '../engine/layerAnimators';
import { renderShotLayers } from '../engine/kineticLayerRenderer';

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

function makeAppLike(state: ProjectState, renderer: Renderer, logos: Map<string, HTMLImageElement>, textRenderer: TextAnimationRenderer): AppLike {
  let textOverlay: HTMLCanvasElement | null = null;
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
      const { resolved, primaryState, primaryTime, primaryShot, primaryDur, incState } = resolveExportStates(state, T);
      if (primaryShot?.cameraStops && primaryShot.cameraStops.length > 0) {
        const normT = primaryDur > 0 ? primaryTime / primaryDur : 0;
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
      const desc = buildFrame(primaryState, primaryTime, W, H, { resBoost: 1.15 });
      syncLabels({ state: primaryState, logos, labelCanvas: null, renderer, textOverlay }, W, H, primaryTime);
      const primaryLayer = byId(primaryState.templateId).kind === 'surface'
        ? renderSurfaceFrame(primaryState, primaryTime, W, H)
        : null;
      if (resolved?.incoming && resolved.transition && incState) {
        const toDesc = buildFrame(incState, resolved.incoming.localTime, W, H, { resBoost: 1.15 });
        const incomingLayer = byId(incState.templateId).kind === 'surface'
          ? renderSurfaceFrame(incState, resolved.incoming.localTime, W, H)
          : null;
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
        const composited = renderShotLayers(
          primaryShot.layers,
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
    },
    snapshot: (T: number, W: number, H: number, opts = {}) => {
      const bg = state.style.bg;
      const wasTransparent = bg.transparent;
      try {
        // explicit opts.transparent === false overrides project background
        // opts.opaque forces opaque regardless
        bg.transparent = opts.opaque ? false : (opts.transparent === undefined ? wasTransparent : opts.transparent);
        const { resolved, primaryState, primaryTime, primaryShot, primaryDur, incState } = resolveExportStates(state, T);
        if (primaryShot?.cameraStops && primaryShot.cameraStops.length > 0) {
          const normT = primaryDur > 0 ? primaryTime / primaryDur : 0;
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
        const desc = buildFrame(primaryState, primaryTime, W, H, { resBoost: 1.15 });
        syncLabels({ state: primaryState, logos, labelCanvas: null, renderer, textOverlay }, W, H, primaryTime);
        const primaryLayer = byId(primaryState.templateId).kind === 'surface'
          ? renderSurfaceFrame(primaryState, primaryTime, W, H)
          : null;
        let imgData: ImageData;
        if (resolved?.incoming && resolved.transition && incState) {
          const toDesc = buildFrame(incState, resolved.incoming.localTime, W, H, { resBoost: 1.15 });
          const incomingLayer = byId(incState.templateId).kind === 'surface'
            ? renderSurfaceFrame(incState, resolved.incoming.localTime, W, H)
            : null;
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
      } finally {
        bg.transparent = wasTransparent;
      }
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
  if (wasPlaying) clock.advance(0); // ensure clean state
  setVideosPlaying(false);

  try {
    store.start('Preparing frames…');

    const ex = state.export;
    const kind = ex.kind;
    const frame = state.frame;
    
    // Calculate dimensions
    const aspects: Record<string, [number, number]> = {
      '16:9': [16, 9], '4:3': [4, 3], '4:5': [4, 5], '1:1': [1, 1],
      '9:16': [9, 16], '5:4': [5, 4], '3:4': [3, 4], '2:3': [2, 3],
    };
    const [a, b] = aspects[frame.aspect] || [16, 9];
    // ex.scale is the still export's long edge in pixels.
    // for video/sequence/gif, ex.res is the long-edge pixel dimension
    const W = kind === 'image' ? Math.round(ex.scale * a / Math.max(a, b)) : ex.res;
    const H = kind === 'image' ? Math.round(ex.scale * b / Math.max(a, b)) : Math.round(ex.res * b / a);
    
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = W;
    exportCanvas.height = H;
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
    
    const appLike = makeAppLike(state, renderer!, logos, textRenderer);
    const signal = { aborted: false } as AbortSignal;
    
    const onProgress = (p: number) => store.update(p);

    let result: ExportResult;

    switch (kind) {
      case 'video':
        result = await exportVideo(appLike, { format, W, H, fps, quality, duration: effectiveDuration, motionBlurSamples, onProgress, signal });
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
    if (wasPlaying) setVideosPlaying(true);
    renderer?.dispose();
    textRenderer.dispose();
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

export class ExportNotReady extends Error {
  constructor(kind: string) {
    super(`The ${kind} exporter is not built yet.`);
    this.name = 'ExportNotReady';
  }
}
