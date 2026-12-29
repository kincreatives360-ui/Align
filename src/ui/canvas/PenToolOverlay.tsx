import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { useProject } from '../../state/store';
import { useUi } from '../../state/uiStore';
import { getActiveShotIndex } from '../../state/shots';
import { createVectorLayer } from '../../state/layerDefaults';
import { toast } from '../../state/toastStore';
import {
  getVertex,
  isNonZeroTangent,
  networkToSvgData,
  segmentControlPoints,
  type Vec2,
  type VectorNetwork,
} from '../../engine/vectorNetwork';
import {
  createPenToolState,
  penFinishChain,
  penPointerDown,
  penPointerMove,
  penPointerUp,
  penSetModifiers,
  type PenModifiers,
  type PenToolState,
} from '../../engine/penToolMachine';

/**
 * Decoupled SVG rendering + pointer bridge for the Vector Network Pen Tool.
 *
 * Converts screen pointer events into normalized document/world coords (-0.5..0.5)
 * using the overlay's live bounding rect so zoom & pan never skew hit testing.
 */
export function PenToolOverlay() {
  const svgRef = useRef<SVGSVGElement>(null);
  const layerIdRef = useRef<string | null>(null);
  const [size, setSize] = useState<{ w: number; h: number }>({ w: 640, h: 360 });
  const [showTip, setShowTip] = useState(true);

  useEffect(() => {
    const id = setTimeout(() => setShowTip(false), 4500);
    return () => clearTimeout(id);
  }, []);

  // Seed state from the selected vector path layer (if any) or start fresh
  const [pen, setPen] = useState<PenToolState>(() => {
    const selId = useUi.getState().selectedLayerId;
    const st = useProject.getState().state;
    const shot = st.shots[getActiveShotIndex(st)];
    const existing = selId
      ? (shot?.layers ?? []).find(l => l.id === selId && l.kind === 'vector' && l.vector?.preset === 'path')
      : undefined;
    if (existing?.vector?.network) {
      layerIdRef.current = existing.id;
      return createPenToolState(existing.vector.network);
    }
    return createPenToolState();
  });

  // Track rendered screen pixel size so SVG handles stay fixed in screen pixels regardless of zoom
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

  /** Persist the current VectorNetwork onto the active shot's vector layer. */
  const syncNetworkToProject = useCallback((net: VectorNetwork, commit = true) => {
    if (net.vertices.length === 0) return;
    const curId = layerIdRef.current;

    if (curId) {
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
                      ? { ...l, vector: { ...l.vector, preset: 'path', network: structuredClone(net), closed: net.regions.length > 0 } }
                      : l,
                  ),
                }
              : sh,
          ),
        };
      });
    } else {
      const layer = createVectorLayer('path', 'Vector Network');
      layer.scale = 1;
      layer.vector = {
        ...layer.vector!,
        preset: 'path',
        network: structuredClone(net),
        strokeWidth: 4,
        closed: net.regions.length > 0,
        spin: 0,
        pulse: 0,
      };
      layerIdRef.current = layer.id;
      useProject.getState().mutate(s => {
        const idx = getActiveShotIndex(s);
        return {
          ...s,
          shots: s.shots.map((sh, i) => (i === idx ? { ...sh, layers: [...(sh.layers ?? []), layer] } : sh)),
        };
      });
      useUi.getState().setSelectedLayerId(layer.id);
      useUi.getState().setRightTab('visual');
    }

    if (commit) useProject.getState().commit();
  }, []);

  const exitPen = useCallback(() => {
    setPen(cur => {
      if (cur.network.vertices.length > 0) syncNetworkToProject(cur.network, true);
      return cur;
    });
    useUi.getState().toggleStagePen();
  }, [syncNetworkToProject]);

  // Keyboard modifiers (Shift = 45°, Alt = break mirror, Space = move anchor) + Esc/Enter chain exit
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Shift') setPen(s => penSetModifiers(s, { shift: true }));
      else if (e.key === 'Alt') setPen(s => penSetModifiers(s, { alt: true }));
      else if (e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        setPen(s => penSetModifiers(s, { space: true }));
      } else if (e.key === 'Escape' || e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        setPen(cur => {
          if (cur.activeVertexId) {
            syncNetworkToProject(cur.network, true);
            toast('Chain ended · click any vertex to branch or Esc again to finish');
            return penFinishChain(cur);
          }
          if (cur.network.vertices.length > 0) syncNetworkToProject(cur.network, true);
          setTimeout(() => useUi.getState().toggleStagePen(), 0);
          return cur;
        });
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift') setPen(s => penSetModifiers(s, { shift: false }));
      else if (e.key === 'Alt') setPen(s => penSetModifiers(s, { alt: false }));
      else if (e.key === ' ') setPen(s => penSetModifiers(s, { space: false }));
    };
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
    };
  }, [syncNetworkToProject]);

  const toWorld = (e: ReactPointerEvent<SVGSVGElement>): { pt: Vec2; scaleX: number; scaleY: number } | null => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return null;
    return {
      pt: {
        x: (e.clientX - rect.left) / rect.width - 0.5,
        y: (e.clientY - rect.top) / rect.height - 0.5,
      },
      scaleX: rect.width,
      scaleY: rect.height,
    };
  };

  const modsFromEvent = (e: ReactPointerEvent<SVGSVGElement>, cur: PenModifiers): PenModifiers => ({
    shift: e.shiftKey,
    alt: e.altKey,
    space: cur.space,
  });

  const onPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    e.stopPropagation();
    const mapped = toWorld(e);
    if (!mapped) return;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
    setPen(cur => {
      const next = penPointerDown(cur, mapped.pt, mapped.scaleX, mapped.scaleY, modsFromEvent(e, cur.modifiers));
      if (next.network !== cur.network) syncNetworkToProject(next.network, false);
      return next;
    });
  };

  const onPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    e.stopPropagation();
    const mapped = toWorld(e);
    if (!mapped) return;
    setPen(cur => {
      const next = penPointerMove(cur, mapped.pt, mapped.scaleX, mapped.scaleY, modsFromEvent(e, cur.modifiers));
      if (next.network !== cur.network) syncNetworkToProject(next.network, false);
      return next;
    });
  };

  const onPointerUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    e.stopPropagation();
    try { e.currentTarget.releasePointerCapture(e.pointerId); } catch {}
    setPen(cur => {
      const next = penPointerUp(cur);
      if (next.network.vertices.length > 0) syncNetworkToProject(next.network, true);
      return next;
    });
  };

  // Convert normalized world (-0.5..0.5) to SVG pixel space (0..size.w, 0..size.h)
  const sx = (x: number) => (x + 0.5) * size.w;
  const sy = (y: number) => (y + 0.5) * size.h;
  const svgData = networkToSvgData(pen.network, size.w, size.h);

  // Resolve current layer fill color so closed regions show their interior color immediately
  const fillColor = useProject(s => {
    const curId = layerIdRef.current;
    if (!curId) return '#0055ff';
    const shot = s.state.shots[getActiveShotIndex(s.state)];
    const layer = (shot?.layers ?? []).find(l => l.id === curId);
    return layer?.vector?.accentColor || '#0055ff';
  });

  // Live rubber-band preview curve from activeVertexId to cursorWorld (snaps to hovered vertex)
  const activeV = pen.activeVertexId ? getVertex(pen.network, pen.activeVertexId) : undefined;
  const hoveredV = pen.hoveredVertexId ? getVertex(pen.network, pen.hoveredVertexId) : undefined;
  let rubberD = '';
  if (activeV && pen.cursorWorld && pen.mode !== 'DRAGGING_HANDLE') {
    const target = hoveredV && hoveredV.id !== activeV.id ? hoveredV : pen.cursorWorld;
    const p0x = sx(activeV.x);
    const p0y = sy(activeV.y);
    const p1x = sx(activeV.x + pen.pendingOutTangent.dx);
    const p1y = sy(activeV.y + pen.pendingOutTangent.dy);
    const p3x = sx(target.x);
    const p3y = sy(target.y);
    rubberD = `M ${p0x.toFixed(1)},${p0y.toFixed(1)} C ${p1x.toFixed(1)},${p1y.toFixed(1)} ${p3x.toFixed(1)},${p3y.toFixed(1)} ${p3x.toFixed(1)},${p3y.toFixed(1)}`;
  }

  return (
    <>
      <svg
        ref={svgRef}
        className="pen-overlay"
        viewBox={`0 0 ${size.w} ${size.h}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <g transform={`translate(${(size.w * 0.5).toFixed(1)}, ${(size.h * 0.5).toFixed(1)})`}>
          {/* Closed loop region fills */}
          {svgData.fillD.map((d, idx) => (
            <path key={idx} d={d} fill={fillColor} fillOpacity={0.35} fillRule="evenodd" />
          ))}
          {/* Existing network cubic Bézier segments */}
          {svgData.strokeD && (
            <path d={svgData.strokeD} fill="none" stroke="var(--accent)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
          )}
        </g>

        {/* Live rubber-band preview curve */}
        {rubberD && (
          <path d={rubberD} fill="none" stroke="var(--accent)" strokeWidth={1.5} strokeDasharray="5 4" opacity={0.85} />
        )}

        {/* Active outgoing pending handle arm */}
        {activeV && isNonZeroTangent(pen.pendingOutTangent) && (
          <g>
            <line
              x1={sx(activeV.x)}
              y1={sy(activeV.y)}
              x2={sx(activeV.x + pen.pendingOutTangent.dx)}
              y2={sy(activeV.y + pen.pendingOutTangent.dy)}
              stroke="var(--accent)"
              strokeWidth={1.2}
            />
            <circle
              cx={sx(activeV.x + pen.pendingOutTangent.dx)}
              cy={sy(activeV.y + pen.pendingOutTangent.dy)}
              r={4}
              fill="var(--accent)"
            />
          </g>
        )}

        {/* Segment tangent handle arms & knobs */}
        {pen.network.segments.map(seg => {
          const pts = segmentControlPoints(pen.network, seg);
          if (!pts) return null;
          return (
            <g key={seg.id}>
              {isNonZeroTangent(seg.tangentStart) && (
                <>
                  <line x1={sx(pts[0].x)} y1={sy(pts[0].y)} x2={sx(pts[1].x)} y2={sy(pts[1].y)} stroke="var(--dim)" strokeWidth={1} />
                  <circle cx={sx(pts[1].x)} cy={sy(pts[1].y)} r={4} fill="var(--panel)" stroke="var(--accent)" strokeWidth={1.5} />
                </>
              )}
              {isNonZeroTangent(seg.tangentEnd) && (
                <>
                  <line x1={sx(pts[3].x)} y1={sy(pts[3].y)} x2={sx(pts[2].x)} y2={sy(pts[2].y)} stroke="var(--dim)" strokeWidth={1} />
                  <circle cx={sx(pts[2].x)} cy={sy(pts[2].y)} r={4} fill="var(--panel)" stroke="var(--accent)" strokeWidth={1.5} />
                </>
              )}
            </g>
          );
        })}

        {/* Segment split hover preview point (de Casteljau) */}
        {pen.mode === 'HOVERING_SEGMENT' && pen.hoveredSegment && (
          <circle
            cx={sx(pen.hoveredSegment.point.x)}
            cy={sy(pen.hoveredSegment.point.y)}
            r={5}
            fill="var(--accent)"
            stroke="var(--panel)"
            strokeWidth={1.5}
          />
        )}

        {/* Vertices */}
        {pen.network.vertices.map(v => {
          const isActive = v.id === pen.activeVertexId;
          const isHover = v.id === pen.hoveredVertexId;
          return (
            <circle
              key={v.id}
              cx={sx(v.x)}
              cy={sy(v.y)}
              r={isActive || isHover ? 5.5 : 4.2}
              fill={isActive ? 'var(--accent)' : 'var(--panel)'}
              stroke="var(--accent)"
              strokeWidth={1.8}
            />
          );
        })}
      </svg>

      <div className="pen-hud" onPointerDown={e => e.stopPropagation()}>
        {showTip && <span>Click: corner · Drag: curve · Shift: 45° · Alt: break · Space: move · Esc: end chain</span>}
        {pen.network.vertices.length > 0 && (
          <button
            type="button"
            className="ib sm"
            title="Edit nodes, handles, and bend curves"
            onClick={() => {
              syncNetworkToProject(pen.network, true);
              useUi.getState().setStageVectorEdit(true);
            }}
          >
            Edit nodes
          </button>
        )}
        <button type="button" className="ib sm" onClick={exitPen}>
          Done
        </button>
      </div>
    </>
  );
}
