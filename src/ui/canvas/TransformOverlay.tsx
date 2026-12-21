import { useRef } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { useProject } from '../../state/store';
import { useUi } from '../../state/uiStore';
import { overlayLayerBox } from '../../engine/layout';
import type { LogoPos } from '../../state/types';

interface Box {
  cx: number;
  cy: number;
  w: number;
  h: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Direct on-canvas transform box & corner scale handles for the selected
 * Title, Logo, Overlay Layer, or Solar element.
 */
export function TransformOverlay() {
  const sel = useUi(s => s.canvasSelection);
  const state = useProject(s => s.state);
  const overlayRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    mode: 'move' | 'scale';
    startX: number;
    startY: number;
    initX: number;
    initY: number;
    initScale: number;
  } | null>(null);

  if (!sel || sel.kind === 'camera' || sel.kind === 'card' || sel.kind === 'labels') {
    return null;
  }

  let box: Box | null = null;
  let currentX = 0;
  let currentY = 0;
  let currentScale = 1;

  if (sel.kind === 'title' && state.style.title.on) {
    const ti = state.style.title;
    const sc = ti.size || 1;
    box = {
      cx: 0.5,
      cy: ti.y ?? 0.5,
      w: clamp((ti.text?.length || 6) * 0.042 * sc, 0.18, 0.86),
      h: clamp(0.11 * sc, 0.06, 0.45),
    };
    currentX = 0.5;
    currentY = box.cy;
    currentScale = sc;
  } else if (sel.kind === 'logo' && state.style.logo.on) {
    const lg = state.style.logo;
    const pos = lg.pos || 'br';
    const sz = lg.size || 0.14;
    const cx = pos === 'center' ? 0.5 : pos.endsWith('l') ? 0.08 + sz / 2 : 0.92 - sz / 2;
    const cy = pos === 'center' ? 0.5 : pos.startsWith('t') ? 0.08 + sz / 2 : 0.92 - sz / 2;
    box = { cx, cy, w: sz, h: sz };
    currentX = cx;
    currentY = cy;
    currentScale = sz;
  } else if (sel.kind === 'overlay') {
    const ov = (state.style.overlays ?? []).find(o => o.id === sel.id && o.on);
    if (ov) {
      box = overlayLayerBox(ov, 1000, 1000, state.composition.padding);
      currentX = ov.x;
      currentY = ov.y;
      currentScale = ov.scale;
    }
  } else if (sel.kind === 'solar-layer') {
    box = { cx: 0.5, cy: 0.5, w: 0.22, h: 0.22 };
    const solarScale = Number(state.params[`solar_${sel.id}_scale`] ?? 1);
    currentScale = Number.isFinite(solarScale) ? solarScale : 1;
  }

  if (!box) return null;

  const startDrag = (mode: 'move' | 'scale', e: ReactPointerEvent<HTMLElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      initX: currentX,
      initY: currentY,
      initScale: currentScale,
    };
  };

  const onMove = (e: ReactPointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    const root = overlayRef.current;
    if (!drag || !root) return;
    const rect = root.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const dx = (e.clientX - drag.startX) / rect.width;
    const dy = (e.clientY - drag.startY) / rect.height;

    if (drag.mode === 'move') {
      if (sel.kind === 'title') {
        useProject.getState().set('style.title.y', Number(clamp(drag.initY + dy, 0.05, 0.95).toFixed(3)));
      } else if (sel.kind === 'logo') {
        const nx = drag.initX + dx;
        const ny = drag.initY + dy;
        let nextPos: LogoPos = 'center';
        if (Math.abs(nx - 0.5) > 0.16 || Math.abs(ny - 0.5) > 0.16) {
          nextPos = `${ny < 0.5 ? 't' : 'b'}${nx < 0.5 ? 'l' : 'r'}` as LogoPos;
        }
        useProject.getState().set('style.logo.pos', nextPos);
      } else if (sel.kind === 'overlay') {
        const nx = Number(clamp(drag.initX + dx, -0.5, 0.5).toFixed(3));
        const ny = Number(clamp(drag.initY + dy, -0.5, 0.5).toFixed(3));
        useProject.getState().mutate(s => ({
          ...s,
          style: {
            ...s.style,
            overlays: (s.style.overlays ?? []).map(o =>
              o.id === sel.id ? { ...o, x: nx, y: ny } : o,
            ),
          },
        }));
      }
    } else {
      const delta = (dx + dy) * 1.4;
      if (sel.kind === 'title') {
        useProject.getState().set('style.title.size', Number(clamp(drag.initScale + delta, 0.3, 3).toFixed(2)));
      } else if (sel.kind === 'logo') {
        useProject.getState().set('style.logo.size', Number(clamp(drag.initScale + delta * 0.25, 0.05, 0.45).toFixed(2)));
      } else if (sel.kind === 'overlay') {
        const nextScale = Number(clamp(drag.initScale + delta, 0.25, 3).toFixed(2));
        useProject.getState().mutate(s => ({
          ...s,
          style: {
            ...s.style,
            overlays: (s.style.overlays ?? []).map(o =>
              o.id === sel.id ? { ...o, scale: nextScale } : o,
            ),
          },
        }));
      } else if (sel.kind === 'solar-layer') {
        const nextScale = Number(clamp(drag.initScale + delta, 0.3, 2.5).toFixed(2));
        useProject.getState().set(`params.solar_${sel.id}_scale`, nextScale);
      }
    }
  };

  const endDrag = (e: ReactPointerEvent<HTMLElement>) => {
    if (!dragRef.current) return;
    dragRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    useProject.getState().commit();
  };

  const leftPct = (box.cx - box.w / 2) * 100;
  const topPct = (box.cy - box.h / 2) * 100;
  const widthPct = box.w * 100;
  const heightPct = box.h * 100;

  return (
    <div ref={overlayRef} className="xf-overlay" aria-hidden="true">
      <div
        className="xf-box"
        style={{
          left: `${leftPct}%`,
          top: `${topPct}%`,
          width: `${widthPct}%`,
          height: `${heightPct}%`,
        }}
        onPointerDown={e => startDrag('move', e)}
        onPointerMove={onMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        {(['nw', 'ne', 'sw', 'se'] as const).map(corner => (
          <span
            key={corner}
            className={`xf-handle xf-${corner}`}
            onPointerDown={e => startDrag('scale', e)}
            onPointerMove={onMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
          />
        ))}
      </div>
    </div>
  );
}
