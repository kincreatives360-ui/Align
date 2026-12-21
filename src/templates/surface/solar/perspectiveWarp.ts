import type { UniProjOut } from './types';

let warpScratch: HTMLCanvasElement | null = null;

export function uniFaceOn(o: UniProjOut): boolean {
  if (!o.ex || !o.ey || !o.cam || o.wx === undefined || o.wy === undefined) return true;
  return (
    Math.abs(o.ex[0] - 1) < 0.002 &&
    Math.abs(o.ex[1]) < 0.002 &&
    Math.abs(o.ex[2]) < 0.002 &&
    Math.abs(o.ey[1] - 1) < 0.002 &&
    Math.abs(o.ey[0]) < 0.002 &&
    Math.abs(o.ey[2]) < 0.002
  );
}

function uniTri(
  ctx: CanvasRenderingContext2D,
  img: HTMLCanvasElement,
  s: [[number, number], [number, number], [number, number]],
  d: [[number, number], [number, number], [number, number]],
) {
  const [x0, y0] = s[0];
  const [x1, y1] = s[1];
  const [x2, y2] = s[2];
  const den = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
  if (Math.abs(den) < 1e-6) return;
  const mx = (d[0][0] + d[1][0] + d[2][0]) / 3;
  const my = (d[0][1] + d[1][1] + d[2][1]) / 3;
  const gr = (p: [number, number]): [number, number] => {
    const vx = p[0] - mx;
    const vy = p[1] - my;
    const l = Math.hypot(vx, vy) || 1;
    return [p[0] + (vx / l) * 0.7, p[1] + (vy / l) * 0.7];
  };
  const a = ((d[1][0] - d[0][0]) * (y2 - y0) - (d[2][0] - d[0][0]) * (y1 - y0)) / den;
  const c = ((d[2][0] - d[0][0]) * (x1 - x0) - (d[1][0] - d[0][0]) * (x2 - x0)) / den;
  const b = ((d[1][1] - d[0][1]) * (y2 - y0) - (d[2][1] - d[0][1]) * (y1 - y0)) / den;
  const e = ((d[2][1] - d[0][1]) * (x1 - x0) - (d[1][1] - d[0][1]) * (x2 - x0)) / den;
  const sx = Math.max(0, Math.floor(Math.min(x0, x1, x2)) - 2);
  const sy = Math.max(0, Math.floor(Math.min(y0, y1, y2)) - 2);
  const sw = Math.min(img.width, Math.ceil(Math.max(x0, x1, x2)) + 2) - sx;
  const sh = Math.min(img.height, Math.ceil(Math.max(y0, y1, y2)) + 2) - sy;
  if (sw <= 0 || sh <= 0) return;

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.beginPath();
  const g0 = gr(d[0]);
  const g1 = gr(d[1]);
  const g2 = gr(d[2]);
  ctx.moveTo(g0[0], g0[1]);
  ctx.lineTo(g1[0], g1[1]);
  ctx.lineTo(g2[0], g2[1]);
  ctx.closePath();
  ctx.clip();
  ctx.setTransform(a, b, c, e, d[0][0] - a * x0 - c * y0, d[0][1] - b * x0 - e * y0);
  ctx.drawImage(img, sx, sy, sw, sh, sx, sy, sw, sh);
  ctx.restore();
}

export function uniWarp(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  o: UniProjOut,
  hw: number,
  hh2: number,
  paint: (sc: CanvasRenderingContext2D) => void,
) {
  const C = o.cam;
  const ex = o.ex;
  const ey = o.ey;
  if (!C || !ex || !ey || o.wx === undefined || o.wy === undefined) {
    paint(ctx);
    return;
  }
  const T = ctx.getTransform();
  const cx = o.x * w;
  const cy = o.y * h;
  const ppu = h / (2 * C.th * Math.max(0.05, C.cd - o.z));
  const px = (p: [number, number]): [number, number] => [
    T.a * p[0] + T.c * p[1] + T.e,
    T.b * p[0] + T.d * p[1] + T.f,
  ];
  const at = (dx: number, dy: number): [number, number] => {
    const a = dx / ppu;
    const b = -dy / ppu;
    const X = (o.wx as number) + ex[0] * a + ey[0] * b;
    const Y = (o.wy as number) + ex[1] * a + ey[1] * b;
    const Z = o.z + ex[2] * a + ey[2] * b;
    const H = C.th * Math.max(0.05, C.cd - Z);
    return px([(0.5 + X / (2 * H * C.asp)) * w, (0.5 - Y / (2 * H)) * h]);
  };
  const q00 = at(-hw, -hh2);
  const q11 = at(hw, hh2);
  const q10 = at(hw, -hh2);
  const q01 = at(-hw, hh2);
  const qc = at(0, 0);
  const bend = Math.max(
    Math.hypot(qc[0] - (q00[0] + q11[0]) / 2, qc[1] - (q00[1] + q11[1]) / 2),
    Math.hypot(qc[0] - (q10[0] + q01[0]) / 2, qc[1] - (q10[1] + q01[1]) / 2),
  );
  const N = Math.max(1, Math.min(6, Math.ceil(Math.sqrt(bend / 0.35))));
  const src: Array<Array<[number, number]>> = [];
  const dst: Array<Array<[number, number]>> = [];
  for (let j = 0; j <= N; j++) {
    src.push([]);
    dst.push([]);
    for (let i = 0; i <= N; i++) {
      const dx = -hw + (2 * hw * i) / N;
      const dy = -hh2 + (2 * hh2 * j) / N;
      src[j].push(px([cx + dx, cy + dy]));
      dst[j].push(at(dx, dy));
    }
  }
  let x0 = 1e9;
  let y0 = 1e9;
  let x1 = -1e9;
  let y1 = -1e9;
  for (const row of src) {
    for (const p of row) {
      x0 = Math.min(x0, p[0]);
      y0 = Math.min(y0, p[1]);
      x1 = Math.max(x1, p[0]);
      y1 = Math.max(y1, p[1]);
    }
  }
  const cv = ctx.canvas;
  x0 = Math.max(0, Math.floor(x0) - 2);
  y0 = Math.max(0, Math.floor(y0) - 2);
  x1 = Math.min(cv.width, Math.ceil(x1) + 2);
  y1 = Math.min(cv.height, Math.ceil(y1) + 2);
  const bw = x1 - x0;
  const bh = y1 - y0;
  if (bw <= 0 || bh <= 0) return;

  if (!warpScratch) warpScratch = document.createElement('canvas');
  const S = warpScratch;
  if (S.width < bw || S.height < bh) {
    S.width = Math.max(S.width, bw);
    S.height = Math.max(S.height, bh);
  }
  const sc = S.getContext('2d');
  if (!sc) return;
  sc.setTransform(1, 0, 0, 1, 0, 0);
  sc.clearRect(0, 0, S.width, S.height);
  sc.setTransform(T.a, T.b, T.c, T.d, T.e - x0, T.f - y0);
  sc.save();
  paint(sc);
  sc.restore();

  for (const row of src) {
    for (const p of row) {
      p[0] -= x0;
      p[1] -= y0;
    }
  }
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      uniTri(ctx, S, [src[j][i], src[j][i + 1], src[j + 1][i]], [dst[j][i], dst[j][i + 1], dst[j + 1][i]]);
      uniTri(
        ctx,
        S,
        [src[j][i + 1], src[j + 1][i + 1], src[j + 1][i]],
        [dst[j][i + 1], dst[j + 1][i + 1], dst[j + 1][i]],
      );
    }
  }
}
