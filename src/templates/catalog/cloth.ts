import type { Template, CardPose, Env, P } from '../types';
import { TAU, rel, stripFill, wrapFade, num } from '../kit';
import { adaptReferenceControls } from '../referenceControls';
import type { ReferenceControl, ReferenceRangeControl } from '../referenceControls';

const range = (key: string, label: string, min: number, max: number, def: number, step = 0.01): ReferenceRangeControl => ({ key, label, type: 'range', min, max, step, def });
const group = (name: string): ReferenceControl => ({ group: name });
const params = (controls: ReferenceControl[]) => adaptReferenceControls(controls);

function clothFill(_P: P, E: Env) {
  const fill = stripFill(E, E.vx * 1.5 + E.w, E.w * num(_P.spacing, 0.82));
  return { m: fill.m, count: fill.m };
}

function clothLayout(i: number, P: P, E: Env): CardPose {
  const r = rel(i, E.p * E.n, E.m);
  const x = r * E.w * Math.max(0.2, num(P.spacing, 0.82));
  const breeze = 1 + num(P.breeze, 0.3) * 2;
  const drape = num(P.cloth, num(P.drape, 0.7));
  const sheen = num(P.sheen, 0.55);
  const weave = num(P.weave, 0.65);
  const phase = TAU * (E.p * breeze + i * 0.11);
  const edge = Math.max(0, 1 - Math.abs(x) / Math.max(E.vx, 0.1));
  return {
    x,
    y: Math.sin(phase + x * 0.5) * num(P.flutter, 0.35) * E.h * 0.08,
    z: -0.18 + Math.cos(phase * 0.6 + x) * drape * edge * 0.12,
    ry: Math.sin(phase + x) * drape * edge * 0.1,
    bend: Math.sin(phase * 0.8 + x * 0.9) * num(P.fold, 0.42) * 0.45,
    bendY: Math.cos(phase * 1.2 + x * 1.4) * weave * 0.16,
    b: 1 - sheen * 0.12 + Math.cos(phase + x * 0.5) * sheen * 0.14,
    o: wrapFade(r, E.m),
    glareP: E.p * (2.2 + sheen * 1.2) + r * 0.35,
  };
}

export const CLOTH_TEMPLATES: Template[] = [{
  id: 'cloth-carousel',
  name: 'Cloth Carousel',
  cat: 'carousel',
  desc: 'Posters glide in a loop with a soft drape, woven surface and moving fabric sheen.',
  n: 10,
  aspect: 0.72,
  cardH: 1.05,
  dur: 12,
  frame: '16:9',
  kind: 'cloth',
  resBoost: 1.2,
  params: params([
    group('Layout'), range('spacing', 'Poster spacing', 0.5, 1.3, 0.82),
    group('Fabric'), range('cloth', 'Drape', 0, 1.4, 0.7), range('flutter', 'Flutter', 0, 1, 0.35), range('fold', 'Fold', 0, 1, 0.42),
    range('weave', 'Weave detail', 0, 1, 0.65), range('sheen', 'Fabric sheen', 0, 1, 0.55),
    group('Motion'), range('breeze', 'Breeze', 0, 1, 0.3),
  ]),
  fill: clothFill,
  layout: clothLayout,
}];
