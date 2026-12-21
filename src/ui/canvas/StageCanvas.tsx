import { useEffect, useRef, useState } from 'react';
import { Renderer } from '../../render/Renderer';
import { buildFrame } from '../../engine/buildFrame';
import { syncLabels } from '../../engine/layout';
import { useProject } from '../../state/store';
import { useClock } from '../../state/clockStore';
import { setMediaChangeListener, setVideosPlaying, elementFor } from '../../media/mediaSource';
import { syncVideos } from '../../media/video';
import { getCachedLogo, getLogoElement } from '../../brand/brand';
import { isPreviewFrameDue } from '../../engine/animation';
import { resolveAtTime } from '../../engine/timing';
import { morphFrame } from '../../engine/morph';
import { shotAsProjectState } from '../../state/shots';
import { byId } from '../../templates/registry';
import { onSurfaceTemplateLoaded, renderSurfaceFrame, renderSurfaceMorph } from '../../templates/surface/surfaceBridge';
import { TextAnimationRenderer } from '../../textEffects/TextAnimationRenderer';
import { isTextAnimation } from '../../templates/textAnimations';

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
export function StageCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [lost, setLost] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let renderer: Renderer | null = null;
    const textRenderer = new TextAnimationRenderer();
    let labelCanvas: HTMLCanvasElement | null = null;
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
        renderer = new Renderer(canvas);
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

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);

      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
      last = now;

      if (useClock.getState().playing) useClock.getState().advance(dt);
      const t = useClock.getState().t;

      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      const pw = Math.max(1, Math.round(rect.width * dpr));
      const ph = Math.max(1, Math.round(rect.height * dpr));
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
      if (!(store.dirty || force || t !== lastT)) return;
      const urgent = store.dirty || force;
      if (clockState.playing && t !== lastT && !isPreviewFrameDue(lastDrawAt, now, store.state.animation.previewFps, urgent)) return;

      try {
        // buildFrame needs CSS pixels for layout; then we set device pixels on the descriptor
        const cssW = Math.max(1, Math.round(rect.width));
        const cssH = Math.max(1, Math.round(rect.height));

        const shots = store.state.shots;
        const isMultishot =
          shots.length > 1 ||
          (shots[0]?.timing.trimIn ?? 0) > 0 ||
          (shots[0]?.timing.trimOut ?? 0) > 0;
        const resolved = isMultishot ? resolveAtTime(shots, t) : null;
        const primaryState = resolved
          ? shotAsProjectState(store.state, resolved.primary.shot)
          : store.state;
        const primaryTime = resolved ? resolved.primary.localTime : t;

        const desc = buildFrame(primaryState, primaryTime, cssW, cssH);
        desc.W = pw;
        desc.H = ph;

        const toDesc = resolved?.incoming
          ? (() => {
              const incState = shotAsProjectState(store.state, resolved.incoming.shot);
              const d = buildFrame(incState, resolved.incoming.localTime, cssW, cssH);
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
        const logoId = primaryState.style.logo?.id;
        if (logoId && !logos.has(logoId)) {
          const cached = getCachedLogo(logoId);
          if (cached) {
            logos.set(logoId, cached);
          } else {
            void getLogoElement(logoId).then(() => { force = true; });
          }
        }
        const primaryLayer = byId(primaryState.templateId).kind === 'surface'
          ? renderSurfaceFrame(primaryState, primaryTime, pw, ph)
          : null;
        const incomingState = resolved?.incoming
          ? shotAsProjectState(store.state, resolved.incoming.shot)
          : null;
        const incomingLayer = incomingState && resolved?.incoming && byId(incomingState.templateId).kind === 'surface'
          ? renderSurfaceFrame(incomingState, resolved.incoming.localTime, pw, ph)
          : null;

        const draw = (textOverlay: HTMLCanvasElement | null) => {
          if (renderer && !contextLost) {
            syncLabels({ state: primaryState, logos, labelCanvas, renderer, textOverlay }, pw, ph, primaryTime);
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
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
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

  return (
    <>
      <canvas ref={canvasRef} id="canvas" data-lost={lost ? '1' : undefined} />
      {(error || lost) && (
        <div style={overlayStyle} role="status">
          {error ? `The preview can't start: ${error}` : 'The graphics context was lost. Restoring…'}
        </div>
      )}
    </>
  );
}
