import type { CardPose, Env, P } from '../types';

const TAU = Math.PI * 2;
const num = (p: P, key: string, fallback: number) => {
  const value = Number(p[key]);
  return Number.isFinite(value) ? value : fallback;
};
const mod = (value: number, count: number) => ((value % count) + count) % count;
const cardSize = (p: P) => Math.max(1, num(p, 'size', 100));
const profileGap = (family: MovoFamily, p: P, fallback: number) => {
  const raw = num(p, 'gap', fallback);
  if (family === 'orbit') return raw / 100;
  if (family === 'frames') return raw > 2 ? raw / cardSize(p) : raw; // MOVO reports frame gaps in px.
  if (family === 'sliders' || family === 'showcase' || family === 'stickers') {
    return Math.abs(raw) > 2 ? raw / 100 : raw;
  }
  return raw / cardSize(p);
};
const profileEuler = (pose: CardPose, p: P): CardPose => {
  const rx = num(p, 'x', 0) * Math.PI / 180;
  const ry = num(p, 'y', 0) * Math.PI / 180;
  const rz = num(p, 'z', 0) * Math.PI / 180;
  if (!rx && !ry && !rz) return pose;
  let { x = 0, y = 0, z = 0 } = pose;
  // Apply the measured profile orientation to the plane and to each card.
  [y, z] = [y * Math.cos(rx) - z * Math.sin(rx), y * Math.sin(rx) + z * Math.cos(rx)];
  [x, z] = [x * Math.cos(ry) + z * Math.sin(ry), -x * Math.sin(ry) + z * Math.cos(ry)];
  [x, y] = [x * Math.cos(rz) - y * Math.sin(rz), x * Math.sin(rz) + y * Math.cos(rz)];
  return { ...pose, x, y, z, rx: (pose.rx ?? 0) + rx, ry: (pose.ry ?? 0) + ry, rz: (pose.rz ?? 0) + rz };
};

export type MovoFamily =
  | 'frames' | 'orbit' | 'paper' | 'showcase' | 'sliders' | 'sphere'
  | 'spinner' | 'stack' | 'stickers' | 'twist' | 'wheel';

/** Deterministic clean-room layout functions. Values and poses are parameterized per catalog entry. */
export function movoLayout(family: MovoFamily, variant: string) {
  const variantNo = Number(variant.match(/(\d+)$/)?.[1] ?? 1);
  return (i: number, p: P, e: Env): CardPose => {
    const n = Math.max(1, e.m || e.n);
    const phase = e.p;
    const w = e.w;
    const h = e.h;
    const centered = i - (n - 1) / 2;
    const seed = variantNo * 13.17;

    if (family === 'frames') {
      if (variant.startsWith('ticker')) {
        const horizontal = String(p.axis ?? 'vertical') === 'horizontal';
        const gap = profileGap(family, p, 0.18);
        const step = (horizontal ? w : h) * (1 + gap);
        const travel = phase * n * step;
        const cross = (i % 2) * (horizontal ? h : w) * 0.76;
        return horizontal
          ? { x: centered * step - travel, y: cross, z: -Math.abs(centered) * 0.015, rz: (i % 2 ? -1 : 1) * 0.03 }
          : { x: cross, y: -centered * step + travel, z: -Math.abs(centered) * 0.015, rz: (i % 2 ? -1 : 1) * 0.03 };
      }
      if (variant.startsWith('zoom')) {
        const a = i / n * TAU + phase * TAU;
        const radius = 0.35 + mod(i, 5) * 0.11;
        const pulse = 0.85 + 0.25 * Math.cos(phase * TAU);
        return { x: Math.cos(a) * radius, y: Math.sin(a) * radius, z: 0.2 - mod(i, 5) * 0.13, s: pulse, rz: a + Math.PI / 2 };
      }
      const columns = Math.max(2, num(p, 'columns', variant.startsWith('perspective') ? 9 : 6));
      const rows = Math.max(Math.ceil(n / columns), Math.round(num(p, 'rows', 1)));
      const col = i % columns;
      const row = Math.floor(i / columns);
      const gx = col - (columns - 1) / 2;
      const gy = row - (rows - 1) / 2;
      const gap = profileGap(family, p, 0.16);
      const curve = variant.startsWith('organic') ? num(p, 'curvature', 0.2) : 0.025 * variantNo;
      const wave = Math.sin((gx + gy) * 0.6 + phase * TAU) * (variant.startsWith('organic') ? 0.16 : 0.035);
      const twist = variant.startsWith('perspective') ? -0.08 : 0;
      const x = gx * w * (1 + gap) + Math.sin(phase * TAU) * 0.6;
      const y = -gy * h * (1 + gap) + Math.cos(phase * TAU) * 0.35;
      const pose: CardPose = {
        x, y: y + wave, z: -curve * (gx * gx + gy * gy),
        rx: gy * twist + wave * 0.24,
        ry: -gx * twist - curve * gx * 0.12,
        rz: wave * 0.1,
        bend: variant.startsWith('organic') ? curve * (0.5 + Math.sin(phase * TAU)) : undefined,
      };
      return variant.startsWith('perspective') ? profileEuler(pose, p) : pose;
    }

    if (family === 'orbit') {
      const carousel = variant.startsWith('carousel');
      const bloom = variant.startsWith('bloom');
      const angle = TAU * (i / n + phase);
      const diameter = num(p, 'diameter', 0);
      const gap = profileGap(family, p, carousel ? 1.1 : 0.35);
      const renderedCardWidth = e.w * 0.38;
      const radius = diameter > 0
        ? (diameter / cardSize(p)) * e.h * 0.5
        : (n * renderedCardWidth * (1 + gap)) / TAU;
      const petals = 1 + (variantNo % 4);
      const r = bloom ? radius * (0.55 + 0.45 * Math.cos(petals * angle)) : radius;
      const y = carousel ? Math.sin(angle) * h * 0.15 : Math.sin(angle) * radius * 0.62;
      const fade = Math.max(0, Math.min(1, (num(p, 'fadeAmount', 30) / 100) * Math.max(0, (1 - Math.cos(angle)) / 2)));
      const solidFade = String(p.fadeMode ?? 'alpha') === 'solid';
      const pose: CardPose = {
        x: Math.sin(angle) * r,
        y: carousel ? y : Math.cos(angle) * radius * 0.62,
        z: Math.cos(angle) * r - r,
        rx: bloom ? Math.cos(angle) * 0.12 : 0,
        ry: carousel ? -Math.sin(angle) * 0.35 : angle + Math.PI,
        rz: num(p, 'rotation', 0) * Math.PI / 180,
        o: solidFade ? 1 : Math.max(0.12, 1 - fade),
        b: solidFade ? 1 - fade : 1,
        s: 0.38 * (0.88 + 0.12 * (1 + Math.cos(angle)) / 2),
      };
      return profileEuler(pose, p);
    }

    if (family === 'paper') {
      const carousel = variant.startsWith('paper-carousel');
      if (carousel) {
        const progress = phase * n;
        const delta = mod(i - progress + n / 2, n) - n / 2;
        const rank = Math.abs(delta);
        const visible = Math.max(1, num(p, 'visible', 5));
        const gap = num(p, 'gap', 15) / 100;
        const stride = w * (0.28 + gap * 0.4);
        const hidden = rank > (visible - 1) / 2;
        const pose = {
          x: delta * stride,
          y: -rank * rank * h * 0.035,
          z: -rank * 0.2,
          rz: num(p, 'rotation', 0) * Math.PI / 180 + delta * num(p, 'roll', 0) * 0.02,
          ry: -Math.sign(delta) * Math.min(0.5, num(p, 'tilt', 1) * 0.12),
          s: Math.max(0.72, 1 - rank * 0.06),
          o: hidden ? 0 : Math.max(0.15, 1 - rank * 0.15),
          blur: Math.min(1, rank * 0.32 * num(p, 'blur', 30) / 30),
          crumple: num(p, 'crumple', 0.2),
          crSeed: Math.floor(seed + i),
        };
        return profileEuler(pose, p);
      }
      const angle = TAU * (i / n + phase);
      const active = mod(Math.floor(phase * n), n);
      const delta = mod(i - active + n / 2, n) - n / 2;
      return {
        x: Math.sin(angle) * 0.08,
        y: 0,
        z: 0,
        ry: 0,
        rz: (i % 2 ? 1 : -1) * 0.02,
        s: Math.max(0.04, 1 - Math.abs(delta) * 0.5),
        o: Math.max(0, 1 - Math.abs(delta) * 0.8),
        crumple: num(p, 'crumple', 0.9),
        crSeed: Math.floor(seed + i),
      };
    }

    if (family === 'showcase') {
      const gap = profileGap(family, p, 1.34);
      const stride = Math.max(w, h) * gap * 0.46;
      const travel = phase * stride * n;
      const theta = num(p, 'angle', -51) * Math.PI / 180;
      const d = centered * stride - travel;
      return {
        x: d * Math.cos(theta), y: d * Math.sin(theta), z: -Math.abs(centered) * 0.06,
        rz: theta * 0.22 + Math.sin(phase * TAU) * 0.04,
        ry: Math.sign(centered) * -0.13,
        blur: Math.min(1, Math.abs(centered) / Math.max(1, n / 2)) * Math.min(1, num(p, 'blur', 100) / 100),
      };
    }

    if (family === 'sliders') {
      const gap = profileGap(family, p, 0.11);
      const stride = w * (1 + gap);
      const center = centered - phase * n;
      const focus = Math.exp(-Math.abs(center) * (variant.startsWith('scale') ? 0.56 : 0.38));
      const focusAlignment = String(p.focusAlignment ?? 'center');
      const focusPoint = focusAlignment === 'start' ? -1 : focusAlignment === 'end' ? 1 : 0;
      const focusDistance = Math.abs(center - focusPoint);
      const focusedScale = Boolean(p.focus)
        ? Math.max(0.08, 1 - focusDistance * num(p, 'contrast', 50) / 100)
        : 1;
      const isolated = Boolean(p.focus) && String(p.isolation ?? 'off') === 'on';
      const align = String(p.align ?? 'center');
      const offset = align === 'start' ? (n - 1) * 0.5 : align === 'end' ? -(n - 1) * 0.5 : 0;
      return {
        x: (center + offset) * stride,
        z: -Math.abs(center) * 0.12,
        y: -Math.abs(center) * 0.035,
        s: (variant.startsWith('scale') ? 0.62 + focus * 0.5 : 1) * focusedScale,
        ry: Math.sign(center) * -0.08,
        o: isolated && focusDistance > 0.5 ? 0 : Math.max(0.15, 1 - Math.abs(center) * 0.12),
      };
    }

    if (family === 'sphere') {
      const ga = Math.PI * (3 - Math.sqrt(5));
      const y = 1 - (i / Math.max(1, n - 1)) * 2;
      const ring = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = ga * i + phase * TAU;
      const radius = num(p, 'diameter', variant.startsWith('generative') ? 700 : 420) / 320;
      const x = Math.cos(theta) * ring * radius;
      const z = Math.sin(theta) * ring * radius;
      const tilt = variant.startsWith('brace') ? Math.sin(theta * 2) * 0.5 : 0;
      return {
        x, y: y * radius, z: z - radius,
        rx: Math.atan2(y, ring || 1e-6) + tilt,
        ry: -theta + Math.PI,
        s: variant.startsWith('generative') ? 0.42 + 0.12 * e.rnd(i, 2) : 0.78,
        o: 1,
      };
    }

    if (family === 'spinner') {
      const spinAxisVertical = String(p.axis ?? 'vertical') === 'vertical';
      const angle = TAU * (i / n + phase) + num(p, 'rotation', 0) * Math.PI / 180;
      const radius = num(p, 'diameter', num(p, 'radius', 0.7) * 100) / 100;
      const hinge = num(p, 'hinge', 0) > 0;
      const hingeAngle = hinge ? num(p, 'hinge', 45) * Math.PI / 180 : 0.22;
      const fade = Math.max(0, Math.min(1, num(p, 'fadeAmount', 0) / 100));
      const x = spinAxisVertical ? Math.sin(angle) * radius : Math.sin(angle) * w * 0.08;
      const y = spinAxisVertical ? Math.cos(angle) * h * 0.08 : Math.sin(angle) * radius;
      return profileEuler({
        x, y, z: Math.cos(angle) * radius - radius,
        rx: spinAxisVertical ? 0 : Math.cos(angle) * hingeAngle,
        ry: spinAxisVertical ? Math.cos(angle) * hingeAngle : -Math.sin(angle) * 0.08,
        rz: spinAxisVertical ? -Math.sin(angle) * 0.08 : 0,
        o: Math.max(0.18, 1 - fade * (1 - Math.cos(angle)) * 0.5),
        blur: Math.min(1, Math.max(0, 1 - Math.cos(angle)) * 0.42),
      }, p);
    }

    if (family === 'stack') {
      const active = mod(Math.floor(phase * n), n);
      const delta = mod(i - active + n / 2, n) - n / 2;
      const visible = Math.max(1, num(p, 'visible', 3));
      const rank = Math.abs(delta);
      const hidden = rank > visible;
      if (variant.startsWith('arc')) {
        const spread = num(p, 'spread', 30) * Math.PI / 180;
        const direction = num(p, 'direction', 40) * Math.PI / 180;
        const angle = direction + (delta / Math.max(1, n - 1)) * spread;
        const radius = w * (1 + num(p, 'gap', 10) / 100);
        const amplitude = num(p, 'amplitude', 95) / 100;
        return profileEuler({
          x: Math.sin(angle) * radius * amplitude,
          y: (Math.cos(angle) - 1) * radius * amplitude,
          z: -rank * 0.08,
          rz: angle - direction,
          s: Math.max(0.12, 1 - rank * 0.08),
          o: hidden ? 0 : 1,
        }, p);
      }
      if (variant.startsWith('radial')) {
        const spread = num(p, 'spread', 120) * Math.PI / 180;
        const direction = num(p, 'direction', 0) * Math.PI / 180;
        const angle = direction + TAU * (i / n) * (spread / TAU);
        const radius = w * (1 + num(p, 'gap', 10) / 100);
        return profileEuler({
          x: Math.sin(angle) * radius,
          y: Math.cos(angle) * radius,
          z: -rank * 0.02,
          rz: angle,
          s: 1,
          o: hidden ? 0 : 1,
        }, p);
      }
      const gap = num(p, 'gap', 0) / 100;
      const horizontal = num(p, 'horizontal', 0) / 100;
      const vertical = num(p, 'vertical', variant.startsWith('stairs') ? 22 : 15) / 100;
      const angle = variant.startsWith('stairs') ? num(p, 'spread', -52) * Math.PI / 180 * delta / Math.max(1, n - 1) : 0.045 * delta;
      const stairsOffset = variant.startsWith('stairs') ? Math.sign(delta) * gap * w : 0;
      return profileEuler({
        x: delta * horizontal * w + stairsOffset,
        y: -delta * vertical * h,
        z: -rank * 0.16,
        rz: angle,
        ry: delta * 0.035,
        s: Math.max(0.12, 1 - rank * 0.08),
        o: hidden ? 0 : 1,
      }, p);
    }

    if (family === 'stickers') {
      const spread = num(p, 'spread', 0.84) > 2 ? num(p, 'spread', 0.84) / 100 : num(p, 'spread', 0.84);
      const curl = num(p, 'curl', 0.15) > 2 ? num(p, 'curl', 0.15) / 100 : num(p, 'curl', 0.15);
      const x0 = (e.rnd(i, 1 + seed) - 0.5) * spread * e.vx * 1.5;
      const y0 = (e.rnd(i, 2 + seed) - 0.5) * spread * e.vy * 1.5;
      const angle = num(p, 'roll', 90) * Math.PI / 180 + (e.rnd(i, 4 + seed) - 0.5) * 0.65;
      const flip = Math.cos(TAU * phase + i * 0.31) < -0.88;
      return {
        x: x0 + Math.sin(phase * TAU + i) * 0.025,
        y: y0 + Math.cos(phase * TAU + i * 0.7) * 0.025,
        z: e.rnd(i, 5 + seed) * 0.3,
        rz: angle,
        ry: flip ? Math.PI : 0,
        bend: curl * (0.7 + 0.3 * Math.sin(phase * TAU + i)),
      };
    }

    if (family === 'twist') {
      const horizontal = String(p.axis ?? 'vertical') === 'horizontal';
      const depth = centered * 0.15;
      const flex = num(p, 'flex', 100) / 100;
      const twist = TAU * phase + centered * 0.34 * flex + num(p, 'angle', 0) * Math.PI / 180;
      const along = centered * (horizontal ? w : h) * 0.42 * (1 + num(p, 'gap', 0) / 100);
      return profileEuler({
        x: horizontal ? along : Math.sin(twist) * 0.26,
        y: horizontal ? Math.sin(twist) * 0.26 : along,
        z: Math.cos(twist) * 0.24 - Math.abs(depth),
        rx: horizontal ? Math.cos(twist) * 0.12 : 0,
        ry: horizontal ? 0 : twist,
        rz: Math.sin(twist) * 0.08,
      }, p);
    }

    // Wheel: curved card row rotating around a shallow horizontal arc.
    const radius = num(p, 'diameter', 2500) / 1500;
    const angle = (centered / Math.max(1, n - 1)) * Math.PI * 0.82 + phase * TAU;
    const axis = num(p, 'axis', 0) * Math.PI / 180;
    const ellipticity = num(p, 'ellipticity', 0.35);
    const baseX = Math.sin(angle) * radius;
    const baseY = (Math.cos(angle) - 1) * radius * ellipticity;
    const x = baseX * Math.cos(axis) - baseY * Math.sin(axis);
    const y = baseX * Math.sin(axis) + baseY * Math.cos(axis);
    const radial = String(p.face ?? 'radial') === 'radial';
    return {
      x,
      y,
      z: Math.cos(angle) * radius - radius,
      ry: radial ? -angle : 0,
      rx: Math.sin(angle) * 0.06,
    };
  };
}
