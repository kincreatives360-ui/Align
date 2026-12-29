import { describe, expect, it } from 'vitest';
import {
  closestPointOnCubic,
  constrainAngle45,
  createEmptyNetwork,
  cubicPointAt,
  detectClosedLoops,
  hitTestNetwork,
  networkToSvgData,
  rebuildRegions,
  segmentControlPoints,
  splitSegmentAt,
  subdivideCubic,
  updateSegmentHandle,
  ZERO_TANGENT,
  type VectorNetwork,
} from './vectorNetwork';
import {
  createPenToolState,
  penFinishChain,
  penPointerDown,
  penPointerMove,
  penPointerUp,
  penSetVertexMirroring,
  type PenModifiers,
} from './penToolMachine';

const NO_MODS: PenModifiers = { shift: false, alt: false, space: false };

describe('vectorNetwork geometry & math', () => {
  it('subdivideCubic preserves exact curve geometry via de Casteljau', () => {
    const p0 = { x: -0.4, y: 0.1 };
    const p1 = { x: -0.2, y: -0.4 };
    const p2 = { x: 0.25, y: 0.45 };
    const p3 = { x: 0.4, y: -0.1 };

    const splitT = 0.37;
    const { left, right } = subdivideCubic(p0, p1, p2, p3, splitT);

    // Sample left half: u in [0, 1] maps to t = u * splitT on original
    for (const u of [0, 0.25, 0.5, 0.75, 1]) {
      const orig = cubicPointAt(p0, p1, p2, p3, u * splitT);
      const sub = cubicPointAt(left[0], left[1], left[2], left[3], u);
      expect(sub.x).toBeCloseTo(orig.x, 6);
      expect(sub.y).toBeCloseTo(orig.y, 6);
    }

    // Sample right half: u in [0, 1] maps to t = splitT + u * (1 - splitT) on original
    for (const u of [0, 0.25, 0.5, 0.75, 1]) {
      const orig = cubicPointAt(p0, p1, p2, p3, splitT + u * (1 - splitT));
      const sub = cubicPointAt(right[0], right[1], right[2], right[3], u);
      expect(sub.x).toBeCloseTo(orig.x, 6);
      expect(sub.y).toBeCloseTo(orig.y, 6);
    }
  });

  it('closestPointOnCubic locates the nearest point on a curved segment', () => {
    const p0 = { x: 0, y: 0 };
    const p1 = { x: 0, y: 0.4 };
    const p2 = { x: 0.4, y: 0.4 };
    const p3 = { x: 0.4, y: 0 };

    const target = cubicPointAt(p0, p1, p2, p3, 0.62);
    const hit = closestPointOnCubic(p0, p1, p2, p3, { x: target.x, y: target.y + 0.001 });
    expect(hit.t).toBeCloseTo(0.62, 2);
    expect(hit.point.x).toBeCloseTo(target.x, 3);
    expect(hit.point.y).toBeCloseTo(target.y, 3);
  });

  it('constrainAngle45 snaps to nearest 45-degree increment preserving length', () => {
    const len = 0.2;
    const rad = (28 * Math.PI) / 180; // closest to 45 deg
    const snapped = constrainAngle45(Math.cos(rad) * len, Math.sin(rad) * len);
    expect(Math.hypot(snapped.dx, snapped.dy)).toBeCloseTo(len, 6);
    expect((Math.atan2(snapped.dy, snapped.dx) * 180) / Math.PI).toBeCloseTo(45, 5);
  });

  it('splitSegmentAt subdivides a curved segment without altering its path', () => {
    const net: VectorNetwork = {
      vertices: [
        { id: 'v0', x: -0.3, y: 0, handleMirroring: 'ANGLE_AND_LENGTH' },
        { id: 'v1', x: 0.3, y: 0, handleMirroring: 'ANGLE_AND_LENGTH' },
      ],
      segments: [
        {
          id: 's0',
          startVertexId: 'v0',
          endVertexId: 'v1',
          tangentStart: { dx: 0.1, dy: -0.25 },
          tangentEnd: { dx: -0.1, dy: 0.25 },
        },
      ],
      regions: [],
    };

    const origPts = segmentControlPoints(net, net.segments[0])!;
    const { network: splitNet, vertexId } = splitSegmentAt(net, 's0', 0.4);
    expect(splitNet.vertices).toHaveLength(3);
    expect(splitNet.segments).toHaveLength(2);
    expect(vertexId).toBeTruthy();

    const leftPts = segmentControlPoints(splitNet, splitNet.segments[0])!;
    const rightPts = segmentControlPoints(splitNet, splitNet.segments[1])!;
    const origMid = cubicPointAt(origPts[0], origPts[1], origPts[2], origPts[3], 0.4);
    expect(leftPts[3].x).toBeCloseTo(origMid.x, 6);
    expect(leftPts[3].y).toBeCloseTo(origMid.y, 6);

    const origCheck = cubicPointAt(origPts[0], origPts[1], origPts[2], origPts[3], 0.7);
    const rightCheck = cubicPointAt(rightPts[0], rightPts[1], rightPts[2], rightPts[3], 0.5);
    expect(rightCheck.x).toBeCloseTo(origCheck.x, 6);
    expect(rightCheck.y).toBeCloseTo(origCheck.y, 6);
  });

  it('detectClosedLoops finds loops in branching networks (vertex degree > 2)', () => {
    // Two triangles sharing an edge (v1-v2), so v1 and v2 each have degree 3
    const net: VectorNetwork = {
      vertices: [
        { id: 'v0', x: -0.3, y: 0, handleMirroring: 'NO_MIRRORING' },
        { id: 'v1', x: 0, y: -0.3, handleMirroring: 'NO_MIRRORING' },
        { id: 'v2', x: 0, y: 0.3, handleMirroring: 'NO_MIRRORING' },
        { id: 'v3', x: 0.3, y: 0, handleMirroring: 'NO_MIRRORING' },
      ],
      segments: [
        { id: 's0', startVertexId: 'v0', endVertexId: 'v1', tangentStart: ZERO_TANGENT, tangentEnd: ZERO_TANGENT },
        { id: 's1', startVertexId: 'v1', endVertexId: 'v2', tangentStart: ZERO_TANGENT, tangentEnd: ZERO_TANGENT },
        { id: 's2', startVertexId: 'v2', endVertexId: 'v0', tangentStart: ZERO_TANGENT, tangentEnd: ZERO_TANGENT },
        { id: 's3', startVertexId: 'v1', endVertexId: 'v3', tangentStart: ZERO_TANGENT, tangentEnd: ZERO_TANGENT },
        { id: 's4', startVertexId: 'v3', endVertexId: 'v2', tangentStart: ZERO_TANGENT, tangentEnd: ZERO_TANGENT },
      ],
      regions: [],
    };
    const loops = detectClosedLoops(net);
    expect(loops.length).toBe(2);
    const regions = rebuildRegions(net);
    expect(regions).toHaveLength(1);
    expect(regions[0].loops).toHaveLength(2);
  });

  it('fills 2-vertex curved closed loops using both distinct segments', () => {
    const net: VectorNetwork = {
      vertices: [
        { id: 'v0', x: -0.2, y: 0, handleMirroring: 'ANGLE_AND_LENGTH' },
        { id: 'v1', x: 0.2, y: 0, handleMirroring: 'ANGLE_AND_LENGTH' },
      ],
      segments: [
        { id: 's0', startVertexId: 'v0', endVertexId: 'v1', tangentStart: { dx: 0, dy: -0.2 }, tangentEnd: { dx: 0, dy: -0.2 } },
        { id: 's1', startVertexId: 'v1', endVertexId: 'v0', tangentStart: { dx: 0, dy: 0.2 }, tangentEnd: { dx: 0, dy: 0.2 } },
      ],
      regions: [],
    };
    net.regions = rebuildRegions(net);
    expect(net.regions).toHaveLength(1);
    const svg = networkToSvgData(net, 100, 100);
    expect(svg.fillD).toHaveLength(1);
    // Top arc uses negative y (-20), bottom arc uses positive y (+20)
    expect(svg.fillD[0]).toContain('-20.0');
    expect(svg.fillD[0]).toContain('20.0');
  });

  it('updateSegmentHandle respects ANGLE_AND_LENGTH, ANGLE, NO_MIRRORING, and breakMirror', () => {
    const baseNet: VectorNetwork = {
      vertices: [
        { id: 'v0', x: -0.3, y: 0, handleMirroring: 'NO_MIRRORING' },
        { id: 'v1', x: 0, y: 0, handleMirroring: 'ANGLE_AND_LENGTH' },
        { id: 'v2', x: 0.3, y: 0, handleMirroring: 'NO_MIRRORING' },
      ],
      segments: [
        { id: 's0', startVertexId: 'v0', endVertexId: 'v1', tangentStart: ZERO_TANGENT, tangentEnd: { dx: -0.1, dy: 0 } },
        { id: 's1', startVertexId: 'v1', endVertexId: 'v2', tangentStart: { dx: 0.05, dy: 0 }, tangentEnd: ZERO_TANGENT },
      ],
      regions: [],
    };

    // ANGLE_AND_LENGTH mirrors both angle and length
    const fullMirror = updateSegmentHandle(baseNet, 's1', 'start', { dx: 0.2, dy: 0 });
    expect(fullMirror.segments[0].tangentEnd.dx).toBeCloseTo(-0.2, 6);
    expect(fullMirror.segments[0].tangentEnd.dy).toBeCloseTo(0, 6);

    // ANGLE mirrors angle while preserving sibling's existing length (0.1)
    const angleNet: VectorNetwork = {
      ...baseNet,
      vertices: baseNet.vertices.map(v => (v.id === 'v1' ? { ...v, handleMirroring: 'ANGLE' } : v)),
    };
    const angleMirror = updateSegmentHandle(angleNet, 's1', 'start', { dx: 0, dy: 0.2 });
    expect(angleMirror.segments[0].tangentEnd.dx).toBeCloseTo(0, 6);
    expect(angleMirror.segments[0].tangentEnd.dy).toBeCloseTo(-0.1, 6);

    // breakMirror (Alt) decouples handle and switches vertex to NO_MIRRORING
    const broken = updateSegmentHandle(baseNet, 's1', 'start', { dx: 0, dy: 0.2 }, true);
    expect(broken.segments[0].tangentEnd.dx).toBeCloseTo(-0.1, 6);
    expect(broken.vertices.find(v => v.id === 'v1')?.handleMirroring).toBe('NO_MIRRORING');
  });

  it('hitTestNetwork uses zoom-independent screen pixels with handle > vertex > segment priority', () => {
    const net: VectorNetwork = {
      vertices: [
        { id: 'v0', x: 0, y: 0, handleMirroring: 'ANGLE_AND_LENGTH' },
        { id: 'v1', x: 0.4, y: 0, handleMirroring: 'ANGLE_AND_LENGTH' },
      ],
      segments: [
        {
          id: 's0',
          startVertexId: 'v0',
          endVertexId: 'v1',
          tangentStart: { dx: 0.1, dy: -0.1 },
          tangentEnd: ZERO_TANGENT,
        },
      ],
      regions: [],
    };

    // At 1000px scale, 5px offset = 0.005 world units -> hits handle
    const handleHit = hitTestNetwork(net, { x: 0.104, y: -0.1 }, 1000, 1000, 7);
    expect(handleHit?.kind).toBe('handle');

    // At 2000px zoom, 0.005 world units is 10px -> misses 7px target!
    const zoomedMiss = hitTestNetwork(net, { x: 0.105, y: -0.1 }, 2000, 2000, 7);
    expect(zoomedMiss).toBeNull();

    // Vertex hit
    const vertexHit = hitTestNetwork(net, { x: 0.003, y: 0.003 }, 1000, 1000, 7);
    expect(vertexHit?.kind).toBe('vertex');

    // Segment hit near midpoint
    const mid = cubicPointAt({ x: 0, y: 0 }, { x: 0.1, y: -0.1 }, { x: 0.4, y: 0 }, { x: 0.4, y: 0 }, 0.5);
    const segHit = hitTestNetwork(net, { x: mid.x, y: mid.y + 0.002 }, 1000, 1000, 7);
    expect(segHit?.kind).toBe('segment');
  });
});

describe('penToolMachine state transitions', () => {
  const S = 1000;

  it('places sharp corners on click and pulls symmetrical cubic handles on drag', () => {
    let st = createPenToolState(createEmptyNetwork());

    // Click 1 (no drag) -> sharp corner
    st = penPointerDown(st, { x: -0.2, y: 0 }, S, S, NO_MODS);
    st = penPointerUp(st);
    expect(st.mode).toBe('DRAWING');
    expect(st.network.vertices).toHaveLength(1);
    expect(st.pendingOutTangent).toEqual(ZERO_TANGENT);

    // Click 2 + drag -> symmetrical outgoing/incoming tangents
    st = penPointerDown(st, { x: 0.2, y: 0 }, S, S, NO_MODS);
    expect(st.mode).toBe('DRAGGING_HANDLE');
    st = penPointerMove(st, { x: 0.3, y: -0.1 }, S, S, NO_MODS);
    expect(st.pendingOutTangent.dx).toBeCloseTo(0.1, 6);
    expect(st.pendingOutTangent.dy).toBeCloseTo(-0.1, 6);
    expect(st.network.segments[0].tangentEnd.dx).toBeCloseTo(-0.1, 6);
    expect(st.network.segments[0].tangentEnd.dy).toBeCloseTo(0.1, 6);

    st = penPointerUp(st);
    expect(st.mode).toBe('DRAWING');
  });

  it('supports Shift 45° snap, Alt break mirror, and Spacebar anchor move while dragging', () => {
    let st = createPenToolState();
    st = penPointerDown(st, { x: -0.2, y: 0 }, S, S, NO_MODS);
    st = penPointerUp(st);

    // Place second vertex and drag with Shift (45° snap)
    st = penPointerDown(st, { x: 0.1, y: 0 }, S, S, NO_MODS);
    st = penPointerMove(st, { x: 0.2, y: -0.02 }, S, S, { shift: true, alt: false, space: false });
    expect(st.pendingOutTangent.dy).toBeCloseTo(0, 5); // snapped to 0°

    // Hold Alt to break mirror: incoming tangent stays at (-dx, 0), outgoing moves independently
    const prevIn = { ...st.network.segments[0].tangentEnd };
    st = penPointerMove(st, { x: 0.1, y: -0.15 }, S, S, { shift: false, alt: true, space: false });
    expect(st.network.segments[0].tangentEnd).toEqual(prevIn);
    expect(st.pendingOutTangent.dy).toBeCloseTo(-0.15, 5);

    // Hold Spacebar to move anchor vertex itself while keeping handles intact
    const vBefore = { ...st.network.vertices[1] };
    st = penPointerMove(st, { x: 0.15, y: -0.1 }, S, S, { shift: false, alt: false, space: true });
    expect(st.network.vertices[1].x).toBeCloseTo(vBefore.x + 0.05, 5);
    expect(st.network.vertices[1].y).toBeCloseTo(vBefore.y + 0.05, 5);
    expect(st.network.segments[0].tangentEnd).toEqual(prevIn);
  });

  it('closes loops when clicking an existing vertex and exits chain on Escape/Enter without deleting', () => {
    let st = createPenToolState();
    // Triangle: v0 -> v1 -> v2 -> v0
    st = penPointerUp(penPointerDown(st, { x: 0, y: -0.2 }, S, S, NO_MODS));
    st = penPointerUp(penPointerDown(st, { x: 0.2, y: 0.2 }, S, S, NO_MODS));
    st = penPointerUp(penPointerDown(st, { x: -0.2, y: 0.2 }, S, S, NO_MODS));

    // Hover existing v0
    st = penPointerMove(st, { x: 0, y: -0.2 }, S, S, NO_MODS);
    expect(st.mode).toBe('HOVERING_VERTEX');

    // Click v0 to close the loop
    st = penPointerUp(penPointerDown(st, { x: 0, y: -0.2 }, S, S, NO_MODS));
    expect(st.network.vertices).toHaveLength(3);
    expect(st.network.segments).toHaveLength(3);
    expect(st.network.regions).toHaveLength(1);
    expect(st.network.regions[0].loops).toHaveLength(1);

    // Finish chain (Escape/Enter) -> IDLE, geometry preserved
    st = penFinishChain(st);
    expect(st.mode).toBe('IDLE');
    expect(st.activeVertexId).toBeNull();
    expect(st.network.vertices).toHaveLength(3);
    expect(st.network.segments).toHaveLength(3);

    // Hover segment in IDLE -> HOVERING_SEGMENT, click splits via de Casteljau
    st = penPointerMove(st, { x: 0.1, y: 0 }, S, S, NO_MODS);
    expect(st.mode).toBe('HOVERING_SEGMENT');
    st = penPointerDown(st, { x: 0.1, y: 0 }, S, S, NO_MODS);
    expect(st.network.vertices).toHaveLength(4);
    expect(st.network.segments).toHaveLength(4);

    // Change vertex mirroring mode for post-draw editing
    const newVid = st.network.vertices[3].id;
    st = penSetVertexMirroring(st, newVid, 'ANGLE');
    expect(st.network.vertices[3].handleMirroring).toBe('ANGLE');
  });
});
