import { describe, expect, it } from 'vitest';
import { safeEase } from '../engine/safeEase';

describe('safeEase', () => {
  it('resolves known easing curve names to functions', () => {
    expect(typeof safeEase('linear')).toBe('function');
    expect(typeof safeEase('ease-in-out')).toBe('function');
    expect(typeof safeEase('circ-out')).toBe('function');
    expect(typeof safeEase('bounce-out')).toBe('function');
    expect(typeof safeEase('elastic-out')).toBe('function');
    expect(typeof safeEase('spring-soft')).toBe('function');
    expect(typeof safeEase('spring-bouncy')).toBe('function');
    expect(typeof safeEase('spring-wobbly')).toBe('function');
  });

  it('returns a function for unknown curve names (defaults to inOutQuint)', () => {
    const curve = safeEase('nonexistent-curve');
    expect(typeof curve).toBe('function');
    // Should return a valid function that maps 0->0 and 1->1
    expect(curve(0)).toBe(0);
    expect(curve(1)).toBe(1);
  });

  it('safeEase default maps 0->0 and 1->1', () => {
    const curve = safeEase('default');
    expect(typeof curve).toBe('function');
    expect(curve(0)).toBe(0);
    expect(curve(1)).toBe(1);
  });

  it('safeEase with known name produces correct values', () => {
    const linear = safeEase('linear');
    expect(linear(0.5)).toBe(0.5);

    const easeInOut = safeEase('ease-in-out');
    // ease-in-out should be ~0.5 at t=0.5
    expect(easeInOut(0.5)).toBeCloseTo(0.5, 2);
  });
});
