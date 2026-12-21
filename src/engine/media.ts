import { hexToRgb, D2R } from './math';
import type { FrameBackground } from '../state/types';

/** Background descriptor. */
export function bgDesc(style: any, phase: number): FrameBackground {
  const b = style.bg;
  const BG_MODES: Record<string, number> = {
    solid: 0, linear: 1, radial: 2, mesh: 3, aurora: 4,
    grid: 5, dots: 6, holo: 7, spotlight: 8, plasma: 9, image: 10,
    conic: 11, diamond: 12, reflected: 13,
  };
  const stopCount = Math.max(2, Math.min(4, Number(b.stopCount) || 2));
  const rawStops = Array.isArray(b.stops) ? b.stops : [];
  const stops: [number, number, number, number] = [
    rawStops[0] ?? 0,
    rawStops[1] ?? (stopCount <= 2 ? 1 : 1 / (stopCount - 1)),
    rawStops[2] ?? (stopCount <= 3 ? 1 : 2 / (stopCount - 1)),
    rawStops[3] ?? 1,
  ];
  return {
    mode: BG_MODES[b.mode] ?? 0,
    c: b.c.map(hexToRgb),
    stops,
    stopCount,
    phase,
    cycles: Math.max(1, Math.round(b.cycles || 1)),
    scale: b.scale ?? 1,
    angle: (b.angle ?? 34) * D2R,
    amt: b.amt ?? 1,
    transparent: !!b.transparent,
    image: typeof b.image === 'string' ? b.image : '',
  };
}