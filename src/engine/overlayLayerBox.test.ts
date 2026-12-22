import { describe, expect, it } from 'vitest';
import { overlayLayerBox } from '../engine/overlayLayerBox';

describe('overlayLayerBox', () => {
  const WIDTH = 800;
  const HEIGHT = 600;

  it('calculates correct position for tl anchor with padding', () => {
    // padding=0.1 → inset=0.1 → scale=0.8 → contentWidth=640, contentHeight=480, contentX=80, contentY=60
    const result = overlayLayerBox({ on: true, anchor: 'tl', depth: 'front', x: 0, y: 0, scale: 1, opacity: 1 }, WIDTH, HEIGHT, 0.1);
    // tl anchor places overlay at the top-left inset position
    expect(result.cx).toBe(80);
    expect(result.cy).toBe(60);
    expect(result.w).toBeCloseTo(640, -1);
    expect(result.h).toBeCloseTo(480, -1);
  });

  it('calculates correct position for tc anchor with padding', () => {
    // tc: insetX + (W - cW)/2 = 80 + (800-640)/2 = 80 + 80 = 160
    const result = overlayLayerBox({ on: true, anchor: 'tc', depth: 'front', x: 0, y: 0, scale: 1, opacity: 1 }, WIDTH, HEIGHT, 0.1);
    expect(result.cx).toBeCloseTo(160, -1);
    expect(result.cy).toBe(60);
    expect(result.w).toBeCloseTo(640, -1);
    expect(result.h).toBeCloseTo(480, -1);
  });

  it('calculates correct position for tr anchor with padding', () => {
    // tr: insetX + (W - cW) = 80 + (800-640) = 80 + 160 = 240
    const result = overlayLayerBox({ on: true, anchor: 'tr', depth: 'front', x: 0, y: 0, scale: 1, opacity: 1 }, WIDTH, HEIGHT, 0.1);
    expect(result.cx).toBeCloseTo(240, -1);
    expect(result.cy).toBe(60);
    expect(result.w).toBeCloseTo(640, -1);
    expect(result.h).toBeCloseTo(480, -1);
  });

  it('calculates correct position for ml anchor with padding', () => {
    // ml: contentX, cy = insetY + (H - cH)/2 = 60 + (600-480)/2 = 60 + 60 = 120
    const result = overlayLayerBox({ on: true, anchor: 'ml', depth: 'front', x: 0, y: 0, scale: 1, opacity: 1 }, WIDTH, HEIGHT, 0.1);
    expect(result.cx).toBe(80);
    expect(result.cy).toBeCloseTo(120, -1);
    expect(result.w).toBeCloseTo(640, -1);
    expect(result.h).toBeCloseTo(480, -1);
  });

  it('calculates correct position for mc anchor with padding', () => {
    // mc: cx = insetX + (W - cW)/2 = 160, cy = insetY + (H - cH)/2 = 120
    const result = overlayLayerBox({ on: true, anchor: 'mc', depth: 'front', x: 0, y: 0, scale: 1, opacity: 1 }, WIDTH, HEIGHT, 0.1);
    expect(result.cx).toBeCloseTo(160, -1);
    expect(result.cy).toBeCloseTo(120, -1);
    expect(result.w).toBeCloseTo(640, -1);
    expect(result.h).toBeCloseTo(480, -1);
  });

  it('calculates correct position for bl anchor with padding', () => {
    // bl: cx = insetX = 80, cy = insetY + (H - cH) = 60 + (600-480) = 60 + 120 = 180
    const result = overlayLayerBox({ on: true, anchor: 'bl', depth: 'front', x: 0, y: 0, scale: 1, opacity: 1 }, WIDTH, HEIGHT, 0.1);
    expect(result.cx).toBe(80);
    expect(result.cy).toBeCloseTo(180, -1);
    expect(result.w).toBeCloseTo(640, -1);
    expect(result.h).toBeCloseTo(480, -1);
  });

  it('calculates correct position for br anchor with padding', () => {
    // br: cx = insetX + (W - cW) = 240, cy = insetY + (H - cH) = 180
    const result = overlayLayerBox({ on: true, anchor: 'br', depth: 'front', x: 0, y: 0, scale: 1, opacity: 1 }, WIDTH, HEIGHT, 0.1);
    expect(result.cx).toBeCloseTo(240, -1);
    expect(result.cy).toBeCloseTo(180, -1);
    expect(result.w).toBeCloseTo(640, -1);
    expect(result.h).toBeCloseTo(480, -1);
  });

  it('uses full canvas when padding is 0', () => {
    // padding=0 → inset=0 → scale=1 → contentWidth=800, contentHeight=600, contentX=0, contentY=0
    const result = overlayLayerBox({ on: true, anchor: 'tl', depth: 'front', x: 0, y: 0, scale: 1, opacity: 1 }, WIDTH, HEIGHT, 0);
    expect(result.cx).toBe(0);
    expect(result.cy).toBe(0);
    expect(result.w).toBe(WIDTH);
    expect(result.h).toBe(HEIGHT);
  });
});