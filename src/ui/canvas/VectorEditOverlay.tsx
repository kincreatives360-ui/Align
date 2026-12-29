import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, MouseEvent as ReactMouseEvent } from 'react';
import { useProject } from '../../state/store';
import { useUi } from '../../state/uiStore';
import { getActiveShotIndex } from '../../state/shots';
import {
  hitTestEditNetwork,
  networkToSvgData,
  segmentControlPoints,
  type Vec2,
  type VectorNetwork,
} from '../../engine/vectorNetwork';
import {
  createVectorEditState,
  editDeleteSelection,
  editPointerDown,
  editPointerMove,
  editPointerUp,
  editSetTool,
  getVisibleHandles,
  type EditModifiers,
  type VectorEditState,
} from '../../engine/vectorEditMachine';

/**
 * Decoupled SVG renderer + pointer/keyboard bridge for Vector Edit (Node) Mode.
 *
 * Keeps all selection, transform, bending, and deletion state in
 * `vectorEditMachine.ts`, committing to undo/redo history only once on
 * `pointerUp` (or discrete delete/bend-click actions) when geometry changed.
 */
export function VectorEditOverlay() {
  const svgRef = useRef<SVGSVGElement>(null);
  const layerIdRef = useRef<string | null>(null);
  const [size, setSize] = useState<{ w: number; h: number }>({ w: 640, h: 360 });
  const [showTip, setShowTip] = useState(true);

  useEffect(() => {
    const id = setTimeout(() => setShowTip(false), 4500);
    return () => clearTimeout(id);
  }, []);

  // Seed state from the selected vector path layer (or the latest path layer in the active shot)
  const [edit, setEdit] = useState<VectorEditState>(() => {
    const selId = useUi.getState().selectedLayerId;
    const st = useProject.getState().state;
    const shot = st.shots[getActiveShotIndex(st)];
    const layers = shot?.layers ?? [];
    const target =
      (selId ? layers.find(l => l.id === selId && l.kind === 'vector' && l.vector?.preset === 'path') : undefined) ??
      [...layers].reverse().find(l => l.kind === 'vector' && l.vector?.preset === 'path');
    if (target?.vector?.network) {
      layerIdRef.current = target.id;
      if (selId !== target.id) useUi.getState().setSelectedLayerId(target.id);
      return createVectorEditState(target.vector.network);
    }
    return createVectorEditState();
  });

  // Track live rendered pixel dimensions so hit testing and handle sizes stay zoom-independent
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const update = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) setSize({ w: r.width, h: r.height });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const syncNetwork = useCallback((net: VectorNetwork, commit: boolean) => {
    const curId = layerIdRef.current;
    if (!curId) return;
    useProject.getState().mutate(s => {
      const idx = getActiveShotIndex(s);
      return {
        ...s,
        shots: s.shots.map((sh, i) =>
          i === idx
            ? {
                ...sh,
                layers: (sh.layers ?? []).map(l =>
                  l.id === curId && l.vector
                    ? {
                        ...l,
                        vector: {
                          ...l.vector,
                          network: structuredClone(net),
                          closed: net.regions.length > 0,
                        },
                      }
                    : l,
                ),
              }
            : sh,
        ),
      };
    });
    if (commit) useProject.getState().commit();
  }, []);

  const exitEdit = useCallback(() => {
    useUi.getState().setStageVectorEdit(false);
  }, []);

  const switchToPen = useCallback(() => {
    useUi.getState().toggleStagePen();
  }, []);

  // Keyboard shortcuts: Escape/Enter exit, Delete/Backspace delete (Shift = heal), V/B switch select/bend
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'Escape' || e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        exitEdit();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        e.stopPropagation();
        setEdit(cur => {
          const res = editDeleteSelection(cur, e.shiftKey);
          if (res.committed) syncNetwork(res.state.network, true);
          return res.state;
        });
      } else if (e.key.toLowerCase() === 'b' && !e.ctrlKey && !e.metaKey) {
        setEdit(cur => editSetTool(cur, cur.tool === 'bend' ? 'select' : 'bend'));
      } else if (e.key.toLowerCase() === 'v' && !e.ctrlKey && !e.metaKey) {
        setEdit(cur => editSetTool(cur, 'select'));
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [exitEdit, syncNetwork]);

  const toWorld = (clientX: number, clientY: number): { pt: Vec2; scaleX: number; scaleY: number } | null => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return null;
    return {
      pt: {
        x: (clientX - rect.left) / rect.width - 0.5,
        y: (clientY - rect.top) / rect.height - 0.5,
      },
      scaleX: rect.width,
      scaleY: rect.height,
    };
  };

  const modsFromEvent = (e: ReactPointerEvent<SVGSVGElement>): EditModifiers => ({
    shift: e.shiftKey,
    alt: e.altKey,
  });

  const onPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    e.stopPropagation();
    const mapped = toWorld(e.clientX, e.clientY);
    if (!mapped) return;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
    setEdit(cur => {
      const res = editPointerDown(cur, mapped.pt, mapped.scaleX, mapped.scaleY, modsFromEvent(e));
      if (res.committed) syncNetwork(res.state.network, true);
      return res.state;
    });
  };

  const onPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    e.stopPropagation();
    const mapped = toWorld(e.clientX, e.clientY);
    if (!mapped) return;
    setEdit(cur => {
      const next = editPointerMove(cur, mapped.pt, mapped.scaleX, mapped.scaleY, modsFromEvent(e));
      // Live preview update without pushing an undo snapshot
      if (next.network !== cur.network) syncNetwork(next.network, false);
      return next;
    });
  };

  const onPointerUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    e.stopPropagation();
    try { e.currentTarget.releasePointerCapture(e.pointerId); } catch {}
    setEdit(cur => {
      const res = editPointerUp(cur);
      // Push exactly one undo snapshot only if geometry actually changed
      if (res.committed) syncNetwork(res.state.network, true);
      return res.state;
    });
  };

  const onDoubleClick = (e: ReactMouseEvent<SVGSVGElement>) => {
    e.stopPropagation();
    const mapped = toWorld(e.clientX, e.clientY);
    if (!mapped) return;
    const hit = hitTestEditNetwork(
      edit.network,
      mapped.pt,
      mapped.scaleX,
      mapped.scaleY,
      getVisibleHandles(edit),
      7,
    );
    if (!hit) exitEdit();
  };

  const sx = (x: number) => (x + 0.5) * size.w;
  const sy = (y: number) => (y + 0.5) * size.h;
  const svgData = networkToSvgData(edit.network, size.w, size.h);
  const visibleHandles = getVisibleHandles(edit);

  const fillColor = useProject(s => {
    const curId = layerIdRef.current;
    if (!curId) return '#0055ff';
    const shot = s.state.shots[getActiveShotIndex(s.state)];
    const layer = (shot?.layers ?? []).find(l => l.id === curId);
    return layer?.vector?.accentColor || '#0055ff';
  });

  // Marquee rect in SVG pixel coordinates
  const marqueeRect = edit.marquee
    ? {
        x: Math.min(sx(edit.marquee.start.x), sx(edit.marquee.current.x)),
        y: Math.min(sy(edit.marquee.start.y), sy(edit.marquee.current.y)),
        w: Math.abs(sx(edit.marquee.current.x) - sx(edit.marquee.start.x)),
        h: Math.abs(sy(edit.marquee.current.y) - sy(edit.marquee.start.y)),
      }
    : null;

  return (
    <>
      <svg
        ref={svgRef}
        className={`pen-overlay ${edit.tool === 'bend' ? 'is-bend' : 'is-edit'}`}
        viewBox={`0 0 ${size.w} ${size.h}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={onDoubleClick}
      >
        {/* Closed loop region fills */}
        <g transform={`translate(${(size.w * 0.5).toFixed(1)}, ${(size.h * 0.5).toFixed(1)})`}>
          {svgData.fillD.map((d, idx) => (
            <path key={idx} d={d} fill={fillColor} fillOpacity={0.35} fillRule="evenodd" />
          ))}
        </g>

        {/* Individual segments so selected/hovered segments highlight cleanly */}
        {edit.network.segments.map(seg => {
          const pts = segmentControlPoints(edit.network, seg);
          if (!pts) return null;
          const isSel = edit.selectedSegmentIds.has(seg.id);
          const isHov = edit.hoveredSegmentId === seg.id;
          const d = `M ${sx(pts[0].x).toFixed(1)},${sy(pts[0].y).toFixed(1)} C ${sx(pts[1].x).toFixed(1)},${sy(pts[1].y).toFixed(1)} ${sx(pts[2].x).toFixed(1)},${sy(pts[2].y).toFixed(1)} ${sx(pts[3].x).toFixed(1)},${sy(pts[3].y).toFixed(1)}`;
          return (
            <path
              key={seg.id}
              d={d}
              fill="none"
              stroke="var(--accent)"
              strokeWidth={isSel ? 3 : isHov ? 2.5 : 1.75}
              strokeOpacity={isSel ? 1 : isHov ? 0.9 : 0.72}
              strokeLinecap="round"
            />
          );
        })}

        {/* Visible Bézier handles (selected vertices & their connected segments only) */}
        {visibleHandles.map(h => {
          const isActive = edit.activeHandle?.segmentId === h.segmentId && edit.activeHandle?.end === h.end;
          return (
            <g key={`${h.segmentId}:${h.end}`}>
              <line
                x1={sx(h.anchor.x)}
                y1={sy(h.anchor.y)}
                x2={sx(h.point.x)}
                y2={sy(h.point.y)}
                stroke="var(--accent)"
                strokeOpacity={0.75}
                strokeWidth={1.2}
              />
              <circle
                cx={sx(h.point.x)}
                cy={sy(h.point.y)}
                r={isActive ? 4.8 : 4}
                fill={isActive ? 'var(--accent)' : 'var(--panel)'}
                stroke="var(--accent)"
                strokeWidth={1.6}
              />
            </g>
          );
        })}

        {/* Vertices */}
        {edit.network.vertices.map(v => {
          const isSel = edit.selectedVertexIds.has(v.id);
          const isHov = edit.hoveredVertexId === v.id;
          return (
            <circle
              key={v.id}
              cx={sx(v.x)}
              cy={sy(v.y)}
              r={isSel || isHov ? 5.2 : 4.2}
              fill={isSel ? 'var(--accent)' : 'var(--panel)'}
              stroke={isSel ? '#ffffff' : 'var(--accent)'}
              strokeWidth={1.8}
            />
          );
        })}

        {/* Marquee selection rectangle */}
        {marqueeRect && (
          <rect
            x={marqueeRect.x}
            y={marqueeRect.y}
            width={marqueeRect.w}
            height={marqueeRect.h}
            fill="color-mix(in srgb, var(--accent) 14%, transparent)"
            stroke="var(--accent)"
            strokeWidth={1.2}
            strokeDasharray="4 3"
          />
        )}
      </svg>

      <div className="pen-hud" onPointerDown={e => e.stopPropagation()}>
        {showTip && (
          <span>Drag: move · Alt+Drag: bend · Del: remove · Shift+Del: heal · Esc: done</span>
        )}
        <button
          type="button"
          className={`ib sm${edit.tool === 'select' ? ' on' : ''}`}
          title="Select & move nodes (V)"
          onClick={() => setEdit(cur => editSetTool(cur, 'select'))}
        >
          Select
        </button>
        <button
          type="button"
          className={`ib sm${edit.tool === 'bend' ? ' on' : ''}`}
          title="Bend segments or toggle smooth/sharp vertices (B)"
          onClick={() => setEdit(cur => editSetTool(cur, 'bend'))}
        >
          Bend
        </button>
        <button
          type="button"
          className="ib sm"
          title="Switch to Pen tool to add segments"
          onClick={switchToPen}
        >
          Pen
        </button>
        <button type="button" className="ib sm" onClick={exitEdit}>
          Done
        </button>
      </div>
    </>
  );
}
