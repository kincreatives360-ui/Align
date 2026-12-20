import { paintPlaceholder } from './placeholder';
import { describe, it, expect, beforeEach, vi } from 'vitest';

describe('paintPlaceholder', () => {
  let canvas: HTMLCanvasElement;

  const mockContext = (target: HTMLCanvasElement) => {
    const gradient = { addColorStop: vi.fn() };
    const context = {
      createLinearGradient: vi.fn(() => gradient),
      fillRect: vi.fn(),
      fillText: vi.fn(),
    };
    vi.spyOn(target, 'getContext').mockReturnValue(context as unknown as CanvasRenderingContext2D);
    return { context, gradient };
  };

  beforeEach(() => {
    canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
  });

  it('draws a numbered gradient on the canvas', () => {
    const { context, gradient } = mockContext(canvas);

    paintPlaceholder(canvas, 0);

    expect(context.createLinearGradient).toHaveBeenCalledWith(0, 0, 256, 256);
    expect(gradient.addColorStop).toHaveBeenCalledTimes(2);
    expect(context.fillRect).toHaveBeenCalledWith(0, 0, 256, 256);
    expect(context.fillText).toHaveBeenCalledWith('1', 128, 128);
  });

  it('produces different hues for different indices', () => {
    const c1 = document.createElement('canvas');
    c1.width = 64;
    c1.height = 64;
    const c2 = document.createElement('canvas');
    c2.width = 64;
    c2.height = 64;
    const first = mockContext(c1);
    const second = mockContext(c2);

    paintPlaceholder(c1, 0);
    paintPlaceholder(c2, 5);

    expect(first.gradient.addColorStop.mock.calls[0][1]).not.toBe(second.gradient.addColorStop.mock.calls[0][1]);
  });

  it('handles different canvas sizes', () => {
    const small = document.createElement('canvas');
    small.width = 32;
    small.height = 32;

    const large = document.createElement('canvas');
    large.width = 512;
    large.height = 512;
    const smallContext = mockContext(small).context;
    const largeContext = mockContext(large).context;

    paintPlaceholder(small, 0);
    paintPlaceholder(large, 0);

    expect(smallContext.fillRect).toHaveBeenCalledWith(0, 0, 32, 32);
    expect(largeContext.fillRect).toHaveBeenCalledWith(0, 0, 512, 512);
  });

  it('wraps hue correctly for high indices', () => {
    const c1 = document.createElement('canvas');
    c1.width = 64;
    c1.height = 64;
    const c2 = document.createElement('canvas');
    c2.width = 64;
    c2.height = 64;
    const first = mockContext(c1);
    const second = mockContext(c2);

    // Index 360/47 ≈ 7.66, so index 8 should wrap similarly to index 0
    paintPlaceholder(c1, 0);
    paintPlaceholder(c2, 8);

    // Index 0: hue = 210; index 8 wraps to hue = 226.
    expect(first.gradient.addColorStop.mock.calls[0][1]).toContain('210');
    expect(second.gradient.addColorStop.mock.calls[0][1]).toContain('226');
  });
});
