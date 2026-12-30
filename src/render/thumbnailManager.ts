import { Renderer } from './Renderer';
import { buildFrame } from '../engine/buildFrame';
import { durationRef, numOr } from '../engine/timing';
import { byId } from '../templates/registry';
import { defaults } from '../templates/params';
import { newProject, BASE_STYLE } from '../state/defaults';
import type { ProjectState, ShotState } from '../state/types';
import { shotAsProjectState } from '../state/shots';
import type { Template } from '../templates/types';
import { useProject } from '../state/store';
import {
  isSurfaceTemplatePending,
  onSurfaceTemplateLoaded,
  renderSurfaceFrame,
} from '../templates/surface/surfaceBridge';

const THUMB_W = 320;
const THUMB_H = 256;

interface RegisteredCard {
  id: string;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  onLoaded?: () => void;
  rendered: boolean;
  visible: boolean;
}

let thumbRenderer: Renderer | null = null;

function getThumbRenderer(): Renderer | null {
  if (thumbRenderer && thumbRenderer.gl.isContextLost()) {
    thumbRenderer.abandon();
    thumbRenderer = null;
  }
  if (!thumbRenderer && typeof document !== 'undefined') {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = THUMB_W;
      canvas.height = THUMB_H;
      const r = new Renderer(canvas);
      canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        if (thumbRenderer === r) {
          r.abandon();
          thumbRenderer = null;
        }
      });
      thumbRenderer = r;
    } catch (e) {
      console.warn('Align: thumbnail WebGL renderer failed to initialize:', e);
      return null;
    }
  }
  return thumbRenderer;
}

export function thumbState(t: Template, media: ProjectState['media']): ProjectState {
  const s = newProject();
  s.templateId = t.id;
  s.params = defaults(t);
  s.style = structuredClone(BASE_STYLE);
  if (t.style) {
    for (const [group, values] of Object.entries(t.style)) {
      if (values && typeof values === 'object' && group in s.style) {
        Object.assign((s.style as any)[group], values);
      }
    }
  }
  s.style.labels.on = false;
  if (s.style.title) s.style.title.on = false;
  if (s.style.logo) s.style.logo.on = false;
  s.media = media;
  return s;
}

export function thumbTime(t: Template, s: ProjectState): number {
  if (t.kind === 'flare') {
    const P = s.params as Record<string, unknown>;
    return numOr(P.hold, 0.4) + numOr(P.antic, 0.2) + numOr(P.sweep, 0.8) * 0.42;
  }
  return durationRef(t, s.params) * (t.step ? 0.32 : 0.12);
}

let stripCanvas: HTMLCanvasElement | null = null;
let stripCtx: CanvasRenderingContext2D | null = null;

/**
 * Render a small data-URL thumbnail for a shot at `localTime` using the shared
 * offscreen WebGL2 renderer. Returns null in headless/no-WebGL environments.
 */
export function renderShotThumb(
  project: ProjectState,
  shot: ShotState,
  localTime: number,
  h = 48,
): string | null {
  const renderer = getThumbRenderer();
  if (!renderer || typeof document === 'undefined') return null;
  try {
    const [aw, ah] = (project.frame.aspect || '5:4').split(':').map(Number);
    const ratio = aw > 0 && ah > 0 ? aw / ah : 1.25;
    const w = Math.max(28, Math.min(96, Math.round(h * ratio)));
    if (!stripCanvas) {
      stripCanvas = document.createElement('canvas');
      stripCtx = stripCanvas.getContext('2d');
    }
    if (!stripCtx) return null;
    const shotState = shotAsProjectState(project, shot);
    const desc = buildFrame(shotState, localTime, w, h, { thumb: true });
    desc.W = w;
    desc.H = h;
    const layer = byId(shot.templateId).kind === 'surface'
      ? renderSurfaceFrame(shotState, localTime, w, h)
      : null;
    renderer.blitTo2D(desc, stripCtx, layer);
    return stripCanvas.toDataURL('image/jpeg', 0.75);
  } catch {
    return null;
  }
}

class ThumbnailQueue {
  private cards = new Map<HTMLCanvasElement, RegisteredCard>();
  private stillCache = new Map<string, HTMLCanvasElement>();
  private queue: HTMLCanvasElement[] = [];
  private hoveredId: string | null = null;
  private hoverStart = 0;
  private hoverCache: { id: string; media: ProjectState['media']; state: ProjectState } | null = null;
  private isTicking = false;
  private observer: IntersectionObserver | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      useProject.subscribe((state, prev) => {
        if (state.state.media !== prev.state.media) {
          this.invalidateAll();
        }
      });
      onSurfaceTemplateLoaded(() => {
        this.invalidateSurfaceCards();
      });
      if (typeof IntersectionObserver !== 'undefined') {
        this.observer = new IntersectionObserver(
          entries => {
            let queued = false;
            for (const entry of entries) {
              const canvas = entry.target as HTMLCanvasElement;
              const card = this.cards.get(canvas);
              if (!card) continue;
              card.visible = entry.isIntersecting;
              if (card.visible && !card.rendered && !this.queue.includes(canvas)) {
                this.queue.push(canvas);
                queued = true;
              }
            }
            if (queued) this.ensureTick();
          },
          { rootMargin: '220px 0px', threshold: 0.01 },
        );
      }
    }
  }

  register(id: string, canvas: HTMLCanvasElement, onLoaded?: () => void): () => void {
    const ctx = canvas.getContext('2d');
    if (!ctx) return () => {};

    const cached = this.stillCache.get(id);
    const card: RegisteredCard = {
      id,
      canvas,
      ctx,
      onLoaded,
      rendered: Boolean(cached),
      visible: !this.observer,
    };
    this.cards.set(canvas, card);

    if (cached) {
      ctx.clearRect(0, 0, THUMB_W, THUMB_H);
      ctx.drawImage(cached, 0, 0, THUMB_W, THUMB_H);
      onLoaded?.();
    } else if (this.observer) {
      this.observer.observe(canvas);
    } else {
      if (!this.queue.includes(canvas)) {
        this.queue.push(canvas);
      }
      this.ensureTick();
    }

    return () => {
      this.observer?.unobserve(canvas);
      this.cards.delete(canvas);
      const qIdx = this.queue.indexOf(canvas);
      if (qIdx >= 0) this.queue.splice(qIdx, 1);
      if (this.hoveredId === id) {
        this.hoveredId = null;
      }
    };
  }

  hover(id: string): void {
    if (this.hoveredId === id) return;
    if (this.hoveredId) {
      // Restore previous hovered card to still frame
      this.renderStill(this.hoveredId);
    }
    this.hoveredId = id;
    this.hoverStart = performance.now();
    this.ensureTick();
  }

  unhover(id: string): void {
    if (this.hoveredId === id) {
      this.hoveredId = null;
      this.renderStill(id);
    }
  }

  private invalidateSurfaceCards(): void {
    this.hoverCache = null;
    for (const id of [...this.stillCache.keys()]) {
      if (byId(id).kind === 'surface') this.stillCache.delete(id);
    }
    this.cards.forEach((c, canvas) => {
      if (byId(c.id).kind !== 'surface') return;
      c.rendered = false;
      if (c.visible && !this.queue.includes(canvas)) {
        this.queue.push(canvas);
      }
    });
    this.ensureTick();
  }

  private invalidateAll(): void {
    this.hoverCache = null;
    this.stillCache.clear();
    this.cards.forEach((c, canvas) => {
      c.rendered = false;
      if (c.visible && !this.queue.includes(canvas)) {
        this.queue.push(canvas);
      }
    });
    this.ensureTick();
  }

  private renderStill(id: string): void {
    const cached = this.stillCache.get(id);
    this.cards.forEach(card => {
      if (card.id !== id || !card.visible) return;
      if (cached) {
        card.ctx.clearRect(0, 0, THUMB_W, THUMB_H);
        card.ctx.drawImage(cached, 0, 0, THUMB_W, THUMB_H);
        return;
      }
      this.drawCard(card);
    });
  }

  private drawCard(card: RegisteredCard, timeOffset?: number): boolean {
    const r = getThumbRenderer();
    const t = byId(card.id);
    if (!r || !t) return false;

    if (timeOffset === undefined) {
      const cached = this.stillCache.get(card.id);
      if (cached) {
        card.ctx.clearRect(0, 0, THUMB_W, THUMB_H);
        card.ctx.drawImage(cached, 0, 0, THUMB_W, THUMB_H);
        if (!card.rendered) {
          card.rendered = true;
          card.onLoaded?.();
        }
        return true;
      }
    }

    const media = useProject.getState().state.media;
    let s: ProjectState;
    if (timeOffset !== undefined) {
      if (!this.hoverCache || this.hoverCache.id !== card.id || this.hoverCache.media !== media) {
        this.hoverCache = { id: card.id, media, state: thumbState(t, media) };
      }
      s = this.hoverCache.state;
    } else {
      s = thumbState(t, media);
    }
    const baseT = thumbTime(t, s);
    const T = timeOffset !== undefined ? baseT + timeOffset : baseT;

    try {
      const desc = buildFrame(s, T, THUMB_W, THUMB_H, { thumb: true, rate: 1 });
      const layer = t.kind === 'surface' ? renderSurfaceFrame(s, T, THUMB_W, THUMB_H, { thumb: true }) : null;
      if (t.kind === 'surface' && (!layer || isSurfaceTemplatePending(t.id))) {
        // Triggered async load of Three.js or preset JSON; wait for onSurfaceTemplateLoaded
        return false;
      }
      r.blitTo2D(desc, card.ctx, layer);
      if (timeOffset === undefined && typeof document !== 'undefined') {
        const snap = document.createElement('canvas');
        snap.width = THUMB_W;
        snap.height = THUMB_H;
        const snapCtx = snap.getContext('2d');
        snapCtx?.drawImage(card.canvas, 0, 0, THUMB_W, THUMB_H);
        this.stillCache.set(card.id, snap);
      }
      if (!card.rendered) {
        card.rendered = true;
        card.onLoaded?.();
      }
      return true;
    } catch {
      return false;
    }
  }

  private ensureTick(): void {
    if (this.isTicking) return;
    this.isTicking = true;
    requestAnimationFrame(this.tick);
  }

  private tick = (): void => {
    const start = performance.now();

    // 1. If currently hovering a card, animate visible instances continuously
    if (this.hoveredId) {
      let foundHovered = false;
      const offset = (start - this.hoverStart) / 1000;
      this.cards.forEach(card => {
        if (card.id === this.hoveredId && card.visible) {
          foundHovered = true;
          this.drawCard(card, offset);
        }
      });
      if (!foundHovered) {
        this.hoveredId = null;
      }
    }

    // 2. Process at most 1 visible uncached thumbnail per frame (within 4ms budget)
    //    so typing/scrolling in the template browser stays responsive.
    let drawn = 0;
    while (this.queue.length > 0 && drawn < 1 && performance.now() - start < 4) {
      const nextCanvas = this.queue.shift();
      if (!nextCanvas) break;
      const card = this.cards.get(nextCanvas);
      if (card && card.visible && (!card.rendered || this.hoveredId !== card.id)) {
        this.drawCard(card);
        drawn++;
      }
    }

    // 3. Keep ticking if hovering or queue remains
    if (this.hoveredId || this.queue.length > 0) {
      requestAnimationFrame(this.tick);
    } else {
      this.isTicking = false;
    }
  };
}

export const thumbnailManager = new ThumbnailQueue();
