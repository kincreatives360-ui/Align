import { describe, expect, it } from 'vitest';
import {
  colorOrGradientCss,
  hexToHsv,
  hsvToHex,
  interpolateHexAt,
  isGradientValue,
  normalizeGradientStops,
} from './colorMath';

describe('color-picker colorMath', () => {
  it('round-trips hex -> hsv -> hex', () => {
    const hsv = hexToHsv('#3b82f6');
    expect(hsvToHex(hsv[0], hsv[1], hsv[2])).toBe('#3b82f6');
  });

  it('normalizes gradient stops and interpolates midpoints', () => {
    const grad = { g: true as const, c1: '#000000', c2: '#ffffff', ang: 90 };
    expect(isGradientValue(grad)).toBe(true);
    const stops = normalizeGradientStops(grad);
    expect(stops).toHaveLength(2);
    expect(interpolateHexAt(stops, 0.5)).toBe('#808080');
    expect(colorOrGradientCss(grad)).toBe('linear-gradient(90deg, #000000 0%, #ffffff 100%)');
  });
});
