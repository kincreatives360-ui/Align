/**
 * Graph-based Vector Network data model, cubic Bézier math, de Casteljau
 * subdivision, closed-loop region detection, and zoom-independent hit testing.
 *
 * Pure TypeScript — zero DOM or React dependencies.
 */

export type HandleMirroring = 'NO_MIRRORING' | 'ANGLE' | 'ANGLE_AND_LENGTH';

export interface Vec2 {
  x: number;
  y: number;
}

/** Relative offset from its owning vertex (not absolute canvas coordinates). */
export interface Tangent {
  dx: number;
  dy: number;
}

export interface VectorVertex {
  id: string;
  x: number;
  y: number;
  handleMirroring: HandleMirroring;
}

export interface VectorSegment {
  id: string;
  startVertexId: string;
  endVertexId: string;
  /** Outgoing cubic Bézier handle relative to startVertex. */
  tangentStart: Tangent;
  /** Incoming cubic Bézier handle relative to endVertex. */
  tangentEnd: Tangent;
}

export interface VectorRegion {
  id: string;
  /** Ordered cycles of vertex IDs forming closed fillable loops. */
  loops: string[][];
  windingRule: 'nonzero' | 'evenodd';
}

export interface VectorNetwork {
  vertices: VectorVertex[];
  segments: VectorSegment[];
  regions: VectorRegion[];
}

export type NetworkHit =
  | { kind: 'handle'; segmentId: string; end: 'start' | 'end'; vertexId: string; point: Vec2 }
  | { kind: 'vertex'; vertexId: string; point: Vec2 }
  | { kind: 'segment'; segmentId: string; t: number; point: Vec2 };

export const ZERO_TANGENT: Tangent = { dx: 0, dy: 0 };

let seq = 0;
export function nextNetId(prefix: 'v' | 's' | 'r'): string {
  seq += 1;
  return `${prefix}-${Date.now().toString(36)}-${seq}`;
}

export function createEmptyNetwork(): VectorNetwork {
  return { vertices: [], segments: [], regions: [] };
}

export function getVertex(net: VectorNetwork, id: string): VectorVertex | undefined {
  return net.vertices.find(v => v.id === id);
}

export function isNonZeroTangent(t: Tangent, eps = 1e-5): boolean {
  return Math.hypot(t.dx, t.dy) > eps;
}

/** Resolve a segment's 4 absolute cubic Bézier control points [P0, P1, P2, P3]. */
export function segmentControlPoints(
  net: VectorNetwork,
  seg: VectorSegment,
): [Vec2, Vec2, Vec2, Vec2] | null {
  const v0 = getVertex(net, seg.startVertexId);
  const v1 = getVertex(net, seg.endVertexId);
  if (!v0 || !v1) return null;
  return [
    { x: v0.x, y: v0.y },
    { x: v0.x + seg.tangentStart.dx, y: v0.y + seg.tangentStart.dy },
    { x: v1.x + seg.tangentEnd.dx, y: v1.y + seg.tangentEnd.dy },
    { x: v1.x, y: v1.y },
  ];
}

/** Evaluate cubic Bézier B(t) for t in [0, 1]. */
export function cubicPointAt(p0: Vec2, p1: Vec2, p2: Vec2, p3: Vec2, t: number): Vec2 {
  const u = 1 - t;
  const uu = u * u;
  const tt = t * t;
  const uuu = uu * u;
  const ttt = tt * t;
  return {
    x: uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
    y: uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y,
  };
}

/** Exact de Casteljau subdivision of cubic Bézier [P0, P1, P2, P3] at parameter t in (0, 1). */
export function subdivideCubic(
  p0: Vec2,
  p1: Vec2,
  p2: Vec2,
  p3: Vec2,
  t: number,
): { left: [Vec2, Vec2, Vec2, Vec2]; right: [Vec2, Vec2, Vec2, Vec2] } {
  const lerp2 = (a: Vec2, b: Vec2): Vec2 => ({
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
  });
  const q0 = lerp2(p0, p1);
  const q1 = lerp2(p1, p2);
  const q2 = lerp2(p2, p3);
  const r0 = lerp2(q0, q1);
  const r1 = lerp2(q1, q2);
  const s = lerp2(r0, r1);
  return {
    left: [p0, q0, r0, s],
    right: [s, r1, q2, p3],
  };
}

/** Find the closest point on a cubic Bézier curve to `target` via coarse sampling + local refinement. */
export function closestPointOnCubic(
  p0: Vec2,
  p1: Vec2,
  p2: Vec2,
  p3: Vec2,
  target: Vec2,
  samples = 32,
): { t: number; point: Vec2; distSq: number } {
  let bestT = 0;
  let bestPt = p0;
  let bestDistSq = Infinity;

  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const pt = cubicPointAt(p0, p1, p2, p3, t);
    const dx = pt.x - target.x;
    const dy = pt.y - target.y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestDistSq) {
      bestDistSq = d2;
      bestT = t;
      bestPt = pt;
    }
  }

  // Binary / golden-step local refinement around bestT
  let step = 1 / samples;
  for (let iter = 0; iter < 10; iter++) {
    step *= 0.5;
    for (const cand of [bestT - step, bestT + step]) {
      if (cand < 0 || cand > 1) continue;
      const pt = cubicPointAt(p0, p1, p2, p3, cand);
      const dx = pt.x - target.x;
      const dy = pt.y - target.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestT = cand;
        bestPt = pt;
      }
    }
  }

  return { t: bestT, point: bestPt, distSq: bestDistSq };
}

/** Constrain a tangent vector to the nearest 45-degree increment while keeping its length. */
export function constrainAngle45(dx: number, dy: number): Tangent {
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) return { dx: 0, dy: 0 };
  const snap = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
  return { dx: Math.cos(snap) * len, dy: Math.sin(snap) * len };
}

/**
 * Lock a vertex translation delta `(dx, dy)` to the nearest horizontal, vertical,
 * or 45-degree axis relative to the drag start point (projecting onto the axis).
 */
export function constrainMoveAxis45(dx: number, dy: number): Vec2 {
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) return { x: 0, y: 0 };
  const snap = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
  const ux = Math.cos(snap);
  const uy = Math.sin(snap);
  const proj = dx * ux + dy * uy;
  return { x: ux * proj, y: uy * proj };
}

/**
 * Direct curve bending (Figma Bend Tool):
 * Adjusts `tangentStart` and `tangentEnd` of `segmentId` using minimum-norm
 * Bernstein weighting so the cubic Bézier B(t) passes smoothly through `targetPoint`.
 *
 * Since B(t) = (1-t)^3 P0 + w1*P1 + w2*P2 + t^3 P3 with w1 = 3(1-t)^2 t and w2 = 3(1-t) t^2,
 * shifting P1 by (w1 / (w1^2 + w2^2)) * delta and P2 by (w2 / (w1^2 + w2^2)) * delta
 * yields exact interpolation B'(t) = targetPoint with minimal handle distortion.
 */
export function bendSegmentToPassThrough(
  net: VectorNetwork,
  segmentId: string,
  t: number,
  targetPoint: Vec2,
): VectorNetwork {
  const seg = net.segments.find(s => s.id === segmentId);
  if (!seg) return net;
  const pts = segmentControlPoints(net, seg);
  if (!pts) return net;

  const tc = Math.max(0.1, Math.min(0.9, t));
  const cur = cubicPointAt(pts[0], pts[1], pts[2], pts[3], tc);
  const dx = targetPoint.x - cur.x;
  const dy = targetPoint.y - cur.y;

  const u = 1 - tc;
  const w1 = 3 * u * u * tc;
  const w2 = 3 * u * tc * tc;
  const denom = w1 * w1 + w2 * w2;
  if (denom < 1e-8) return net;

  const k1 = w1 / denom;
  const k2 = w2 / denom;

  return {
    ...net,
    segments: net.segments.map(s =>
      s.id === segmentId
        ? {
            ...s,
            tangentStart: { dx: s.tangentStart.dx + dx * k1, dy: s.tangentStart.dy + dy * k1 },
            tangentEnd: { dx: s.tangentEnd.dx + dx * k2, dy: s.tangentEnd.dy + dy * k2 },
          }
        : s,
    ),
  };
}

/**
 * Bend-tool click on a vertex:
 * - If smooth (any incident handle is non-zero) -> resets all incident handles to zero (sharp corner).
 * - If sharp -> auto-generates balanced mirrored tangents from neighboring vertices.
 */
export function toggleVertexSmoothness(net: VectorNetwork, vertexId: string): VectorNetwork {
  const vertex = getVertex(net, vertexId);
  if (!vertex) return net;

  const incident = net.segments.filter(s => s.startVertexId === vertexId || s.endVertexId === vertexId);
  if (incident.length === 0) return net;

  const hasSmoothHandle = incident.some(s =>
    s.startVertexId === vertexId ? isNonZeroTangent(s.tangentStart) : isNonZeroTangent(s.tangentEnd),
  );

  // Smooth -> Sharp corner
  if (hasSmoothHandle) {
    return {
      ...net,
      vertices: net.vertices.map(v => (v.id === vertexId ? { ...v, handleMirroring: 'NO_MIRRORING' } : v)),
      segments: net.segments.map(s => {
        if (s.startVertexId === vertexId && s.endVertexId === vertexId) {
          return { ...s, tangentStart: { ...ZERO_TANGENT }, tangentEnd: { ...ZERO_TANGENT } };
        }
        if (s.startVertexId === vertexId) return { ...s, tangentStart: { ...ZERO_TANGENT } };
        if (s.endVertexId === vertexId) return { ...s, tangentEnd: { ...ZERO_TANGENT } };
        return s;
      }),
    };
  }

  // Sharp -> Smooth mirrored curve
  const neighborOf = (s: VectorSegment) =>
    getVertex(net, s.startVertexId === vertexId ? s.endVertexId : s.startVertexId);

  if (incident.length === 2) {
    const [sA, sB] = incident;
    const nA = neighborOf(sA);
    const nB = neighborOf(sB);
    if (nA && nB) {
      const spanX = nB.x - nA.x;
      const spanY = nB.y - nA.y;
      const spanLen = Math.hypot(spanX, spanY);
      const dA = Math.hypot(nA.x - vertex.x, nA.y - vertex.y);
      const dB = Math.hypot(nB.x - vertex.x, nB.y - vertex.y);
      const handleLen = Math.min(dA, dB) / 3;
      const ux = spanLen > 1e-6 ? spanX / spanLen : 1;
      const uy = spanLen > 1e-6 ? spanY / spanLen : 0;
      const tB: Tangent = { dx: ux * handleLen, dy: uy * handleLen };
      const tA: Tangent = { dx: -ux * handleLen, dy: -uy * handleLen };
      return {
        ...net,
        vertices: net.vertices.map(v => (v.id === vertexId ? { ...v, handleMirroring: 'ANGLE_AND_LENGTH' } : v)),
        segments: net.segments.map(s => {
          if (s.id === sA.id) {
            return s.startVertexId === vertexId ? { ...s, tangentStart: tA } : { ...s, tangentEnd: tA };
          }
          if (s.id === sB.id) {
            return s.startVertexId === vertexId ? { ...s, tangentStart: tB } : { ...s, tangentEnd: tB };
          }
          return s;
        }),
      };
    }
  }

  // Degree 1 or branching (>= 3): pull each incident handle 1/3 toward its neighbor
  return {
    ...net,
    vertices: net.vertices.map(v => (v.id === vertexId ? { ...v, handleMirroring: 'NO_MIRRORING' } : v)),
    segments: net.segments.map(s => {
      if (s.startVertexId !== vertexId && s.endVertexId !== vertexId) return s;
      const n = neighborOf(s);
      if (!n) return s;
      const t: Tangent = { dx: (n.x - vertex.x) / 3, dy: (n.y - vertex.y) / 3 };
      return s.startVertexId === vertexId ? { ...s, tangentStart: t } : { ...s, tangentEnd: t };
    }),
  };
}

/** Delete only the specified segments, keeping vertices that remain connected to other segments. */
export function deleteSegments(net: VectorNetwork, segmentIds: ReadonlySet<string>): VectorNetwork {
  if (segmentIds.size === 0) return net;
  const touchedVertices = new Set<string>();
  const keptSegments: VectorSegment[] = [];
  for (const s of net.segments) {
    if (segmentIds.has(s.id)) {
      touchedVertices.add(s.startVertexId);
      touchedVertices.add(s.endVertexId);
    } else {
      keptSegments.push(s);
    }
  }
  const stillConnected = new Set<string>();
  for (const s of keptSegments) {
    stillConnected.add(s.startVertexId);
    stillConnected.add(s.endVertexId);
  }
  const keptVertices = net.vertices.filter(v => !touchedVertices.has(v.id) || stillConnected.has(v.id));
  const next: VectorNetwork = { vertices: keptVertices, segments: keptSegments, regions: [] };
  next.regions = rebuildRegions(next);
  return next;
}

/** Standard vertex delete: removes the specified vertices and any segments attached to them. */
export function deleteVertices(net: VectorNetwork, vertexIds: ReadonlySet<string>): VectorNetwork {
  if (vertexIds.size === 0) return net;
  const keptVertices = net.vertices.filter(v => !vertexIds.has(v.id));
  const keptSegments = net.segments.filter(
    s => !vertexIds.has(s.startVertexId) && !vertexIds.has(s.endVertexId),
  );
  const next: VectorNetwork = { vertices: keptVertices, segments: keptSegments, regions: [] };
  next.regions = rebuildRegions(next);
  return next;
}

/**
 * Shift+Delete (Heal / Join):
 * If `vertexId` connects exactly two segments between distinct neighbors A and B,
 * remove the vertex and merge both segments into a single cubic Bézier approximating
 * the original curve via inverse de Casteljau scaling.
 */
export function healVertex(net: VectorNetwork, vertexId: string): VectorNetwork {
  const vertex = getVertex(net, vertexId);
  if (!vertex) return net;
  const incident = net.segments.filter(s => s.startVertexId === vertexId || s.endVertexId === vertexId);
  if (incident.length !== 2) return deleteVertices(net, new Set([vertexId]));

  const [s1, s2] = incident;
  const idA = s1.startVertexId === vertexId ? s1.endVertexId : s1.startVertexId;
  const idB = s2.startVertexId === vertexId ? s2.endVertexId : s2.startVertexId;
  if (idA === idB || idA === vertexId || idB === vertexId) {
    return deleteVertices(net, new Set([vertexId]));
  }
  const vA = getVertex(net, idA);
  const vB = getVertex(net, idB);
  if (!vA || !vB) return deleteVertices(net, new Set([vertexId]));

  // Orient s1 as A -> V and s2 as V -> B
  const tA = s1.startVertexId === idA ? s1.tangentStart : s1.tangentEnd;
  const tB = s2.startVertexId === idB ? s2.tangentStart : s2.tangentEnd;

  const dAV = Math.hypot(vertex.x - vA.x, vertex.y - vA.y);
  const dVB = Math.hypot(vB.x - vertex.x, vB.y - vertex.y);
  const total = dAV + dVB;
  const splitT = total > 1e-6 ? Math.max(0.15, Math.min(0.85, dAV / total)) : 0.5;

  // Inverse de Casteljau handle scaling: Q0 = P0 + t*(P1 - P0) => (P1 - P0) = (Q0 - P0) / t
  const span = Math.hypot(vB.x - vA.x, vB.y - vA.y);
  const maxHandle = Math.max(0.05, span * 0.85);
  const clampTangent = (dx: number, dy: number): Tangent => {
    const l = Math.hypot(dx, dy);
    if (l <= maxHandle || l < 1e-6) return { dx, dy };
    const k = maxHandle / l;
    return { dx: dx * k, dy: dy * k };
  };

  const mergedSeg: VectorSegment = {
    id: nextNetId('s'),
    startVertexId: idA,
    endVertexId: idB,
    tangentStart: isNonZeroTangent(tA) ? clampTangent(tA.dx / splitT, tA.dy / splitT) : { ...ZERO_TANGENT },
    tangentEnd: isNonZeroTangent(tB) ? clampTangent(tB.dx / (1 - splitT), tB.dy / (1 - splitT)) : { ...ZERO_TANGENT },
  };

  const keptVertices = net.vertices.filter(v => v.id !== vertexId);
  const keptSegments = [...net.segments.filter(s => s.id !== s1.id && s.id !== s2.id), mergedSeg];
  const next: VectorNetwork = { vertices: keptVertices, segments: keptSegments, regions: [] };
  next.regions = rebuildRegions(next);
  return next;
}

/** Split an existing segment at `t` using de Casteljau's algorithm without altering the curve's shape. */
export function splitSegmentAt(
  net: VectorNetwork,
  segmentId: string,
  t: number,
): { network: VectorNetwork; vertexId: string } {
  const seg = net.segments.find(s => s.id === segmentId);
  if (!seg) return { network: net, vertexId: '' };
  const pts = segmentControlPoints(net, seg);
  if (!pts) return { network: net, vertexId: '' };

  const clampedT = Math.max(0.02, Math.min(0.98, t));
  const { left, right } = subdivideCubic(pts[0], pts[1], pts[2], pts[3], clampedT);
  const mid = left[3];
  const isCurved = isNonZeroTangent(seg.tangentStart) || isNonZeroTangent(seg.tangentEnd);

  const newVertex: VectorVertex = {
    id: nextNetId('v'),
    x: mid.x,
    y: mid.y,
    handleMirroring: isCurved ? 'ANGLE' : 'NO_MIRRORING',
  };

  const segLeft: VectorSegment = {
    id: nextNetId('s'),
    startVertexId: seg.startVertexId,
    endVertexId: newVertex.id,
    tangentStart: isCurved ? { dx: left[1].x - left[0].x, dy: left[1].y - left[0].y } : { ...ZERO_TANGENT },
    tangentEnd: isCurved ? { dx: left[2].x - mid.x, dy: left[2].y - mid.y } : { ...ZERO_TANGENT },
  };

  const segRight: VectorSegment = {
    id: nextNetId('s'),
    startVertexId: newVertex.id,
    endVertexId: seg.endVertexId,
    tangentStart: isCurved ? { dx: right[1].x - mid.x, dy: right[1].y - mid.y } : { ...ZERO_TANGENT },
    tangentEnd: isCurved ? { dx: right[2].x - right[3].x, dy: right[2].y - right[3].y } : { ...ZERO_TANGENT },
  };

  const nextSegments = net.segments.flatMap(s => (s.id === segmentId ? [segLeft, segRight] : [s]));
  const nextNet: VectorNetwork = {
    vertices: [...net.vertices, newVertex],
    segments: nextSegments,
    regions: [],
  };
  nextNet.regions = rebuildRegions(nextNet);
  return { network: nextNet, vertexId: newVertex.id };
}

/**
 * Update a segment's handle and apply vertex handle mirroring (`NO_MIRRORING`,
 * `ANGLE`, or `ANGLE_AND_LENGTH`) to the opposite incident segment on the same
 * vertex unless `breakMirror` (Alt/Option) is held.
 */
export function updateSegmentHandle(
  net: VectorNetwork,
  segmentId: string,
  end: 'start' | 'end',
  nextTangent: Tangent,
  breakMirror = false,
): VectorNetwork {
  const seg = net.segments.find(s => s.id === segmentId);
  if (!seg) return net;
  const vertexId = end === 'start' ? seg.startVertexId : seg.endVertexId;
  const vertex = getVertex(net, vertexId);
  if (!vertex) return net;

  const effectiveMode: HandleMirroring = breakMirror ? 'NO_MIRRORING' : vertex.handleMirroring;

  // Find an opposite incident segment attached to the same vertex (when degree === 2 or first sibling)
  const sibling =
    effectiveMode !== 'NO_MIRRORING'
      ? net.segments.find(
          s => s.id !== segmentId && (s.startVertexId === vertexId || s.endVertexId === vertexId),
        )
      : undefined;

  const len = Math.hypot(nextTangent.dx, nextTangent.dy);

  const nextVertices = breakMirror && vertex.handleMirroring !== 'NO_MIRRORING'
    ? net.vertices.map(v => (v.id === vertexId ? { ...v, handleMirroring: 'NO_MIRRORING' as const } : v))
    : net.vertices;

  const nextSegments = net.segments.map(s => {
    if (s.id === segmentId) {
      return end === 'start'
        ? { ...s, tangentStart: { ...nextTangent } }
        : { ...s, tangentEnd: { ...nextTangent } };
    }
    if (sibling && s.id === sibling.id && len > 1e-6) {
      const sibEnd: 'start' | 'end' = s.startVertexId === vertexId ? 'start' : 'end';
      const curSib = sibEnd === 'start' ? s.tangentStart : s.tangentEnd;
      const curLen = Math.hypot(curSib.dx, curSib.dy);
      const targetLen = effectiveMode === 'ANGLE_AND_LENGTH' ? len : curLen > 1e-6 ? curLen : len;
      const mirrored: Tangent = {
        dx: (-nextTangent.dx / len) * targetLen,
        dy: (-nextTangent.dy / len) * targetLen,
      };
      return sibEnd === 'start' ? { ...s, tangentStart: mirrored } : { ...s, tangentEnd: mirrored };
    }
    return s;
  });

  return { ...net, vertices: nextVertices, segments: nextSegments };
}

/**
 * Detect closed loops (cycles) in the Vector Network graph using a fundamental
 * cycle basis over the undirected vertex-segment graph so branching networks
 * still produce clean fillable regions.
 */
export function detectClosedLoops(net: VectorNetwork): string[][] {
  const adj = new Map<string, Array<{ to: string; segId: string }>>();
  for (const v of net.vertices) adj.set(v.id, []);
  for (const s of net.segments) {
    adj.get(s.startVertexId)?.push({ to: s.endVertexId, segId: s.id });
    adj.get(s.endVertexId)?.push({ to: s.startVertexId, segId: s.id });
  }

  const visited = new Set<string>();
  const parent = new Map<string, { v: string; segId: string } | null>();
  const depth = new Map<string, number>();
  const seenCycles = new Set<string>();
  const loops: string[][] = [];

  for (const startV of net.vertices) {
    if (visited.has(startV.id)) continue;
    const queue: string[] = [startV.id];
    visited.add(startV.id);
    parent.set(startV.id, null);
    depth.set(startV.id, 0);

    while (queue.length > 0) {
      const u = queue.shift()!;
      const pInfo = parent.get(u);
      for (const edge of adj.get(u) ?? []) {
        if (pInfo && edge.segId === pInfo.segId) continue;
        if (!visited.has(edge.to)) {
          visited.add(edge.to);
          parent.set(edge.to, { v: u, segId: edge.segId });
          depth.set(edge.to, (depth.get(u) ?? 0) + 1);
          queue.push(edge.to);
        } else {
          // Found a fundamental cycle via non-tree edge (u, edge.to)
          const pathU: string[] = [];
          const pathV: string[] = [];
          let a: string | null = u;
          let b: string | null = edge.to;
          while (a && b && a !== b) {
            if ((depth.get(a) ?? 0) >= (depth.get(b) ?? 0)) {
              pathU.push(a);
              a = parent.get(a)?.v ?? null;
            } else {
              pathV.push(b);
              b = parent.get(b)?.v ?? null;
            }
          }
          if (a && a === b) {
            const cycle = [...pathU, a, ...pathV.reverse()];
            if (cycle.length >= 2) {
              const key = cycle.slice().sort().join('|');
              if (!seenCycles.has(key)) {
                seenCycles.add(key);
                loops.push(cycle);
              }
            }
          }
        }
      }
    }
  }

  return loops;
}

/** Rebuild fillable `regions` from closed loops in the network. */
export function rebuildRegions(net: VectorNetwork): VectorRegion[] {
  const loops = detectClosedLoops(net);
  if (loops.length === 0) return [];
  return [{ id: 'region-0', loops, windingRule: 'evenodd' }];
}

/**
 * Zoom-independent hit test in screen pixels.
 * `scaleX` and `scaleY` convert world units (-0.5..0.5) into screen pixels.
 * Priority: tangent handles → vertices → segments (closest point on cubic).
 */
export function hitTestNetwork(
  net: VectorNetwork,
  worldPt: Vec2,
  scaleX: number,
  scaleY: number,
  hitRadiusPx = 7,
  activeVertexId?: string | null,
): NetworkHit | null {
  const distPx = (a: Vec2, b: Vec2) => Math.hypot((a.x - b.x) * scaleX, (a.y - b.y) * scaleY);

  // 1. Check tangent handles (prioritize active/connected handles)
  for (const seg of net.segments) {
    const pts = segmentControlPoints(net, seg);
    if (!pts) continue;
    if (isNonZeroTangent(seg.tangentStart)) {
      if (distPx(worldPt, pts[1]) <= hitRadiusPx) {
        return { kind: 'handle', segmentId: seg.id, end: 'start', vertexId: seg.startVertexId, point: pts[1] };
      }
    }
    if (isNonZeroTangent(seg.tangentEnd)) {
      if (distPx(worldPt, pts[2]) <= hitRadiusPx) {
        return { kind: 'handle', segmentId: seg.id, end: 'end', vertexId: seg.endVertexId, point: pts[2] };
      }
    }
  }

  // 2. Check vertices (generous screen-px radius so closing loops snaps cleanly)
  let bestVertex: { id: string; pt: Vec2; d: number } | null = null;
  for (const v of net.vertices) {
    const d = distPx(worldPt, v);
    if (d <= hitRadiusPx + 3 && (!bestVertex || d < bestVertex.d)) {
      bestVertex = { id: v.id, pt: { x: v.x, y: v.y }, d };
    }
  }
  if (bestVertex) {
    return { kind: 'vertex', vertexId: bestVertex.id, point: bestVertex.pt };
  }

  // 3. Check segments (closest point on cubic Bézier)
  let bestSeg: { id: string; t: number; point: Vec2; d: number } | null = null;
  for (const seg of net.segments) {
    if (activeVertexId && (seg.startVertexId === activeVertexId || seg.endVertexId === activeVertexId)) {
      // Still allow splitting adjacent segments, just avoid grabbing right at the endpoint
    }
    const pts = segmentControlPoints(net, seg);
    if (!pts) continue;
    const hit = closestPointOnCubic(pts[0], pts[1], pts[2], pts[3], worldPt, 28);
    const d = distPx(worldPt, hit.point);
    if (d <= hitRadiusPx && hit.t > 0.03 && hit.t < 0.97 && (!bestSeg || d < bestSeg.d)) {
      bestSeg = { id: seg.id, t: hit.t, point: hit.point, d };
    }
  }
  if (bestSeg) {
    return { kind: 'segment', segmentId: bestSeg.id, t: bestSeg.t, point: bestSeg.point };
  }

  return null;
}

export interface HandleRef {
  segmentId: string;
  end: 'start' | 'end';
  vertexId: string;
  anchor: Vec2;
  point: Vec2;
}

/**
 * Zoom-independent hit testing for Vector Edit (Node) Mode.
 * Only tests handles that are currently visible (passed in `visibleHandles`),
 * then vertices, then segments — all using screen-pixel tolerances.
 */
export function hitTestEditNetwork(
  net: VectorNetwork,
  worldPt: Vec2,
  scaleX: number,
  scaleY: number,
  visibleHandles: readonly HandleRef[],
  hitRadiusPx = 7,
): NetworkHit | null {
  const distPx = (a: Vec2, b: Vec2) => Math.hypot((a.x - b.x) * scaleX, (a.y - b.y) * scaleY);

  // 1. Visible tangent handles only
  for (const h of visibleHandles) {
    if (distPx(worldPt, h.point) <= hitRadiusPx) {
      return { kind: 'handle', segmentId: h.segmentId, end: h.end, vertexId: h.vertexId, point: h.point };
    }
  }

  // 2. Vertices
  let bestVertex: { id: string; pt: Vec2; d: number } | null = null;
  for (const v of net.vertices) {
    const d = distPx(worldPt, v);
    if (d <= hitRadiusPx + 2 && (!bestVertex || d < bestVertex.d)) {
      bestVertex = { id: v.id, pt: { x: v.x, y: v.y }, d };
    }
  }
  if (bestVertex) {
    return { kind: 'vertex', vertexId: bestVertex.id, point: bestVertex.pt };
  }

  // 3. Segments
  let bestSeg: { id: string; t: number; point: Vec2; d: number } | null = null;
  for (const seg of net.segments) {
    const pts = segmentControlPoints(net, seg);
    if (!pts) continue;
    const hit = closestPointOnCubic(pts[0], pts[1], pts[2], pts[3], worldPt, 28);
    const d = distPx(worldPt, hit.point);
    if (d <= hitRadiusPx && (!bestSeg || d < bestSeg.d)) {
      bestSeg = { id: seg.id, t: hit.t, point: hit.point, d };
    }
  }
  if (bestSeg) {
    return { kind: 'segment', segmentId: bestSeg.id, t: bestSeg.t, point: bestSeg.point };
  }

  return null;
}

/** Find an unused segment connecting two vertices (in either direction) and return oriented control points. */
function findOrientedEdge(
  net: VectorNetwork,
  fromId: string,
  toId: string,
  usedSegIds?: Set<string>,
): [Vec2, Vec2, Vec2, Vec2] | null {
  for (const seg of net.segments) {
    if (usedSegIds?.has(seg.id)) continue;
    const pts = segmentControlPoints(net, seg);
    if (!pts) continue;
    if (seg.startVertexId === fromId && seg.endVertexId === toId) {
      usedSegIds?.add(seg.id);
      return pts;
    }
    if (seg.startVertexId === toId && seg.endVertexId === fromId) {
      usedSegIds?.add(seg.id);
      return [pts[3], pts[2], pts[1], pts[0]];
    }
  }
  return null;
}

/** Render a VectorNetwork (filled closed regions + stroked cubic segments) to a 2D canvas. */
export function drawVectorNetwork2D(
  ctx: CanvasRenderingContext2D,
  net: VectorNetwork,
  W: number,
  H: number,
  strokeColor: string,
  fillColor: string,
  strokeWidth: number,
  fillRegions: boolean,
): void {
  // 1. Fill closed regions
  if (fillRegions && net.regions.length > 0) {
    ctx.fillStyle = fillColor;
    for (const region of net.regions) {
      ctx.beginPath();
      for (const loop of region.loops) {
        if (loop.length < 2) continue;
        const first = getVertex(net, loop[0]);
        if (!first) continue;
        const usedSegs = new Set<string>();
        ctx.moveTo(first.x * W, first.y * H);
        for (let i = 0; i < loop.length; i++) {
          const fromId = loop[i];
          const toId = loop[(i + 1) % loop.length];
          const edge = findOrientedEdge(net, fromId, toId, usedSegs);
          if (edge) {
            ctx.bezierCurveTo(
              edge[1].x * W, edge[1].y * H,
              edge[2].x * W, edge[2].y * H,
              edge[3].x * W, edge[3].y * H,
            );
          }
        }
        ctx.closePath();
      }
      ctx.fill(region.windingRule);
    }
  }

  // 2. Stroke all segments
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = Math.max(1, strokeWidth);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (const seg of net.segments) {
    const pts = segmentControlPoints(net, seg);
    if (!pts) continue;
    ctx.moveTo(pts[0].x * W, pts[0].y * H);
    ctx.bezierCurveTo(
      pts[1].x * W, pts[1].y * H,
      pts[2].x * W, pts[2].y * H,
      pts[3].x * W, pts[3].y * H,
    );
  }
  ctx.stroke();
}

/** Convert a VectorNetwork into SVG path `d` strings (fill regions + stroke segments). */
export function networkToSvgData(
  net: VectorNetwork,
  W: number,
  H: number,
): { fillD: string[]; strokeD: string } {
  const f = (n: number) => n.toFixed(1);
  const fillD: string[] = [];
  for (const region of net.regions) {
    const parts: string[] = [];
    for (const loop of region.loops) {
      if (loop.length < 2) continue;
      const first = getVertex(net, loop[0]);
      if (!first) continue;
      const usedSegs = new Set<string>();
      parts.push(`M ${f(first.x * W)},${f(first.y * H)}`);
      for (let i = 0; i < loop.length; i++) {
        const edge = findOrientedEdge(net, loop[i], loop[(i + 1) % loop.length], usedSegs);
        if (edge) {
          parts.push(
            `C ${f(edge[1].x * W)},${f(edge[1].y * H)} ${f(edge[2].x * W)},${f(edge[2].y * H)} ${f(edge[3].x * W)},${f(edge[3].y * H)}`,
          );
        }
      }
      parts.push('Z');
    }
    if (parts.length) fillD.push(parts.join(' '));
  }

  const segParts: string[] = [];
  for (const seg of net.segments) {
    const pts = segmentControlPoints(net, seg);
    if (!pts) continue;
    segParts.push(
      `M ${f(pts[0].x * W)},${f(pts[0].y * H)} C ${f(pts[1].x * W)},${f(pts[1].y * H)} ${f(pts[2].x * W)},${f(pts[2].y * H)} ${f(pts[3].x * W)},${f(pts[3].y * H)}`,
    );
  }

  return { fillD, strokeD: segParts.join(' ') };
}
