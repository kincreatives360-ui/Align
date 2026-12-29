import {
  constrainAngle45,
  createEmptyNetwork,
  getVertex,
  hitTestNetwork,
  nextNetId,
  rebuildRegions,
  splitSegmentAt,
  updateSegmentHandle,
  ZERO_TANGENT,
  type HandleMirroring,
  type Tangent,
  type Vec2,
  type VectorNetwork,
  type VectorSegment,
  type VectorVertex,
} from './vectorNetwork';

/**
 * Decoupled state machine for the Vector Network Pen Tool.
 *
 * Pure TypeScript — no React, no DOM. Receives normalized world coordinates
 * (-0.5..0.5) plus viewport screen scale (px per world unit) so hit testing
 * stays zoom-independent.
 */
export type PenMode =
  | 'IDLE'
  | 'DRAWING'
  | 'DRAGGING_HANDLE'
  | 'HOVERING_VERTEX'
  | 'HOVERING_SEGMENT';

export interface PenModifiers {
  shift: boolean;
  alt: boolean;
  space: boolean;
}

export interface PenDragState {
  kind: 'new-vertex' | 'existing-handle' | 'move-vertex';
  vertexId: string;
  /** The segment whose incoming/outgoing handle is being dragged. */
  segmentId: string | null;
  end: 'start' | 'end';
  /** World position of the cursor on the previous pointerMove (for Spacebar anchor drag). */
  lastWorld: Vec2;
  /** True once the pointer has moved beyond the click deadzone. */
  dragged: boolean;
  /** True when this click closed a loop on an existing vertex. */
  closedLoop?: boolean;
}

export interface PenToolState {
  mode: PenMode;
  network: VectorNetwork;
  /** Active chain tail vertex id (null when not actively chaining). */
  activeVertexId: string | null;
  /** Outgoing tangent pulled from `activeVertexId` for the next segment / rubber-band. */
  pendingOutTangent: Tangent;
  cursorWorld: Vec2 | null;
  hoveredVertexId: string | null;
  hoveredSegment: { segmentId: string; t: number; point: Vec2 } | null;
  drag: PenDragState | null;
  modifiers: PenModifiers;
}

export function createPenToolState(initial?: VectorNetwork): PenToolState {
  return {
    mode: 'IDLE',
    network: initial ? structuredClone(initial) : createEmptyNetwork(),
    activeVertexId: null,
    pendingOutTangent: { ...ZERO_TANGENT },
    cursorWorld: null,
    hoveredVertexId: null,
    hoveredSegment: null,
    drag: null,
    modifiers: { shift: false, alt: false, space: false },
  };
}

/** Update keyboard modifier flags (Shift = 45° snap, Alt = break mirror, Space = move anchor). */
export function penSetModifiers(state: PenToolState, patch: Partial<PenModifiers>): PenToolState {
  const modifiers = { ...state.modifiers, ...patch };
  return { ...state, modifiers };
}

/** Exit the current drawing chain (Escape / Enter) without deleting the drawn network. */
export function penFinishChain(state: PenToolState): PenToolState {
  return {
    ...state,
    mode: 'IDLE',
    activeVertexId: null,
    pendingOutTangent: { ...ZERO_TANGENT },
    drag: null,
  };
}

/** Set handle mirroring mode on a specific vertex (for post-draw editing). */
export function penSetVertexMirroring(
  state: PenToolState,
  vertexId: string,
  handleMirroring: HandleMirroring,
): PenToolState {
  return {
    ...state,
    network: {
      ...state.network,
      vertices: state.network.vertices.map(v =>
        v.id === vertexId ? { ...v, handleMirroring } : v,
      ),
    },
  };
}

/** Handle pointerDown in normalized world coordinates. */
export function penPointerDown(
  state: PenToolState,
  worldPt: Vec2,
  scaleX: number,
  scaleY: number,
  modifiers: PenModifiers,
): PenToolState {
  const mods = { ...state.modifiers, ...modifiers };
  const hit = hitTestNetwork(state.network, worldPt, scaleX, scaleY, 7, state.activeVertexId);

  // 1. Grabbed an existing tangent handle → edit handle directly
  if (hit?.kind === 'handle') {
    return {
      ...state,
      mode: 'DRAGGING_HANDLE',
      modifiers: mods,
      cursorWorld: worldPt,
      hoveredVertexId: null,
      hoveredSegment: null,
      drag: {
        kind: 'existing-handle',
        vertexId: hit.vertexId,
        segmentId: hit.segmentId,
        end: hit.end,
        lastWorld: worldPt,
        dragged: true,
      },
    };
  }

  // 2. Clicked an existing vertex → close loop / branch from it
  if (hit?.kind === 'vertex') {
    if (state.activeVertexId && state.activeVertexId !== hit.vertexId) {
      // Avoid duplicate identical segment between the same pair if already directly connected
      const newSeg: VectorSegment = {
        id: nextNetId('s'),
        startVertexId: state.activeVertexId,
        endVertexId: hit.vertexId,
        tangentStart: { ...state.pendingOutTangent },
        tangentEnd: { ...ZERO_TANGENT },
      };
      const nextNet: VectorNetwork = {
        vertices: state.network.vertices,
        segments: [...state.network.segments, newSeg],
        regions: [],
      };
      nextNet.regions = rebuildRegions(nextNet);
      const prevLoops = state.network.regions.reduce((sum, r) => sum + r.loops.length, 0);
      const nextLoops = nextNet.regions.reduce((sum, r) => sum + r.loops.length, 0);
      return {
        ...state,
        mode: 'DRAGGING_HANDLE',
        network: nextNet,
        activeVertexId: hit.vertexId,
        pendingOutTangent: { ...ZERO_TANGENT },
        cursorWorld: worldPt,
        hoveredVertexId: hit.vertexId,
        hoveredSegment: null,
        modifiers: mods,
        drag: {
          kind: 'new-vertex',
          vertexId: hit.vertexId,
          segmentId: newSeg.id,
          end: 'end',
          lastWorld: worldPt,
          dragged: false,
          closedLoop: nextLoops > prevLoops,
        },
      };
    }

    // In IDLE (or clicking the same active vertex): start/continue branching from this vertex
    return {
      ...state,
      mode: 'DRAWING',
      activeVertexId: hit.vertexId,
      pendingOutTangent: { ...ZERO_TANGENT },
      cursorWorld: worldPt,
      hoveredVertexId: hit.vertexId,
      hoveredSegment: null,
      modifiers: mods,
      drag: null,
    };
  }

  // 3. Clicked on an existing segment while hovering it → de Casteljau split!
  if (hit?.kind === 'segment' && !state.activeVertexId) {
    const { network: splitNet, vertexId } = splitSegmentAt(state.network, hit.segmentId, hit.t);
    return {
      ...state,
      mode: 'HOVERING_VERTEX',
      network: splitNet,
      activeVertexId: null,
      cursorWorld: hit.point,
      hoveredVertexId: vertexId,
      hoveredSegment: null,
      modifiers: mods,
      drag: null,
    };
  }

  // 4. Clicked empty space → place a new vertex (sharp corner by default; dragging pulls cubic handles)
  const newVertex: VectorVertex = {
    id: nextNetId('v'),
    x: worldPt.x,
    y: worldPt.y,
    handleMirroring: 'ANGLE_AND_LENGTH',
  };

  let newSeg: VectorSegment | null = null;
  const nextSegments = [...state.network.segments];
  if (state.activeVertexId) {
    newSeg = {
      id: nextNetId('s'),
      startVertexId: state.activeVertexId,
      endVertexId: newVertex.id,
      tangentStart: { ...state.pendingOutTangent },
      tangentEnd: { ...ZERO_TANGENT },
    };
    nextSegments.push(newSeg);
  }

  const nextNet: VectorNetwork = {
    vertices: [...state.network.vertices, newVertex],
    segments: nextSegments,
    regions: [],
  };
  nextNet.regions = rebuildRegions(nextNet);

  return {
    ...state,
    mode: 'DRAGGING_HANDLE',
    network: nextNet,
    activeVertexId: newVertex.id,
    pendingOutTangent: { ...ZERO_TANGENT },
    cursorWorld: worldPt,
    hoveredVertexId: null,
    hoveredSegment: null,
    modifiers: mods,
    drag: {
      kind: 'new-vertex',
      vertexId: newVertex.id,
      segmentId: newSeg?.id ?? null,
      end: 'end',
      lastWorld: worldPt,
      dragged: false,
    },
  };
}

/** Handle pointerMove in normalized world coordinates. */
export function penPointerMove(
  state: PenToolState,
  worldPt: Vec2,
  scaleX: number,
  scaleY: number,
  modifiers: PenModifiers,
): PenToolState {
  const mods = { ...state.modifiers, ...modifiers };

  // Active handle / anchor drag
  if (state.mode === 'DRAGGING_HANDLE' && state.drag) {
    const drag = state.drag;
    const vertex = getVertex(state.network, drag.vertexId);
    if (!vertex) return { ...state, cursorWorld: worldPt, modifiers: mods };

    // Spacebar held: move the anchor vertex itself while keeping its handles intact!
    if (mods.space) {
      const ddx = worldPt.x - drag.lastWorld.x;
      const ddy = worldPt.y - drag.lastWorld.y;
      const nextNet: VectorNetwork = {
        ...state.network,
        vertices: state.network.vertices.map(v =>
          v.id === drag.vertexId ? { ...v, x: v.x + ddx, y: v.y + ddy } : v,
        ),
      };
      return {
        ...state,
        network: nextNet,
        cursorWorld: worldPt,
        modifiers: mods,
        drag: { ...drag, lastWorld: worldPt, dragged: true },
      };
    }

    let dx = worldPt.x - vertex.x;
    let dy = worldPt.y - vertex.y;
    const distPx = Math.hypot(dx * scaleX, dy * scaleY);

    // Deadzone (3 screen px) so a quick click stays a crisp sharp corner
    if (!drag.dragged && distPx < 3) {
      return { ...state, cursorWorld: worldPt, modifiers: mods, drag: { ...drag, lastWorld: worldPt } };
    }

    if (mods.shift) {
      const snapped = constrainAngle45(dx, dy);
      dx = snapped.dx;
      dy = snapped.dy;
    }

    if (drag.kind === 'new-vertex') {
      // Pulling outgoing tangent on newly placed vertex; incoming tangent on the just-created segment mirrors it unless Alt is held
      const outTangent: Tangent = { dx, dy };
      const inTangent: Tangent = { dx: -dx, dy: -dy };
      let nextNet = state.network;

      if (mods.alt) {
        // Break mirroring: keep incoming tangent as-is and only move outgoing pendingOutTangent
        nextNet = {
          ...nextNet,
          vertices: nextNet.vertices.map(v =>
            v.id === drag.vertexId ? { ...v, handleMirroring: 'NO_MIRRORING' } : v,
          ),
        };
      } else if (drag.segmentId) {
        nextNet = {
          ...nextNet,
          segments: nextNet.segments.map(s =>
            s.id === drag.segmentId ? { ...s, tangentEnd: inTangent } : s,
          ),
        };
      }

      return {
        ...state,
        network: nextNet,
        pendingOutTangent: outTangent,
        cursorWorld: worldPt,
        modifiers: mods,
        drag: { ...drag, lastWorld: worldPt, dragged: true },
      };
    }

    if (drag.kind === 'existing-handle' && drag.segmentId) {
      const nextNet = updateSegmentHandle(
        state.network,
        drag.segmentId,
        drag.end,
        { dx, dy },
        mods.alt,
      );
      return {
        ...state,
        network: nextNet,
        cursorWorld: worldPt,
        modifiers: mods,
        drag: { ...drag, lastWorld: worldPt, dragged: true },
      };
    }
  }

  // Hover hit testing (zoom-independent)
  const hit = hitTestNetwork(state.network, worldPt, scaleX, scaleY, 7, state.activeVertexId);
  if (hit?.kind === 'vertex') {
    return {
      ...state,
      mode: 'HOVERING_VERTEX',
      cursorWorld: worldPt,
      hoveredVertexId: hit.vertexId,
      hoveredSegment: null,
      modifiers: mods,
    };
  }
  if (hit?.kind === 'segment' && !state.activeVertexId) {
    return {
      ...state,
      mode: 'HOVERING_SEGMENT',
      cursorWorld: worldPt,
      hoveredVertexId: null,
      hoveredSegment: { segmentId: hit.segmentId, t: hit.t, point: hit.point },
      modifiers: mods,
    };
  }

  return {
    ...state,
    mode: state.activeVertexId ? 'DRAWING' : 'IDLE',
    cursorWorld: worldPt,
    hoveredVertexId: null,
    hoveredSegment: null,
    modifiers: mods,
  };
}

/** Handle pointerUp. */
export function penPointerUp(state: PenToolState): PenToolState {
  if (state.mode !== 'DRAGGING_HANDLE') return state;
  const wasEditingExisting = state.drag?.kind === 'existing-handle';
  const closedLoop = Boolean(state.drag?.closedLoop);
  return {
    ...state,
    mode: wasEditingExisting || closedLoop || !state.activeVertexId ? 'IDLE' : 'DRAWING',
    activeVertexId: closedLoop ? null : state.activeVertexId,
    pendingOutTangent: closedLoop ? { ...ZERO_TANGENT } : state.pendingOutTangent,
    drag: null,
  };
}
