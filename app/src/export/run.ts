import type { ProjectState } from '../state/types';
import { useExport } from '../state/exportStore';
import { Renderer } from '../render/Renderer';
import { buildFrame } from '../engine/buildFrame';
import { syncLabels } from '../engine/layout';
import { clipLength, clipInfo } from '../engine/timing';
import { prepareFrame } from '../media/video';
import { setVideosPlaying } from '../media/video';
import { exportVideo, exportGif, exportImage, exportSequence, download, type ExportResult } from '../engine/export';
import { useClock } from '../state/clockStore';
import { TextAnimationRenderer } from '../textEffects/TextAnimationRenderer';
import { isTextAnimation } from '../templates/textAnimations';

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

function makeAppLike(state: ProjectState, renderer: Renderer, logos: Map<string, HTMLImageElement>, textRenderer: TextAnimationRenderer): AppLike {
  let textOverlay: HTMLCanvasElement | null = null;
  return {
    prepareFrame: async (T: number) => {
      await prepareFrame(T);
      textOverlay = state.style.title.on && state.style.anim.on && isTextAnimation(state.style.anim.kind)
        ? await textRenderer.render(state.style, T, renderer.canvas.width, renderer.canvas.height)
        : null;
    },
    drawExport: (T: number, W: number, H: number) => {
      const desc = buildFrame(state, T, W, H, { resBoost: 1.15 });
      syncLabels({ state, logos, labelCanvas: null, renderer, textOverlay }, W, H, T);
      renderer.render(desc);
    },
    snapshot: (T: number, W: number, H: number, opts = {}) => {
      const bg = state.style.bg;
      const wasTransparent = bg.transparent;
      try {
        // explicit opts.transparent === false overrides project background
        // opts.opaque forces opaque regardless
        bg.transparent = opts.opaque ? false : (opts.transparent === undefined ? wasTransparent : opts.transparent);
        const desc = buildFrame(state, T, W, H, { resBoost: 1.15 });
        syncLabels({ state, logos, labelCanvas: null, renderer, textOverlay }, W, H, T);
        const img = renderer.snapshot(desc);
        return img;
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
    
    // We need logos for label rendering - get from mediaSource
    const { elementFor } = await import('../media/mediaSource');
    const logos = new Map<string, HTMLImageElement>();
    for (const item of state.media.images) {
      const el = elementFor(item);
      if (el && item.kind === 'image' && el instanceof HTMLImageElement) logos.set(item.id, el);
    }
    const logoId = state.style.logo.id;
    if (logoId && !logos.has(logoId)) {
      const { getLogoElement } = await import('../brand/brand');
      const brandLogo = await getLogoElement(logoId);
      if (brandLogo) logos.set(logoId, brandLogo);
    }
    
    const appLike = makeAppLike(state, renderer!, logos, textRenderer);
    const signal = { aborted: false } as AbortSignal;
    
    const onProgress = (p: number) => store.update(p);

    let result: ExportResult;

    switch (kind) {
      case 'video':
        result = await exportVideo(appLike, { format, W, H, fps, quality, duration: effectiveDuration, onProgress, signal });
        break;
      case 'gif':
        result = await exportGif(appLike, { W, H, fps: ex.gifFps || 25, colors: ex.gifColors || 256, duration: effectiveDuration, onProgress, signal });
        break;
      case 'image':
        result = await exportImage(appLike, { T: 0, W, H, format: ex.img as 'png' | 'jpeg' | 'webp', transparent: ex.transparent });
        break;
      case 'sequence':
        result = await exportSequence(appLike, { W, H, fps: ex.seqFps || 30, duration: effectiveDuration, transparent: ex.transparent, onProgress, signal });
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

export class ExportNotReady extends Error {
  constructor(kind: string) {
    super(`The ${kind} exporter is not built yet.`);
    this.name = 'ExportNotReady';
  }
}
