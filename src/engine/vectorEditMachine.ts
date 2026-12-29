import {
  bendSegmentToPassThrough,
  constrainAngle45,
  constrainMoveAxis45,
  createEmptyNetwork,
  deleteSegments,
  deleteVertices,
  getVertex,
  healVertex,
  hitTestEditNetwork,
  isNonZeroTangent,
  segmentControlPoints,
  toggleVertexSmoothness,
  updateSegmentHandle,
  type HandleMirroring,
  type HandleRef,
  type Vec2,
  type VectorNetwork,
} from './vectorNetwork';

/**
 * Decoupled state machine for Vector Edit (Node) Mode.
 *
 * Pure TypeScript — zero React/DOM dependencies. Selection is stored separately
 * from the VectorNetwork geometry graph, and drag interactions track `dirty`
 * so the caller pushes at most one undo snapshot on `pointerUp` (never on
 * `pointerMove`).
 */
export type VectorEditMode =
  | 'EDIT_IDLE'
  | 'BOX_SELECTING'
  | 'MOVING_VERTICES'
  | 'DRAGGING_HANDLE'
  | 'BENDING_SEGMENT';

export type VectorEditTool = 'select' | 'bend';

export interface EditModifiers {
  shift: boolean;
  alt: boolean;
}

export interface ActiveHandleRef {
  segmentId: string;
  end: 'start' | 'end';
}

export interface EditDragMoveVertices {
  kind: 'move-vertices';
  startWorld: Vec2;
  /** Snapshot of moving vertex starting positions so Shift axis lock is exact. */
  initialPositions: Map<string, Vec2>;
  dirty: boolean;
}

export interface EditDragHandle {
  kind: 'handle';
  segmentId: string;
  end: 'start' | 'end';
  vertexId: string;
  dirty: boolean;
}

export interface EditDragBend {
  kind: 'bend';
  segmentId: string;
  t: number;
  /** Snapshot of the network at drag start so bending never drifts. */
  baseNetwork: VectorNetwork;
  dirty: boolean;
}

export interface EditDragBox {
  kind: 'box';
  startWorld: Vec2;
  currentWorld: Vec2;
  additive: boolean;
  baseVertexIds: Set<string>;
  baseSegmentIds: Set<string>;
}

export type EditDragState =
  | EditDragMoveVertices
  | EditDragHandle
  | EditDragBend
  | EditDragBox;

export interface VectorEditState {
  mode: VectorEditMode;
  tool: VectorEditTool;
  network: VectorNetwork;
  selectedVertexIds: Set<string>;
  selectedSegmentIds: Set<string>;
  activeHandle: ActiveHandleRef | null;
  hoveredVertexId: string | null;
  hoveredSegmentId: string | null;
  marquee: { start: Vec2; current: Vec2 } | null;
  drag: EditDragState | null;
}

export interface EditActionResult {
  state: VectorEditState;
  /** True when geometry mutated and should be committed to undo history. */
  committed: boolean;
}

export function createVectorEditState(initial?: VectorNetwork): VectorEditState {
  return {
    mode: 'EDIT_IDLE',
    tool: 'select',
    network: initial ? structuredClone(initial) : createEmptyNetwork(),
    selectedVertexIds: new Set(),
    selectedSegmentIds: new Set(),
    activeHandle: null,
    hoveredVertexId: null,
    hoveredSegmentId: null,
    marquee: null,
    drag: null,
  };
}

export function editSetTool(state: VectorEditState, tool: VectorEditTool): VectorEditState {
  return { ...state, tool };
}

/**
 * Return ONLY the Bézier handles that should be visible & interactive:
 * handles belonging to currently selected vertices and their immediately
 * connected segments (plus any currently active handle).
 */
export function getVisibleHandles(state: VectorEditState): HandleRef[] {
  const handles: HandleRef[] = [];
  const seen = new Set<string>();

  const pushIf = (
    segId: string,
    end: 'start' | 'end',
    vertexId: string,
    anchor: Vec2,
    point: Vec2,
    isNonZero: boolean,
  ) => {
    const key = `${segId}:${end}`;
    if (seen.has(key)) return;
    const isActive = state.activeHandle?.segmentId === segId && state.activeHandle.end === end;
    if (!isNonZero && !isActive) return;
    seen.add(key);
    handles.push({ segmentId: segId, end, vertexId, anchor, point });
  };

  for (const seg of state.network.segments) {
    const startSel = state.selectedVertexIds.has(seg.startVertexId);
    const endSel = state.selectedVertexIds.has(seg.endVertexId);
    const segSel = state.selectedSegmentIds.has(seg.id);
    if (!startSel && !endSel && !segSel && state.activeHandle?.segmentId !== seg.id) continue;

    const pts = segmentControlPoints(state.network, seg);
    if (!pts) continue;

    // Show handles on selected vertices and their immediately connected segments
    if (startSel || segSel || (state.activeHandle?.segmentId === seg.id && state.activeHandle.end === 'start')) {
      pushIf(seg.id, 'start', seg.startVertexId, pts[0], pts[1], isNonZeroTangent(seg.tangentStart));
    }
    if (endSel || segSel || (state.activeHandle?.segmentId === seg.id && state.activeHandle.end === 'end')) {
      pushIf(seg.id, 'end', seg.endVertexId, pts[3], pts[2], isNonZeroTangent(seg.tangentEnd));
    }
  }

  return handles;
}

/** Pointer down in Vector Edit Mode. */
export function editPointerDown(
  state: VectorEditState,
  worldPt: Vec2,
  scaleX: number,
  scaleY: number,
  modifiers: EditModifiers,
): EditActionResult {
  const visibleHandles = getVisibleHandles(state);
  const hit = hitTestEditNetwork(state.network, worldPt, scaleX, scaleY, visibleHandles, 7);
  const isBendAction = state.tool === 'bend' || modifiers.alt;

  // 1. Grabbed a visible tangent handle -> DRAGGING_HANDLE
  if (hit?.kind === 'handle') {
    return {
      committed: false,
      state: {
        ...state,
        mode: 'DRAGGING_HANDLE',
        activeHandle: { segmentId: hit.segmentId, end: hit.end },
        marquee: null,
        drag: {
          kind: 'handle',
          segmentId: hit.segmentId,
          end: hit.end,
          vertexId: hit.vertexId,
          dirty: false,
        },
      },
    };
  }

  // 2. Clicked a vertex
  if (hit?.kind === 'vertex') {
    // Bend-tool click (or Alt+click) on a vertex toggles sharp <-> smooth mirrored handles
    if (isBendAction) {
      const nextNet = toggleVertexSmoothness(state.network, hit.vertexId);
      return {
        committed: nextNet !== state.network,
        state: {
          ...state,
          mode: 'EDIT_IDLE',
          network: nextNet,
          selectedVertexIds: new Set([hit.vertexId]),
          selectedSegmentIds: new Set(),
          activeHandle: null,
          drag: null,
        },
      };
    }

    const nextSelectedVerts = new Set(state.selectedVertexIds);
    const nextSelectedSegs = new Set(state.selectedSegmentIds);

    if (modifiers.shift) {
      if (nextSelectedVerts.has(hit.vertexId)) nextSelectedVerts.delete(hit.vertexId);
      else nextSelectedVerts.add(hit.vertexId);
    } else if (!nextSelectedVerts.has(hit.vertexId)) {
      nextSelectedVerts.clear();
      nextSelectedSegs.clear();
      nextSelectedVerts.add(hit.vertexId);
    }

    // Collect starting positions of all vertices that will move together
    const initialPositions = new Map<string, Vec2>();
    for (const vid of nextSelectedVerts) {
      const v = getVertex(state.network, vid);
      if (v) initialPositions.set(vid, { x: v.x, y: v.y });
    }
    for (const sid of nextSelectedSegs) {
      const seg = state.network.segments.find(s => s.id === sid);
      if (!seg) continue;
      for (const vid of [seg.startVertexId, seg.endVertexId]) {
        const v = getVertex(state.network, vid);
        if (v) initialPositions.set(vid, { x: v.x, y: v.y });
      }
    }

    return {
      committed: false,
      state: {
        ...state,
        mode: initialPositions.size > 0 ? 'MOVING_VERTICES' : 'EDIT_IDLE',
        selectedVertexIds: nextSelectedVerts,
        selectedSegmentIds: nextSelectedSegs,
        activeHandle: null,
        marquee: null,
        drag:
          initialPositions.size > 0
            ? { kind: 'move-vertices', startWorld: worldPt, initialPositions, dirty: false }
            : null,
      },
    };
  }

  // 3. Clicked a segment
  if (hit?.kind === 'segment') {
    // Alt+drag or Bend tool -> BENDING_SEGMENT directly on the stroke
    if (isBendAction) {
      return {
        committed: false,
        state: {
          ...state,
          mode: 'BENDING_SEGMENT',
          selectedVertexIds: new Set(),
          selectedSegmentIds: new Set([hit.segmentId]),
          activeHandle: null,
          marquee: null,
          drag: {
            kind: 'bend',
            segmentId: hit.segmentId,
            t: hit.t,
            baseNetwork: structuredClone(state.network),
            dirty: false,
          },
        },
      };
    }

    const nextSelectedVerts = new Set(state.selectedVertexIds);
    const nextSelectedSegs = new Set(state.selectedSegmentIds);

    if (modifiers.shift) {
      if (nextSelectedSegs.has(hit.segmentId)) nextSelectedSegs.delete(hit.segmentId);
      else nextSelectedSegs.add(hit.segmentId);
    } else if (!nextSelectedSegs.has(hit.segmentId)) {
      nextSelectedVerts.clear();
      nextSelectedSegs.clear();
      nextSelectedSegs.add(hit.segmentId);
    }

    // Translating a segment moves both its endpoints + any other selected vertices/segments
    const initialPositions = new Map<string, Vec2>();
    for (const vid of nextSelectedVerts) {
      const v = getVertex(state.network, vid);
      if (v) initialPositions.set(vid, { x: v.x, y: v.y });
    }
    for (const sid of nextSelectedSegs) {
      const seg = state.network.segments.find(s => s.id === sid);
      if (!seg) continue;
      for (const vid of [seg.startVertexId, seg.endVertexId]) {
        const v = getVertex(state.network, vid);
        if (v) initialPositions.set(vid, { x: v.x, y: v.y });
      }
    }

    return {
      committed: false,
      state: {
        ...state,
        mode: initialPositions.size > 0 ? 'MOVING_VERTICES' : 'EDIT_IDLE',
        selectedVertexIds: nextSelectedVerts,
        selectedSegmentIds: nextSelectedSegs,
        activeHandle: null,
        marquee: null,
        drag:
          initialPositions.size > 0
            ? { kind: 'move-vertices', startWorld: worldPt, initialPositions, dirty: false }
            : null,
      },
    };
  }

  // 4. Clicked empty space -> start marquee box selection
  const baseVertexIds = modifiers.shift ? new Set(state.selectedVertexIds) : new Set<string>();
  const baseSegmentIds = modifiers.shift ? new Set(state.selectedSegmentIds) : new Set<string>();
  return {
    committed: false,
    state: {
      ...state,
      mode: 'BOX_SELECTING',
      selectedVertexIds: baseVertexIds,
      selectedSegmentIds: baseSegmentIds,
      activeHandle: null,
      marquee: { start: worldPt, current: worldPt },
      drag: {
        kind: 'box',
        startWorld: worldPt,
        currentWorld: worldPt,
        additive: modifiers.shift,
        baseVertexIds: new Set(baseVertexIds),
        baseSegmentIds: new Set(baseSegmentIds),
      },
    },
  };
}

/** Pointer move in Vector Edit Mode. Never commits undo history. */
export function editPointerMove(
  state: VectorEditState,
  worldPt: Vec2,
  scaleX: number,
  scaleY: number,
  modifiers: EditModifiers,
): VectorEditState {
  // 1. Marquee box selection
  if (state.mode === 'BOX_SELECTING' && state.drag?.kind === 'box') {
    const minX = Math.min(state.drag.startWorld.x, worldPt.x);
    const maxX = Math.max(state.drag.startWorld.x, worldPt.x);
    const minY = Math.min(state.drag.startWorld.y, worldPt.y);
    const maxY = Math.max(state.drag.startWorld.y, worldPt.y);

    const insideVerts = new Set<string>(state.drag.baseVertexIds);
    for (const v of state.network.vertices) {
      if (v.x >= minX && v.x <= maxX && v.y >= minY && v.y <= maxY) {
        insideVerts.add(v.id);
      }
    }

    const insideSegs = new Set<string>(state.drag.baseSegmentIds);
    for (const s of state.network.segments) {
      if (insideVerts.has(s.startVertexId) && insideVerts.has(s.endVertexId)) {
        insideSegs.add(s.id);
      }
    }

    return {
      ...state,
      selectedVertexIds: insideVerts,
      selectedSegmentIds: insideSegs,
      marquee: { start: state.drag.startWorld, current: worldPt },
      drag: { ...state.drag, currentWorld: worldPt },
    };
  }

  // 2. Moving selected vertices / segments together
  if (state.mode === 'MOVING_VERTICES' && state.drag?.kind === 'move-vertices') {
    let dx = worldPt.x - state.drag.startWorld.x;
    let dy = worldPt.y - state.drag.startWorld.y;
    if (!state.drag.dirty && Math.hypot(dx * scaleX, dy * scaleY) < 2) {
      return state;
    }
    if (modifiers.shift) {
      const snapped = constrainMoveAxis45(dx, dy);
      dx = snapped.x;
      dy = snapped.y;
    }

    const positions = state.drag.initialPositions;
    const nextNet: VectorNetwork = {
      ...state.network,
      vertices: state.network.vertices.map(v => {
        const init = positions.get(v.id);
        return init ? { ...v, x: init.x + dx, y: init.y + dy } : v;
      }),
    };

    return {
      ...state,
      network: nextNet,
      drag: { ...state.drag, dirty: true },
    };
  }

  // 3. Dragging a tangent handle (respects vertex mirroring; Alt breaks to NO_MIRRORING; Shift snaps 45°)
  if (state.mode === 'DRAGGING_HANDLE' && state.drag?.kind === 'handle') {
    const vertex = getVertex(state.network, state.drag.vertexId);
    if (!vertex) return state;
    let dx = worldPt.x - vertex.x;
    let dy = worldPt.y - vertex.y;
    if (modifiers.shift) {
      const snapped = constrainAngle45(dx, dy);
      dx = snapped.dx;
      dy = snapped.dy;
    }
    const nextNet = updateSegmentHandle(
      state.network,
      state.drag.segmentId,
      state.drag.end,
      { dx, dy },
      modifiers.alt,
    );
    return {
      ...state,
      network: nextNet,
      drag: { ...state.drag, dirty: true },
    };
  }

  // 4. Direct curve bending (BENDING_SEGMENT)
  if (state.mode === 'BENDING_SEGMENT' && state.drag?.kind === 'bend') {
    const nextNet = bendSegmentToPassThrough(
      state.drag.baseNetwork,
      state.drag.segmentId,
      state.drag.t,
      worldPt,
    );
    return {
      ...state,
      network: nextNet,
      drag: { ...state.drag, dirty: true },
    };
  }

  // 5. Idle hover feedback
  const visibleHandles = getVisibleHandles(state);
  const hit = hitTestEditNetwork(state.network, worldPt, scaleX, scaleY, visibleHandles, 7);
  return {
    ...state,
    hoveredVertexId: hit?.kind === 'vertex' ? hit.vertexId : null,
    hoveredSegmentId: hit?.kind === 'segment' ? hit.segmentId : null,
  };
}

/** Pointer up in Vector Edit Mode. Reports `committed: true` only when geometry actually changed. */
export function editPointerUp(state: VectorEditState): EditActionResult {
  const committed = Boolean(
    state.drag &&
      state.drag.kind !== 'box' &&
      state.drag.dirty,
  );
  return {
    committed,
    state: {
      ...state,
      mode: 'EDIT_IDLE',
      marquee: null,
      drag: null,
    },
  };
}

/**
 * Delete selected segments or vertices.
 * - Selected segments (when no vertices selected): removes only those segments, keeping connected vertices.
 * - Selected vertices: standard delete removes vertices + incident segments;
 *   `heal = true` (Shift+Delete) heals 2-segment vertices by merging their two segments into one cubic Bézier.
 */
export function editDeleteSelection(state: VectorEditState, heal: boolean): EditActionResult {
  if (state.selectedVertexIds.size > 0) {
    let nextNet = state.network;
    if (heal) {
      for (const vid of state.selectedVertexIds) {
        nextNet = healVertex(nextNet, vid);
      }
    } else {
      nextNet = deleteVertices(nextNet, state.selectedVertexIds);
    }
    return {
      committed: nextNet !== state.network,
      state: {
        ...state,
        mode: 'EDIT_IDLE',
        network: nextNet,
        selectedVertexIds: new Set(),
        selectedSegmentIds: new Set(),
        activeHandle: null,
        drag: null,
      },
    };
  }

  if (state.selectedSegmentIds.size > 0) {
    const nextNet = deleteSegments(state.network, state.selectedSegmentIds);
    return {
      committed: nextNet !== state.network,
      state: {
        ...state,
        mode: 'EDIT_IDLE',
        network: nextNet,
        selectedSegmentIds: new Set(),
        activeHandle: null,
        drag: null,
      },
    };
  }

  return { committed: false, state };
}

/** Update `handleMirroring` on currently selected vertices (or all vertices if none selected). */
export function editSetSelectedMirroring(
  state: VectorEditState,
  handleMirroring: HandleMirroring,
): EditActionResult {
  const targets =
    state.selectedVertexIds.size > 0
      ? state.selectedVertexIds
      : new Set(state.network.vertices.map(v => v.id));
  if (targets.size === 0) return { committed: false, state };
  const nextNet: VectorNetwork = {
    ...state.network,
    vertices: state.network.vertices.map(v =>
      targets.has(v.id) ? { ...v, handleMirroring } : v,
    ),
  };
  return {
    committed: true,
    state: { ...state, network: nextNet },
  };
}
