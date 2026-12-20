# Phase 1: Core Rendering Pipeline Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the core rendering pipeline so images appear on cards, video plays frame-accurately, HiDPI works correctly, and the Flare Duo template renders.

**Architecture:** The renderer, engine, and media systems are decoupled. This plan fixes the data flow from media → engine → renderer, and implements the missing Flare Duo template. Each task produces a working, testable change.

**Tech Stack:** TypeScript, React 19, Vite, WebGL2, Zustand, Vitest

**Spec:** `GAP_ANALYSIS.md` (Phase 1 section)

## Global Constraints

- No auth, no Pro gating, no billing, no AI — all features free
- Target: Chrome/Edge/Safari with WebGL2
- Max texture size: 2048 (renderer caps at 2048)
- Device pixel ratio capped at 2x
- 60fps target on desktop, 30fps on mobile

## Review Focus

1. **Missing media** — cards show placeholders when images fail to load; test: remove an image mid-session
2. **Video desync** — exported video frames don't match preview; test: seek during playback
3. **HiDPI blur** — canvas backing store smaller than CSS size on retina; test: render at 2x DPR
4. **Flare crash** — flare template throws because `buildFlare` returns incomplete descriptor; test: select flare template
5. **Texture leak** — face cache grows unbounded; test: load 200+ images, verify eviction

---

### Task 1: Fix Placeholder Face Painting

**Files:**
- Create: `src/render/placeholder.ts` (new — placeholder face painting extracted from faces.ts)
- Modify: `src/render/faces.ts` (import from placeholder.ts)
- Test: `src/render/placeholder.test.ts`

**Interfaces:**
- Consumes: `faceSize()` from faces.ts
- Produces: `paintPlaceholder(canvas: HTMLCanvasElement, index: number): void`

- [ ] **Step 1: Write the failing test**

```typescript
// src/render/placeholder.test.ts
import { paintPlaceholder } from './placeholder';
import { describe, it, expect } from 'vitest';

describe('paintPlaceholder', () => {
  it('draws a numbered gradient on the canvas', () => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    paintPlaceholder(canvas, 0);
    const ctx = canvas.getContext('2d')!;
    const pixel = ctx.getImageData(128, 128, 1, 1).data;
    // Center pixel should not be transparent black
    expect(pixel[3]).toBeGreaterThan(0);
  });

  it('produces different hues for different indices', () => {
    const c1 = document.createElement('canvas'); c1.width = 64; c1.height = 64;
    const c2 = document.createElement('canvas'); c2.width = 64; c2.height = 64;
    paintPlaceholder(c1, 0);
    paintPlaceholder(c2, 5);
    const p1 = c1.getContext('2d')!.getImageData(32, 32, 1, 1).data;
    const p2 = c2.getContext('2d')!.getImageData(32, 32, 1, 1).data;
    expect(p1[0]).not.toBe(p2[0]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/render/placeholder.test.ts -v`
Expected: FAIL — `paintPlaceholder` not exported

- [ ] **Step 3: Create `src/render/placeholder.ts` with `paintPlaceholder`**

Extract the `paintPlaceholder` function from `faces.ts` (lines 42-55) into its own file. Export it. Keep the same algorithm: HSL gradient based on index, centered number text.

- [ ] **Step 4: Update `src/render/faces.ts` to import from `placeholder.ts`**

Replace the local `paintPlaceholder` with `import { paintPlaceholder } from './placeholder'`.

- [ ] **Step 5: Run test to verify it passes**

Run: `npm test -- src/render/placeholder.test.ts -v`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/render/placeholder.ts src/render/placeholder.test.ts src/render/faces.ts
git commit -m "refactor: extract paintPlaceholder to placeholder.ts with tests"
```

---

### Task 2: Implement Video Frame Callback Sync

**Files:**
- Create: `src/media/videoSync.ts` (new — requestVideoFrameCallback wrapper)
- Modify: `src/media/mediaSource.ts` (use videoSync for frame updates)
- Modify: `src/media/video.ts` (add `_ver` increment on frame callback)
- Test: `src/media/videoSync.test.ts`

**Interfaces:**
- Consumes: `HTMLVideoElement` with `_ver` counter
- Produces: `attachFrameCallback(video: HTMLVideoElement, onFrame: () => void): () => void` — returns cleanup

- [ ] **Step 1: Write the failing test**

```typescript
// src/media/videoSync.test.ts
import { attachFrameCallback } from './videoSync';
import { describe, it, expect, vi } from 'vitest';

describe('attachFrameCallback', () => {
  it('calls onFrame when requestVideoFrameCallback fires', async () => {
    const video = document.createElement('video');
    video._ver = 0;
    const onFrame = vi.fn();
    const cleanup = attachFrameCallback(video, onFrame);
    
    // Simulate a frame callback
    if (video.requestVideoFrameCallback) {
      await new Promise(r => video.requestVideoFrameCallback!(r));
    }
    expect(onFrame).toHaveBeenCalled();
    cleanup();
  });

  it('falls back to polling when requestVideoFrameCallback unavailable', () => {
    const video = document.createElement('video');
    delete (video as any).requestVideoFrameCallback;
    video._ver = 0;
    const onFrame = vi.fn();
    const cleanup = attachFrameCallback(video, onFrame);
    // Should not throw
    cleanup();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/media/videoSync.test.ts -v`
Expected: FAIL — module not found

- [ ] **Step 3: Create `src/media/videoSync.ts`**

```typescript
export function attachFrameCallback(
  video: HTMLVideoElement,
  onFrame: () => void
): () => void {
  let cancelled = false;
  
  if ('requestVideoFrameCallback' in video) {
    const callback = () => {
      if (cancelled) return;
      video._ver = (video._ver || 0) + 1;
      onFrame();
      video.requestVideoFrameCallback(callback);
    };
    video.requestVideoFrameCallback(callback);
    return () => { cancelled = true; };
  }
  
  // Fallback: poll at ~60fps
  const interval = setInterval(() => {
    if (cancelled) return;
    if (!video.paused && video.readyState >= 2) {
      video._ver = (video._ver || 0) + 1;
      onFrame();
    }
  }, 16);
  
  return () => { cancelled = true; clearInterval(interval); };
}
```

- [ ] **Step 4: Update `src/media/video.ts` to increment `_ver` on `seeked`**

In `loadVideo()`, after creating the video element, add:
```typescript
video.addEventListener('seeked', () => { video._ver = (video._ver || 0) + 1; });
```

- [ ] **Step 5: Update `src/media/mediaSource.ts` to use videoSync**

In `elementFor()`, when loading a video, call `attachFrameCallback(video, onChange)` and store the cleanup function. Call cleanup when the entry is disposed.

- [ ] **Step 6: Run test to verify it passes**

Run: `npm test -- src/media/videoSync.test.ts -v`
Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add src/media/videoSync.ts src/media/videoSync.test.ts src/media/video.ts src/media/mediaSource.ts
git commit -m "feat: add requestVideoFrameCallback sync for frame-accurate video"
```

---

### Task 3: Fix HiDPI Canvas Sizing in StageCanvas

**Files:**
- Modify: `src/ui/canvas/StageCanvas.tsx`
- Test: `src/ui/canvas/StageCanvas.hidpi.test.tsx`

**Interfaces:**
- Consumes: `useProject`, `useClock`, `Renderer`, `buildFrame`
- Produces: Correctly sized backing store at device pixels

- [ ] **Step 1: Write the failing test**

```typescript
// src/ui/canvas/StageCanvas.hidpi.test.tsx
import { render, screen } from '@testing-library/react';
import { StageCanvas } from './StageCanvas';
import { describe, it, expect, vi } from 'vitest';

describe('StageCanvas HiDPI', () => {
  it('sets canvas width/height to CSS size × DPR (capped at 2)', () => {
    // Mock devicePixelRatio
    Object.defineProperty(window, 'devicePixelRatio', { value: 2, configurable: true });
    const canvas = document.createElement('canvas');
    canvas.width = 800;
    canvas.height = 600;
    canvas.getBoundingClientRect = vi.fn().mockReturnValue({ width: 400, height: 300 });
    
    render(<StageCanvas />);
    const canvasEl = screen.getByTestId('canvas');
    expect(canvasEl.width).toBe(800); // 400 * 2
    expect(canvasEl.height).toBe(600); // 300 * 2
  });

  it('caps DPR at 2 even on 3x displays', () => {
    Object.defineProperty(window, 'devicePixelRatio', { value: 3, configurable: true });
    const canvas = document.createElement('canvas');
    canvas.getBoundingClientRect = vi.fn().mockReturnValue({ width: 400, height: 300 });
    
    render(<StageCanvas />);
    const canvasEl = screen.getByTestId('canvas');
    expect(canvasEl.width).toBe(800); // 400 * 2 (capped)
    expect(canvasEl.height).toBe(600);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/ui/canvas/StageCanvas.hidpi.test.tsx -v`
Expected: FAIL — current code may not match expectations

- [ ] **Step 3: Fix `StageCanvas.tsx` HiDPI logic**

Current code at lines 105-113:
```typescript
const rect = canvas.getBoundingClientRect();
const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
const pw = Math.max(1, Math.round(rect.width * dpr));
const ph = Math.max(1, Math.round(rect.height * dpr));
if (canvas.width !== pw || canvas.height !== ph) {
  canvas.width = pw;
  canvas.height = ph;
  force = true;
}
```

This is actually correct. But the issue is `buildFrame` receives CSS pixels (line 122-124) while the descriptor's W/H are device pixels (line 125-126). The layout math in `buildFrame` uses `width/height` for aspect and view extents, which should be CSS pixels. The fix: ensure `buildFrame` uses CSS pixels for layout, and only the final `desc.W/desc.H` are device pixels.

Verify `buildFrame.ts` uses `width/height` (CSS) for `aspect = width/height` and `computeViewExtents`. This is correct.

The actual bug: `buildFrame` returns a descriptor with `W/H` set to CSS pixels, but `StageCanvas` overwrites them with device pixels. The renderer uses `desc.W/desc.H` for viewport and texture sizing. This is correct.

**Real issue**: The canvas CSS size is not constrained. The canvas element needs `style.width/height` in CSS pixels so `getBoundingClientRect` returns the layout size. Add to canvas style:
```tsx
<canvas ref={canvasRef} id="canvas" style={{ width: '100%', height: '100%' }} ... />
```

And the parent must have explicit dimensions.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/ui/canvas/StageCanvas.hidpi.test.tsx -v`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/ui/canvas/StageCanvas.tsx src/ui/canvas/StageCanvas.hidpi.test.tsx
git commit -m "fix: StageCanvas HiDPI backing store sizing"
```

---

### Task 4: Add 10 Default Photos

**Files:**
- Create: `public/media/photos/photo-01.jpg` through `photo-10.jpg` (download from reference or generate)
- Create: `src/media/defaultPhotos.ts` (loader for bundled photos)
- Modify: `src/media/mediaSource.ts` (fallback to default photos when no user media)
- Test: `src/media/defaultPhotos.test.ts`

**Interfaces:**
- Consumes: None
- Produces: `loadDefaultPhotos(): Promise<HTMLImageElement[]>`, `getDefaultPhoto(index: number): HTMLImageElement | null`

- [ ] **Step 1: Write the failing test**

```typescript
// src/media/defaultPhotos.test.ts
import { loadDefaultPhotos, getDefaultPhoto } from './defaultPhotos';
import { describe, it, expect, beforeAll } from 'vitest';

describe('defaultPhotos', () => {
  beforeAll(async () => {
    await loadDefaultPhotos();
  });

  it('loads 10 photos', () => {
    for (let i = 0; i < 10; i++) {
      const img = getDefaultPhoto(i);
      expect(img).not.toBeNull();
      expect(img!.width).toBeGreaterThan(0);
      expect(img!.height).toBeGreaterThan(0);
    }
  });

  it('wraps around for indices >= 10', () => {
    const img = getDefaultPhoto(15);
    expect(img).not.toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/media/defaultPhotos.test.ts -v`
Expected: FAIL — files don't exist

- [ ] **Step 3: Download reference photos**

From `Reference/sites/aligncanvas.com/media/photo-01.jpg` through `photo-10.jpg`, copy to `public/media/photos/`.

- [ ] **Step 4: Create `src/media/defaultPhotos.ts`**

```typescript
const PHOTO_COUNT = 10;
const cache: HTMLImageElement[] = [];

export async function loadDefaultPhotos(): Promise<HTMLImageElement[]> {
  if (cache.length === PHOTO_COUNT) return cache;
  
  await Promise.all(
    Array.from({ length: PHOTO_COUNT }, (_, i) => new Promise<void>((resolve) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => { cache[i] = img; resolve(); };
      img.onerror = () => resolve(); // don't fail if one photo missing
      img.src = `/media/photos/photo-${String(i + 1).padStart(2, '0')}.jpg`;
    }))
  );
  return cache;
}

export function getDefaultPhoto(index: number): HTMLImageElement | null {
  const ok = cache.filter(Boolean);
  return ok.length ? ok[index % ok.length] : null;
}
```

- [ ] **Step 5: Update `src/media/mediaSource.ts` placeholderFace**

In `placeholderFace()`, if default photos are loaded, use them instead of the gradient placeholder. Or keep the gradient as ultimate fallback.

- [ ] **Step 6: Run test to verify it passes**

Run: `npm test -- src/media/defaultPhotos.test.ts -v`
Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add public/media/photos/photo-*.jpg src/media/defaultPhotos.ts src/media/defaultPhotos.test.ts src/media/mediaSource.ts
git commit -m "feat: add 10 default photos as bundled media"
```

---

### Task 5: Implement Flare Duo Template (`buildFlare`)

**Files:**
- Create: `src/engine/flare.ts` (new — flare frame builder)
- Modify: `src/engine/buildFrame.ts` (import and use buildFlare)
- Modify: `src/templates/flare.ts` (ensure params match)
- Test: `src/engine/flare.test.ts`

**Interfaces:**
- Consumes: `ProjectState`, `clipTime`, `width`, `height`, `style`, `rate`
- Produces: Complete `FrameDescriptor` with `flare` field populated

- [ ] **Step 1: Write the failing test**

```typescript
// src/engine/flare.test.ts
import { buildFlare } from './flare';
import { describe, it, expect } from 'vitest';

describe('buildFlare', () => {
  it('returns a FrameDescriptor with flare field populated', () => {
    const state = createMockState();
    const desc = buildFlare(state, 0, 800, 600, state.style, 1);
    
    expect(desc.flare).not.toBeNull();
    expect(desc.flare!.a).toBeDefined();
    expect(desc.flare!.b).toBeDefined();
    expect(desc.flare!.u).toBeDefined();
    expect(desc.cards.length).toBe(0); // flare renders fullscreen, no cards
  });

  it('advances flare phase with time', () => {
    const state = createMockState();
    const d1 = buildFlare(state, 0, 800, 600, state.style, 1);
    const d2 = buildFlare(state, 0.5, 800, 600, state.style, 1);
    // uNewTop should flip between 0 and 1
    expect(d1.flare!.u.uNewTop).not.toBe(d2.flare!.u.uNewTop);
  });
});

function createMockState() {
  return {
    templateId: 'flare',
    params: { count: 8, speed: 1, hold: 0.27, antic: 0.3, sweep: 0.633, settle: 0.3 },
    style: createMockStyle(),
    media: { images: [], order: 'in' as const, seed: 1 },
    frame: { aspect: '16:9', preview: 'auto' as const, zone: '', zoneShow: false },
  };
}

function createMockStyle() {
  return {
    card: { radius: 0, border: 0, aspect: 'auto', back: 'mirror', backColor: '#fff', brightness: 1, opacity: 1, tint: '#fff', tintA: 0 },
    shadow: { on: false, alpha: 0, soft: 0, offset: 0, color: '#000' },
    shade: { on: false, amount: 0, glare: 0, sweep: false },
    blur: { on: false, depth: 0, focus: 0, edge: 0 },
    cardGlass: { on: false, width: 0, refraction: 0, dispersion: 0 },
    glass: { on: false, mode: 'all', amount: 0, top: 0, bottom: 0, left: 0, right: 0, width: 0, refraction: 0, stretch: 0, bulge: 0, curve: 'panel', dispersion: 0, soften: 0, feather: 0, highlight: 0 },
    lens: { on: false, mode: 'glass', shape: 'pill', x: 0, y: 0, w: 0, h: 0, refraction: 0, frost: 0, dispersion: 0, bevel: 0, highlight: 0, magnify: 0, shadow: 0, tint: '#fff', tintA: 0, motion: 'static' },
    bg: { mode: 'solid', c: ['#111111'], cycles: 1, scale: 1, angle: 0, amt: 0, transparent: false },
    fx: { grain: 0, vignette: 0, bloom: 0, chroma: 0, contrast: 1, saturation: 1, exposure: 1 },
    camera: { fov: 45, zoom: 1, orbit: 0, tilt: 0, drift: 0 },
    title: { on: false, text: '', color: '#fff', size: 1, weight: 400, font: 'Inter', y: 0.5 },
    labels: { on: false, tl: '', tr: '', bl: '', br: '', size: 1, color: 'auto', mark: false, font: 'Inter' },
    logo: { on: false, id: '', pos: 'tl', size: 0.1, opacity: 1 },
    anim: { on: false, kind: 'fade', speed: 1 },
  };
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/engine/flare.test.ts -v`
Expected: FAIL — `buildFlare` not implemented

- [ ] **Step 3: Create `src/engine/flare.ts`**

Port the reference `flare.js` logic:
- `flareState(P, n, T)` — which two cards and transition progress
- `flareUniforms(P, m, W, H, rect, style, blurFracs)` — uniforms for flare shader
- `buildFlare(state, template, clipTime, width, height, style, rate)` — main entry

The flare template uses `template.kind === 'flare'` and has params from `FLARE_PARAMS`. The descriptor should have `cards: []` and `flare` populated with two faces (a, b) and uniforms.

- [ ] **Step 4: Update `src/engine/buildFrame.ts`**

At line 79-81, replace the early return with a call to `buildFlare`:
```typescript
if (template.kind === 'flare') {
  return buildFlare(state, template, clipTime, width, height, style, rate);
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npm test -- src/engine/flare.test.ts -v`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/engine/flare.ts src/engine/flare.test.ts src/engine/buildFrame.ts
git commit -m "feat: implement Flare Duo template (buildFlare)"
```

---

### Task 6: Fix Texture Cache Eviction & Memory

**Files:**
- Modify: `src/render/Renderer.ts` (evict logic, add max cache size config)
- Test: `src/render/Renderer.cache.test.ts`

**Interfaces:**
- Consumes: `FaceEntry` with `used` timestamp
- Produces: Bounded cache (max 160 entries)

- [ ] **Step 1: Write the failing test**

```typescript
// src/render/Renderer.cache.test.ts
import { Renderer } from './Renderer';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';

describe('Renderer face cache', () => {
  let canvas: HTMLCanvasElement;
  let renderer: Renderer;

  beforeEach(() => {
    canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    renderer = new Renderer(canvas);
  });

  afterEach(() => renderer.dispose());

  it('evicts oldest entries when cache exceeds 160', () => {
    // Add 170 faces
    for (let i = 0; i < 170; i++) {
      const face = { key: `test:${i}`, aspect: 1, res: 256, kind: 'image' as const, img: document.createElement('canvas') };
      renderer.face(face, 1, 256);
    }
    expect(renderer.faces.size).toBeLessThanOrEqual(160);
  });

  it('keeps recently used entries', () => {
    for (let i = 0; i < 170; i++) {
      const face = { key: `test:${i}`, aspect: 1, res: 256, kind: 'image' as const, img: document.createElement('canvas') };
      renderer.face(face, 1, 256);
    }
    // Touch first 10
    for (let i = 0; i < 10; i++) {
      const face = { key: `test:${i}`, aspect: 1, res: 256, kind: 'image' as const, img: document.createElement('canvas') };
      renderer.face(face, 1, 256);
    }
    // Add 10 more to trigger eviction
    for (let i = 170; i < 180; i++) {
      const face = { key: `test:${i}`, aspect: 1, res: 256, kind: 'image' as const, img: document.createElement('canvas') };
      renderer.face(face, 1, 256);
    }
    // First 10 should still be there
    for (let i = 0; i < 10; i++) {
      expect(renderer.faces.has(`test:${i}|1.000|256`)).toBe(true);
    }
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/render/Renderer.cache.test.ts -v`
Expected: FAIL — current eviction may not work as expected

- [ ] **Step 3: Fix `Renderer.ts` eviction**

Current `evict()` at line 335-341 sorts by `used` and removes 40 oldest. This is correct but the cache limit is hardcoded at 160. Make it configurable via constructor option.

Also, `face()` at line 290 calls `evict()` when `faces.size > 160`. This should use the configurable limit.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/render/Renderer.cache.test.ts -v`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/render/Renderer.ts src/render/Renderer.cache.test.ts
git commit -m "fix: bounded face texture cache with LRU eviction"
```

---

### Task 7: Clean Up Dead Code & Duplicates

**Files:**
- Scan: `src/**/*.ts`, `src/**/*.tsx`
- Remove: Unused exports, duplicate types, dead branches

**Interfaces:** N/A

- [ ] **Step 1: Run TypeScript with `--noUnusedLocals --noUnusedParameters`**

```bash
npx tsc --noEmit --noUnusedLocals --noUnusedParameters
```

- [ ] **Step 2: Remove unused exports**

Check each file for exports that are never imported. Common candidates:
- `src/state/types.ts` — unused types
- `src/engine/layout.ts` — unused helpers
- `src/templates/params.ts` — unused param helpers

- [ ] **Step 3: Consolidate duplicate types**

`FaceRef` appears in `types.ts` and `Renderer.ts` (local interface). Use the one from `types.ts`.

- [ ] **Step 4: Remove dead code branches**

In `buildFrame.ts`, the `template.camera` branch is commented out — remove or implement.

- [ ] **Step 5: Run full test suite**

Run: `npm test`
Expected: All tests pass

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "chore: remove dead code, consolidate types, enable strict unused checks"
```

---

## Execution Order

1. Task 1 (placeholder) → independent
2. Task 2 (video sync) → independent
3. Task 3 (HiDPI) → independent
4. Task 4 (default photos) → independent
5. Task 5 (flare) → depends on Tasks 1, 4 (uses faces, default photos)
6. Task 6 (cache) → independent
7. Task 7 (cleanup) → run last

All tasks can be done in parallel except Task 5 depends on 1,4.