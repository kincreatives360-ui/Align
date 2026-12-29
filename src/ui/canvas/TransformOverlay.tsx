import { useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { useProject } from '../../state/store';
import { useUi } from '../../state/uiStore';
import { getActiveShotIndex } from '../../state/shots';
import { overlayLayerBox } from '../../engine/layout';
import { mat4, lookAt } from '../../engine/math';
import type { FrameDescriptor, LogoPos, ShotLayer } from '../../state/types';

interface Box {
  cx: number;
  cy: number;
  w: number;
  h: number;
  rotation?: number;
  canRotate?: boolean;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function projectCardBox(desc: FrameDescriptor | null, cardIndex: number): Box | null {
  if (!desc || cardIndex < 0 || cardIndex >= desc.cards.length || desc.W <= 0 || desc.H <= 0) {
    return null;
  }
  const c = desc.cards[cardIndex];
  if (c.opacity <= 0.02) return null;
  const cam = desc.camera;
  const proj = mat4.perspective(cam.fov, desc.W / desc.H, 0.05, 200);
  const view = lookAt(cam.eye, cam.target || [0, 0, 0], cam.up || [0, 1, 0]);
  const vp = mat4.mul(proj, view);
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
  if (maxX <= minX || maxY <= minY) return null;
  return {
    cx: (minX + maxX) * 0.5,
    cy: (minY + maxY) * 0.5,
    w: clamp(maxX - minX, 0.04, 0.96),
    h: clamp(maxY - minY, 0.04, 0.96),
  };
}

function shotLayerBox(layer: ShotLayer): Box {
  const sc = Math.max(0.1, layer.scale || 1);
  let w = 0.3 * sc;
  let h = 0.16 * sc;
  if (layer.kind === 'shape' && layer.shape) {
    w = clamp(layer.shape.width * sc, 0.05, 0.95);
    h = clamp(layer.shape.height * sc, 0.05, 0.95);
  } else if (layer.kind === 'media') {
    w = clamp(0.6 * sc, 0.05, 0.95);
    h = clamp(0.6 * sc, 0.05, 0.95);
  } else if (layer.kind === 'vector') {
    w = clamp(0.42 * sc, 0.06, 0.95);
    h = clamp(0.42 * sc, 0.06, 0.95);
  } else if (layer.kind === 'text' && layer.text) {
    const textLen = Math.max(3, layer.text.content.length);
    w = clamp(textLen * layer.text.size * 0.55 * sc, 0.1, 0.92);
    h = clamp(layer.text.size * 1.4 * sc, 0.06, 0.6);
  }
  return {
    cx: 0.5 + layer.x,
    cy: 0.5 + layer.y,
    w,
    h,
    rotation: layer.rotation || 0,
    canRotate: true,
  };
}

/**
 * Direct on-canvas transform box, corner scale handles, and rotation handle
 * for the selected Title, Logo, Overlay Layer, Solar element, ShotLayer, or Card.
 */
export function TransformOverlay({ getDesc }: { getDesc?: () => FrameDescriptor | null }) {
  const sel = useUi(s => s.canvasSelection);
  const state = useProject(s => s.state);
  const overlayRef = useRef<HTMLDivElement>(null);
  const [editingText, setEditingText] = useState<string | null>(null);
  const dragRef = useRef<{
    mode: 'move' | 'scale' | 'rotate';
    startX: number;
    startY: number;
    initX: number;
    initY: number;
    initScale: number;
    initScaleY: number;
    initRot: number;
    centerPxX: number;
    centerPxY: number;
    startAngle: number;
  } | null>(null);

  if (!sel || sel.kind === 'camera' || sel.kind === 'labels') {
    return null;
  }

  let box: Box | null = null;
  let currentX = 0;
  let currentY = 0;
  let currentScale = 1;
  let currentScaleY = 1;
  let currentRot = 0;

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
  } else if (sel.kind === 'shot-layer') {
    const activeShot = state.shots[getActiveShotIndex(state)];
    const layer = (activeShot?.layers ?? []).find(l => l.id === sel.id && l.visible);
    if (layer) {
      box = shotLayerBox(layer);
      currentX = layer.x;
      currentY = layer.y;
      currentScale = layer.scale || 1;
      currentRot = layer.rotation || 0;
    }
  } else if (sel.kind === 'card') {
    const ov = state.style.cardOverrides?.[sel.index];
    const projected = projectCardBox(getDesc ? getDesc() : null, sel.index);
    box = projected
      ? { ...projected, canRotate: true }
      : { cx: 0.5, cy: 0.5, w: 0.45, h: 0.45, canRotate: true };
    currentX = ov?.x ?? 0;
    currentY = ov?.y ?? 0;
    currentScale = ov?.sx ?? 1;
    currentScaleY = ov?.sy ?? 1;
    currentRot = ov?.rz ?? 0;
  }

  if (!box) return null;

  const startDrag = (mode: 'move' | 'scale' | 'rotate', e: ReactPointerEvent<HTMLElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = overlayRef.current?.getBoundingClientRect();
    const centerPxX = rect ? rect.left + box!.cx * rect.width : e.clientX;
    const centerPxY = rect ? rect.top + box!.cy * rect.height : e.clientY;
    const startAngle = Math.atan2(e.clientY - centerPxY, e.clientX - centerPxX);
    dragRef.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      initX: currentX,
      initY: currentY,
      initScale: currentScale,
      initScaleY: currentScaleY,
      initRot: currentRot,
      centerPxX,
      centerPxY,
      startAngle,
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
      } else if (sel.kind === 'shot-layer') {
        const nx = Number(clamp(drag.initX + dx, -0.5, 0.5).toFixed(3));
        const ny = Number(clamp(drag.initY + dy, -0.5, 0.5).toFixed(3));
        useProject.getState().mutate(s => {
          const idx = getActiveShotIndex(s);
          return {
            ...s,
            shots: s.shots.map((sh, i) =>
              i === idx
                ? {
                    ...sh,
                    layers: (sh.layers ?? []).map(l =>
                      l.id === sel.id ? { ...l, x: nx, y: ny } : l,
                    ),
                  }
                : sh,
            ),
          };
        });
      } else if (sel.kind === 'card') {
        const cardIdx = sel.index;
        const nx = Number(clamp(drag.initX + dx * 2.5, -10, 10).toFixed(3));
        const ny = Number(clamp(drag.initY - dy * 2.5, -10, 10).toFixed(3));
        useProject.getState().mutate(s => ({
          ...s,
          style: {
            ...s.style,
            cardOverrides: {
              ...(s.style.cardOverrides ?? {}),
              [cardIdx]: {
                ...(s.style.cardOverrides?.[cardIdx] ?? {}),
                x: nx,
                y: ny,
              },
            },
          },
        }));
      }
    } else if (drag.mode === 'scale') {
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
      } else if (sel.kind === 'shot-layer') {
        const nextScale = Number(clamp(drag.initScale + delta, 0.1, 3).toFixed(2));
        useProject.getState().mutate(s => {
          const idx = getActiveShotIndex(s);
          return {
            ...s,
            shots: s.shots.map((sh, i) =>
              i === idx
                ? {
                    ...sh,
                    layers: (sh.layers ?? []).map(l =>
                      l.id === sel.id ? { ...l, scale: nextScale } : l,
                    ),
                  }
                : sh,
            ),
          };
        });
      } else if (sel.kind === 'card') {
        const cardIdx = sel.index;
        const nextSX = Number(clamp(drag.initScale + delta, 0.1, 5).toFixed(2));
        const nextSY = Number(clamp(drag.initScaleY + delta, 0.1, 5).toFixed(2));
        useProject.getState().mutate(s => ({
          ...s,
          style: {
            ...s.style,
            cardOverrides: {
              ...(s.style.cardOverrides ?? {}),
              [cardIdx]: {
                ...(s.style.cardOverrides?.[cardIdx] ?? {}),
                sx: nextSX,
                sy: nextSY,
              },
            },
          },
        }));
      }
    } else if (drag.mode === 'rotate') {
      const curAngle = Math.atan2(e.clientY - drag.centerPxY, e.clientX - drag.centerPxX);
      const deltaDeg = ((curAngle - drag.startAngle) * 180) / Math.PI;
      if (sel.kind === 'shot-layer') {
        const nextRot = Number((drag.initRot + deltaDeg).toFixed(1));
        useProject.getState().mutate(s => {
          const idx = getActiveShotIndex(s);
          return {
            ...s,
            shots: s.shots.map((sh, i) =>
              i === idx
                ? {
                    ...sh,
                    layers: (sh.layers ?? []).map(l =>
                      l.id === sel.id ? { ...l, rotation: nextRot } : l,
                    ),
                  }
                : sh,
            ),
          };
        });
      } else if (sel.kind === 'card') {
        const cardIdx = sel.index;
        const nextRz = Number((drag.initRot - deltaDeg).toFixed(1));
        useProject.getState().mutate(s => ({
          ...s,
          style: {
            ...s.style,
            cardOverrides: {
              ...(s.style.cardOverrides ?? {}),
              [cardIdx]: {
                ...(s.style.cardOverrides?.[cardIdx] ?? {}),
                rz: nextRz,
              },
            },
          },
        }));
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

  const getEditableText = (): string | null => {
    if (!sel) return null;
    if (sel.kind === 'title') return state.style.title.text ?? '';
    if (sel.kind === 'overlay') {
      const ov = (state.style.overlays ?? []).find(o => o.id === sel.id);
      if (ov && (ov.kind === 'text' || ov.kind === 'pill')) return ov.text ?? '';
    }
    if (sel.kind === 'shot-layer') {
      const activeIdx = getActiveShotIndex(state);
      const layer = (state.shots[activeIdx]?.layers ?? []).find(l => l.id === sel.id);
      if (layer?.kind === 'text' && layer.text) return layer.text.content;
    }
    return null;
  };

  const commitInlineText = (value: string) => {
    if (!sel) return;
    if (sel.kind === 'title') {
      useProject.getState().set('style.title.text', value);
      useProject.getState().commit();
    } else if (sel.kind === 'overlay') {
      useProject.getState().mutate(s => ({
        ...s,
        style: {
          ...s.style,
          overlays: (s.style.overlays ?? []).map(o => (o.id === sel.id ? { ...o, text: value } : o)),
        },
      }));
      useProject.getState().commit();
    } else if (sel.kind === 'shot-layer') {
      const activeIdx = getActiveShotIndex(useProject.getState().state);
      useProject.getState().mutate(s => ({
        ...s,
        shots: s.shots.map((sh, i) =>
          i === activeIdx
            ? {
                ...sh,
                layers: (sh.layers ?? []).map(l =>
                  l.id === sel.id && l.text ? { ...l, name: value.slice(0, 22) || l.name, text: { ...l.text, content: value } } : l,
                ),
              }
            : sh,
        ),
      }));
      useProject.getState().commit();
    }
    setEditingText(null);
  };

  const leftPct = (box.cx - box.w / 2) * 100;
  const topPct = (box.cy - box.h / 2) * 100;
  const widthPct = box.w * 100;
  const heightPct = box.h * 100;
  const canEditInline = getEditableText() !== null;

  return (
    <div ref={overlayRef} className="xf-overlay" aria-hidden={editingText === null}>
      <div
        className="xf-box"
        style={{
          left: `${leftPct}%`,
          top: `${topPct}%`,
          width: `${widthPct}%`,
          height: `${heightPct}%`,
          transform: box.rotation ? `rotate(${box.rotation}deg)` : undefined,
        }}
        title={canEditInline ? 'Drag to move · Double-click to edit text' : 'Drag to move'}
        onPointerDown={e => {
          if (editingText !== null) return;
          if (sel?.kind === 'shot-layer') {
            const activeIdx = getActiveShotIndex(state);
            const l = (state.shots[activeIdx]?.layers ?? []).find(x => x.id === sel.id);
            if (l?.locked) return;
          }
          startDrag('move', e);
        }}
        onPointerMove={onMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onDoubleClick={e => {
          const cur = getEditableText();
          if (cur === null) return;
          e.stopPropagation();
          setEditingText(cur);
        }}
      >
        {editingText !== null && (
          <input
            className="txt xf-inline-input"
            aria-label="Edit on-canvas text"
            autoFocus
            value={editingText}
            onPointerDown={e => e.stopPropagation()}
            onChange={e => setEditingText(e.target.value)}
            onBlur={() => commitInlineText(editingText)}
            onKeyDown={e => {
              if (e.key === 'Enter') {
                e.preventDefault();
                commitInlineText(editingText);
              } else if (e.key === 'Escape') {
                e.preventDefault();
                setEditingText(null);
              }
            }}
          />
        )}
        {box.canRotate && (
          <>
            <span className="xf-rotate-line" />
            <span
              className="xf-rotate-handle"
              title="Drag to rotate"
              onPointerDown={e => startDrag('rotate', e)}
              onPointerMove={onMove}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
            />
          </>
        )}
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
