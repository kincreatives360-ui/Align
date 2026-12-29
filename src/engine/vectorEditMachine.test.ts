import { describe, expect, it } from 'vitest';
import {
  bendSegmentToPassThrough,
  cubicPointAt,
  isNonZeroTangent,
  segmentControlPoints,
  ZERO_TANGENT,
  type VectorNetwork,
} from './vectorNetwork';
import {
  createVectorEditState,
  editDeleteSelection,
  editPointerDown,
  editPointerMove,
  editPointerUp,
  editSetTool,
  getVisibleHandles,
  type EditModifiers,
} from './vectorEditMachine';

const NO_MODS: EditModifiers = { shift: false, alt: false };
const SHIFT: EditModifiers = { shift: true, alt: false };
const ALT: EditModifiers = { shift: false, alt: true };

function makeSampleNetwork(): VectorNetwork {
  return {
    vertices: [
      { id: 'v0', x: -0.3, y: 0, handleMirroring: 'ANGLE_AND_LENGTH' },
      { id: 'v1', x: 0, y: -0.2, handleMirroring: 'ANGLE_AND_LENGTH' },
      { id: 'v2', x: 0.3, y: 0, handleMirroring: 'ANGLE_AND_LENGTH' },
    ],
    segments: [
      {
        id: 's0',
        startVertexId: 'v0',
        endVertexId: 'v1',
        tangentStart: { dx: 0.05, dy: -0.1 },
        tangentEnd: { dx: -0.1, dy: 0 },
      },
      {
        id: 's1',
        startVertexId: 'v1',
        endVertexId: 'v2',
        tangentStart: { dx: 0.1, dy: 0 },
        tangentEnd: { dx: -0.05, dy: -0.1 },
      },
    ],
    regions: [],
  };
}

describe('vectorEditMachine & edit math', () => {
  const S = 1000;

  it('handles click selection, Shift-click toggle, and marquee box selection', () => {
    let st = createVectorEditState(makeSampleNetwork());

    // Click v0 -> selects only v0
    st = editPointerDown(st, { x: -0.3, y: 0 }, S, S, NO_MODS).state;
    const up1 = editPointerUp(st);
    st = up1.state;
    expect(up1.committed).toBe(false);
    expect([...st.selectedVertexIds]).toEqual(['v0']);

    // Shift-click v2 -> adds v2
    st = editPointerDown(st, { x: 0.3, y: 0 }, S, S, SHIFT).state;
    st = editPointerUp(st).state;
    expect(st.selectedVertexIds.has('v0')).toBe(true);
    expect(st.selectedVertexIds.has('v2')).toBe(true);

    // Shift-click v0 -> removes v0
    st = editPointerDown(st, { x: -0.3, y: 0 }, S, S, SHIFT).state;
    st = editPointerUp(st).state;
    expect([...st.selectedVertexIds]).toEqual(['v2']);

    // Marquee box over v0 and v1 -> selects v0, v1, and connecting segment s0
    st = editPointerDown(st, { x: -0.4, y: -0.3 }, S, S, NO_MODS).state;
    expect(st.mode).toBe('BOX_SELECTING');
    st = editPointerMove(st, { x: 0.05, y: 0.1 }, S, S, NO_MODS);
    expect(st.selectedVertexIds.has('v0')).toBe(true);
    expect(st.selectedVertexIds.has('v1')).toBe(true);
    expect(st.selectedVertexIds.has('v2')).toBe(false);
    expect(st.selectedSegmentIds.has('s0')).toBe(true);
    expect(st.selectedSegmentIds.has('s1')).toBe(false);
    const upBox = editPointerUp(st);
    expect(upBox.committed).toBe(false);
    expect(upBox.state.mode).toBe('EDIT_IDLE');
  });

  it('moves multiple selected vertices together with Shift axis lock and keeps relative tangents intact', () => {
    let st = createVectorEditState(makeSampleNetwork());
    st.selectedVertexIds = new Set(['v0', 'v1']);

    // Drag v0 by (+0.1, +0.015) with Shift -> locks to horizontal axis (+0.1, 0)
    st = editPointerDown(st, { x: -0.3, y: 0 }, S, S, NO_MODS).state;
    expect(st.mode).toBe('MOVING_VERTICES');
    st = editPointerMove(st, { x: -0.2, y: 0.015 }, S, S, SHIFT);
    const up = editPointerUp(st);
    st = up.state;

    expect(up.committed).toBe(true);
    expect(st.network.vertices[0].x).toBeCloseTo(-0.2, 5);
    expect(st.network.vertices[0].y).toBeCloseTo(0, 5);
    expect(st.network.vertices[1].x).toBeCloseTo(0.1, 5);
    expect(st.network.vertices[1].y).toBeCloseTo(-0.2, 5);
    // Relative tangents untouched
    expect(st.network.segments[0].tangentStart).toEqual({ dx: 0.05, dy: -0.1 });
  });

  it('dragging a segment translates both of its endpoints', () => {
    const net: VectorNetwork = {
      vertices: [
        { id: 'v0', x: -0.2, y: 0, handleMirroring: 'NO_MIRRORING' },
        { id: 'v1', x: 0.2, y: 0, handleMirroring: 'NO_MIRRORING' },
      ],
      segments: [
        { id: 's0', startVertexId: 'v0', endVertexId: 'v1', tangentStart: ZERO_TANGENT, tangentEnd: ZERO_TANGENT },
      ],
      regions: [],
    };
    let st = createVectorEditState(net);
    st = editPointerDown(st, { x: 0, y: 0 }, S, S, NO_MODS).state;
    expect(st.mode).toBe('MOVING_VERTICES');
    st = editPointerMove(st, { x: 0, y: 0.1 }, S, S, NO_MODS);
    const up = editPointerUp(st);
    expect(up.committed).toBe(true);
    expect(up.state.network.vertices[0].y).toBeCloseTo(0.1, 5);
    expect(up.state.network.vertices[1].y).toBeCloseTo(0.1, 5);
  });

  it('only exposes Bézier handles for selected vertices and supports Alt mirror-breaking', () => {
    let st = createVectorEditState(makeSampleNetwork());
    expect(getVisibleHandles(st)).toHaveLength(0);

    // Select v1 -> exposes v1's handles on s0 (end) and s1 (start)
    st.selectedVertexIds = new Set(['v1']);
    const handles = getVisibleHandles(st);
    expect(handles.map(h => `${h.segmentId}:${h.end}`).sort()).toEqual(['s0:end', 's1:start']);

    // Grab s1:start handle at (0.1, -0.2) and drag with Alt -> breaks mirroring to NO_MIRRORING
    st = editPointerDown(st, { x: 0.1, y: -0.2 }, S, S, NO_MODS).state;
    expect(st.mode).toBe('DRAGGING_HANDLE');
    st = editPointerMove(st, { x: 0.15, y: -0.1 }, S, S, ALT);
    const up = editPointerUp(st);
    expect(up.committed).toBe(true);
    expect(up.state.network.vertices.find(v => v.id === 'v1')?.handleMirroring).toBe('NO_MIRRORING');
    // Sibling handle s0:end remained untouched at (-0.1, 0)
    expect(up.state.network.segments[0].tangentEnd).toEqual({ dx: -0.1, dy: 0 });
  });

  it('bends a segment directly through the cursor (BENDING_SEGMENT) and toggles vertex smoothness in Bend tool', () => {
    const net: VectorNetwork = {
      vertices: [
        { id: 'v0', x: -0.2, y: 0, handleMirroring: 'NO_MIRRORING' },
        { id: 'v1', x: 0, y: -0.2, handleMirroring: 'NO_MIRRORING' },
        { id: 'v2', x: 0.2, y: 0, handleMirroring: 'NO_MIRRORING' },
      ],
      segments: [
        { id: 's0', startVertexId: 'v0', endVertexId: 'v1', tangentStart: ZERO_TANGENT, tangentEnd: ZERO_TANGENT },
        { id: 's1', startVertexId: 'v1', endVertexId: 'v2', tangentStart: ZERO_TANGENT, tangentEnd: ZERO_TANGENT },
      ],
      regions: [],
    };

    // Direct math check: bent curve passes through target Q at t=0.5
    const target = { x: -0.15, y: -0.25 };
    const bent = bendSegmentToPassThrough(net, 's0', 0.5, target);
    const pts = segmentControlPoints(bent, bent.segments[0])!;
    const evalMid = cubicPointAt(pts[0], pts[1], pts[2], pts[3], 0.5);
    expect(evalMid.x).toBeCloseTo(target.x, 5);
    expect(evalMid.y).toBeCloseTo(target.y, 5);

    // State machine: Alt+drag on segment enters BENDING_SEGMENT
    let st = createVectorEditState(net);
    st = editPointerDown(st, { x: -0.1, y: -0.1 }, S, S, ALT).state;
    expect(st.mode).toBe('BENDING_SEGMENT');
    st = editPointerMove(st, { x: -0.2, y: -0.2 }, S, S, ALT);
    const upBend = editPointerUp(st);
    expect(upBend.committed).toBe(true);
    expect(isNonZeroTangent(upBend.state.network.segments[0].tangentStart)).toBe(true);

    // Bend tool click on sharp vertex v1 -> converts to smooth mirrored curve
    let st2 = editSetTool(createVectorEditState(net), 'bend');
    const clickSmooth = editPointerDown(st2, { x: 0, y: -0.2 }, S, S, NO_MODS);
    expect(clickSmooth.committed).toBe(true);
    expect(clickSmooth.state.network.vertices.find(v => v.id === 'v1')?.handleMirroring).toBe('ANGLE_AND_LENGTH');
    expect(isNonZeroTangent(clickSmooth.state.network.segments[0].tangentEnd)).toBe(true);
    expect(isNonZeroTangent(clickSmooth.state.network.segments[1].tangentStart)).toBe(true);

    // Bend tool click again on smooth vertex v1 -> resets to sharp corner (zero tangents)
    const clickSharp = editPointerDown(clickSmooth.state, { x: 0, y: -0.2 }, S, S, NO_MODS);
    expect(clickSharp.committed).toBe(true);
    expect(clickSharp.state.network.segments[0].tangentEnd).toEqual(ZERO_TANGENT);
    expect(clickSharp.state.network.segments[1].tangentStart).toEqual(ZERO_TANGENT);
  });

  it('deletes segments keeping connected vertices, standard-deletes vertices, and Shift+Delete heals 2-segment vertices', () => {
    // 1. Delete segment s0 only -> keeps v1 (connected to s1) and v2, removes isolated v0
    let st = createVectorEditState(makeSampleNetwork());
    st.selectedSegmentIds = new Set(['s0']);
    const delSeg = editDeleteSelection(st, false);
    expect(delSeg.committed).toBe(true);
    expect(delSeg.state.network.segments.map(s => s.id)).toEqual(['s1']);
    expect(delSeg.state.network.vertices.map(v => v.id).sort()).toEqual(['v1', 'v2']);

    // 2. Standard delete vertex v1 -> removes v1, s0, s1
    let st2 = createVectorEditState(makeSampleNetwork());
    st2.selectedVertexIds = new Set(['v1']);
    const delVert = editDeleteSelection(st2, false);
    expect(delVert.committed).toBe(true);
    expect(delVert.state.network.vertices.map(v => v.id).sort()).toEqual(['v0', 'v2']);
    expect(delVert.state.network.segments).toHaveLength(0);

    // 3. Shift+Delete (Heal) vertex v1 -> removes v1 and merges s0 + s1 into 1 cubic Bézier from v0 to v2
    let st3 = createVectorEditState(makeSampleNetwork());
    st3.selectedVertexIds = new Set(['v1']);
    const healed = editDeleteSelection(st3, true);
    expect(healed.committed).toBe(true);
    expect(healed.state.network.vertices.map(v => v.id).sort()).toEqual(['v0', 'v2']);
    expect(healed.state.network.segments).toHaveLength(1);
    const merged = healed.state.network.segments[0];
    expect([merged.startVertexId, merged.endVertexId].sort()).toEqual(['v0', 'v2']);
    expect(isNonZeroTangent(merged.tangentStart)).toBe(true);
    expect(isNonZeroTangent(merged.tangentEnd)).toBe(true);
  });
});
