# Comprehensive Gap Analysis: Reference aligncanvas.com vs Current Rebuild

## Executive Summary

The reference implementation (complete original site download) is a **full-featured, production-ready motion design tool** with:
- 126+ motion templates across 8 categories (Carousel, Stack, Ring, 3D, Gallery, Kinetic, Sculpture, Choreography)
- Complete export pipeline (MP4/WebM via WebCodecs, GIF, PNG sequences, stills, copy-to-clipboard)
- Stock media library (8 procedural sets + external library with search/tags)
- Brand Kit (colors, fonts, logo) with one-click apply
- Supabase auth + Stripe payments + cloud project sync
- 13 keyboard shortcuts, 9-step guided tour, 3-state theme toggle
- Video on cards with frame-exact sync
- Flare Duo (traced reference motion) as dedicated template type
- Social presets with safe zones
- Analytics (PostHog + GA4) with consent

Our rebuild has the **engine, renderer, and UI shell** but is missing **~70% of user-facing features**.

---

## 1. Core Rendering Pipeline — CRITICAL

| Feature | Reference | Rebuild | Gap |
|---------|-----------|---------|-----|
| **Image data flow** | `faces.js` → `renderFace()` → `paintFace()` → `faceLayers()` (4 mip levels) | `mediaSource.ts` exists but not connected to renderer | Images never reach canvas |
| **Texture upload** | 3 blur layers + base, power-of-2 sizes, edge padding | `Renderer.ts:187` binds `tex[4]` but only 4 textures allocated (0-3) | **OOB texture bind** — crashes GPU |
| **HiDPI / devicePixelRatio** | `layout()` computes `dpr = min(2, devicePixelRatio)`, caps at 2200/3000px | `StageCanvas.tsx` hardcodes canvas size, no DPR handling | Blurry on retina, wrong export sizes |
| **Video textures** | `loadVideo()` → hidden holder → `requestVideoFrameCallback` + `seeked` → `_ver` frame counter | `mediaSource.ts` has video element but no frame sync | Videos don't play on cards |
| **Procedural media sets** | 8 sets in `faces.js` (photos, logos, wordmarks, gradients, scenery, UI, posters, cards, shapes) | None | No default media |
| **Flare atlas** | Traced 60fps reference curve + 6 easing curves | `flare.ts` params exist but no atlas texture | Flare Duo template broken |

**Files to fix:**
- `src/render/Renderer.ts:187` — texture unit OOB
- `src/engine/buildFrame.ts:200` — `flare` returns early, no image data
- `src/media/mediaSource.ts` — needs video frame sync (`requestVideoFrameCallback`)
- `src/ui/canvas/StageCanvas.tsx` — HiDPI canvas sizing

---

## 2. Playback & Animation — CRITICAL

| Feature | Reference | Rebuild | Gap |
|---------|-----------|---------|-----|
| **Play/pause** | `app.playing` boolean, `Space` toggles | `StageCanvas.tsx` has `isPlaying` but no keyboard handler | Broken |
| **Clock** | `app.T` advances in `loop()`, wraps at `clipLength()`, `dirty = true` | `useAnimationFrame` hook but `clock.ts` not connected | Time doesn't advance |
| **Timeline scrubber** | Pointer drag on `.scrub` sets `app.T`, updates `timeEl` | `TimelineScrubber.tsx` exists but not wired to clock | Scrubber doesn't work |
| **Frame step** | `←/→` step 1 frame (60fps), `Shift` = 10 frames | Not implemented | Missing |
| **Restart** | `Home` key → `T = 0` | Not implemented | Missing |
| **Video sync** | `syncVideos()` nudges `currentTime` to match `T`, `prepareFrame()` seeks all videos before export frame | Not implemented | Video export would desync |
| **Performance monitor** | 10s average FPS over 5 templates/session → `editor_performance` event | Not implemented | Missing |

**Files to fix:**
- `src/engine/clock.ts` — connect to `StageCanvas.tsx` rAF loop
- `src/ui/shell/Timeline.tsx` — wire scrubber to clock
- `src/ui/shell/PlayPauseButton.tsx` — toggle clock
- `src/media/mediaSource.ts` — implement `syncVideos()` + `prepareFrame()`

---

## 3. Export Pipeline — CRITICAL

| Feature | Reference | Rebuild | Gap |
|---------|-----------|---------|-----|
| **MP4/WebM (WebCodecs)** | `export.js:30-59` — `VideoEncoder` + `mp4-muxer`/`webm-muxer` | `src/export/run.ts` is a **stub** (100 lines, returns empty blob) | **Completely missing** |
| **GIF** | `export.js:61-76` — `gifenc` with quantization | Stub only | Missing |
| **PNG Sequence** | `export.js:95-107` — `fflate` zip, every frame | Stub only | Missing |
| **Still image** | `export.js:85-90` — PNG/JPEG/WebP, transparent option | Stub only | Missing |
| **Copy frame to clipboard** | `export.js:91-94` — `navigator.clipboard.write()` | Not implemented | Missing |
| **Frame-exact video seek** | `prepareFrame(T)` seeks all videos before each frame | Not implemented | Video export broken |
| **Social presets** | 9 platforms (TikTok, Reels, Shorts, Stories, Post, LinkedIn, Twitter, YouTube, Pinterest) | Not implemented | Missing |
| **Safe zones** | Toggle shows platform-specific safe area guides | `SafeZones.tsx` exists but empty | Partial |
| **Seamless loop** | `export.seamless` adjusts duration to integer loops | Not implemented | Missing |
| **Quality/bitrate** | 4 tiers (low/med/high/max) → bitrate formula | Not implemented | Missing |
| **Transparency** | `export.transparent` for WebM/PNG | Not implemented | Missing |
| **Animate text/logo** | `style.anim.on` + `style.anim.kind` (8 easing curves) | `AnimSection.tsx` exists but not in export | Partial |
| **Brand logo on export** | `style.logo.on` + Pro check | Not implemented | Missing |
| **Download handling** | `download()` — CLI artifact API + fallback `<a download>` | Not implemented | Missing |

**Files to fix:**
- `src/export/run.ts` — **complete rewrite** using WebCodecs, gifenc, fflate
- `src/export/types.ts` — define export options
- `src/ui/panels/ExportPanel.tsx` — add social presets, format/resolution/fps/quality
- `src/engine/timing.ts` — `clipLength()`, `clipInfo()` for duration calc

---

## 4. Templates — HIGH

| Feature | Reference | Rebuild | Gap |
|---------|-----------|---------|-----|
| **Template count** | 126+ across 8 categories | 36 registered in `registry.ts` | ~70% missing |
| **Categories** | Carousel, Stack, Ring, 3D, Gallery, Kinetic, Sculpture, Choreography, Signature | Only basic categories | Missing Signature, Choreography |
| **Choreography (10 batches)** | `choreo-a.js` through `choreo-j.js` — 10 complex physical sims | None | Completely missing |
| **Signature templates** | `templates-y.js` — Film Roll, Ribbon Spread, etc. | None | Missing |
| **Flare Duo** | Dedicated `kind: 'flare'` with traced motion | `flare.ts` params but no layout | Broken |
| **Layout contract** | `layout(i, P, E)` returns `{m, x,y,z, rx,ry,rz, s, o, b, blur, zBend, img, bend, ...}` | `placeholderLayout` used for many | Most templates non-functional |
| **Template params** | Rich controls: range, seg, select, toggle, color, whole turns | `ControlRenderer.tsx` handles basics | OK for basic params |
| **Template thumbnails** | Background render at 320×256, hover animates | Not implemented | Missing |
| **Template search** | Search by name + category | Not implemented | Missing |
| **Pro gating** | `proTemplate(t)` gates Signature + Choreography | Not implemented | Missing |

**Files to fix:**
- `src/templates/layouts.ts` — port all 126+ layouts from reference
- `src/templates/registry.ts` — register all templates with correct categories
- `src/templates/flare.ts` — implement `flareState()`, `flareUniforms()`, connect to renderer
- `src/ui/panels/TemplateCard.tsx` — add thumbnail rendering + hover animation

---

## 5. Media & Library — HIGH

| Feature | Reference | Rebuild | Gap |
|---------|-----------|---------|-----|
| **Upload images** | `addMedia()` → downscale to 2400px → IndexedDB + dataURL fallback | `FileInputs.tsx` exists but no handler | Partial |
| **Upload videos** | `loadVideo()` → hidden holder → `requestVideoFrameCallback` | Not implemented | Missing |
| **Drag-drop** | Global `dragenter/dragover/drop` + paste | `DropOverlay.tsx` exists | Partial |
| **Media grid** | `media-grid` with thumbnails, video badges, drag reorder | Not implemented | Missing |
| **Built-in photo set** | 10 photos (`photo-01.jpg`…`photo-10.jpg`) loaded on start | Not implemented | Missing |
| **Procedural media sets** | 8 sets in `faces.js` (logos, wordmarks, gradients, scenery, UI, posters, cards, shapes) | Not implemented | Missing |
| **External library** | `media/library/manifest.json` — search, tags, multi-select, lazy thumbnails | `StockPanel.tsx` exists but **empty** | Missing |
| **Library videos** | Pro-only, tagged in manifest | Not implemented | Missing |
| **Remove/reorder/clear** | `removeImage()`, `moveImage()`, `clearImages()` | Not implemented | Missing |
| **Media order** | `in` (in order) / `scatter` (shuffled) + reshuffle button | Not implemented | Missing |

**Files to fix:**
- `src/media/mediaSource.ts` — implement video loading + frame sync
- `src/ui/panels/MediaPanel.tsx` — build media grid with drag reorder
- `src/media/library.ts` — fetch manifest, search, tags, pagination
- `src/ui/panels/StockPanel.tsx` — connect to library
- `public/media/photos/` — add 10 default photos

---

## 6. Brand Kit & Pro Features — MEDIUM

| Feature | Reference | Rebuild | Gap |
|---------|-----------|---------|-----|
| **Brand colors** | 5 colors in localStorage, color pickers + add/remove | `Brand.tsx` exists but incomplete | Partial |
| **Brand fonts** | Built-in (7) + uploaded (TTF/OTF/WOFF) → `FontFace` + IndexedDB | Not implemented | Missing |
| **Brand logo** | Upload → resize to 1024px → PNG in IndexedDB | Not implemented | Missing |
| **Apply brand kit** | `applyBrand()` → sets bg colors, title/label fonts, logo, readable title color | Not implemented | Missing |
| **Pro gating** | `limited()` checks beta/Pro → gates templates, exports, video, brand, anim, logo | Not implemented | Missing |
| **Stripe checkout** | `startCheckout('year'|'lifetime')` → `/api/checkout` → Stripe session | Not implemented | Missing |
| **Billing portal** | `openBilling()` → `/api/portal` | Not implemented | Missing |
| **Cloud sync** | `cloud.js` — push/pull projects + media to Supabase Storage | Not implemented | Missing |
| **Project thumbnails** | Rendered at save, stored as dataURL in cloud | Not implemented | Missing |

**Files to fix:**
- `src/brand/brandStore.ts` — Zustand store for brand kit
- `src/brand/fontLoader.ts` — `FontFace` registration
- `src/ui/panels/BrandPanel.tsx` — complete UI
- `src/export/run.ts` — Pro checks before export
- `src/api/stripe.ts` — checkout/portal endpoints (or document as external)

---

## 7. UI/UX Gaps — MEDIUM

| Feature | Reference | Rebuild | Gap |
|---------|-----------|---------|-----|
| **Keyboard shortcuts** | 13 shortcuts (Space, arrows, Home, F, G, R, T, E, ⌘Z, ⇧⌘Z, ?, paste/drop) | `ShortcutsModal.tsx` has **only 9**, missing: `Home`, `F`, `G`, `R`, `T`, `E`, `⇧⌘Z`, `paste/drop` | Drift |
| **Guided tour** | 9 steps, spotlight + card, persists `ac-tour` in localStorage | `Tour.tsx` exists but steps don't match | Incomplete |
| **Theme toggle** | 3-state: light / dark / system | `ThemeToggle.tsx` — verify 3-state | Verify |
| **Toast system** | Single toast, 2400ms default, `on` class for animation | `Toast.tsx` exists | Verify |
| **Header controls** | Theme, Export, Help, Surprise, Project name, Save status | `Header.tsx` exists | Verify |
| **Timeline** | Scrubber + time readout + play button | `Timeline.tsx` + children exist | Verify wiring |
| **Fullscreen** | `F` key + toolbar button → `requestFullscreen()` on `#wrap` | `FullscreenButton.tsx` exists | Verify |
| **Guides** | `G` key + toolbar button → toggles `#safe` overlay | `GuidesButton.tsx` + `SafeGuides.tsx` | Verify |
| **Undo/Redo** | History stack with 100 states, `⌘Z` / `⇧⌘Z` | `UndoRedoButtons.tsx` exists | Verify |
| **Panel focus trap** | Modal traps focus, `Escape` closes | `ModalHost.tsx` exists | Verify |
| **Account menu** | Avatar, name, plan badge, Sign out, Billing/Upgrade | Not implemented | Missing |
| **Sign-in modal** | Email/password, Google, magic link, signup, forgot/reset | Not implemented | Missing |

---

## 8. Project Management — MEDIUM

| Feature | Reference | Rebuild | Gap |
|---------|-----------|---------|-----|
| **Autosave** | 1200ms debounce → IndexedDB `aligncanvas-v1` key | `ProjectPanel.tsx` has autosave | Verify |
| **Named projects** | `putProject()` → IndexedDB `projects` store | Not implemented | Missing |
| **Project list** | `listProjects()` → newest first, thumbnails, cloud badge | Not implemented | Missing |
| **Open/Save/Save As/Duplicate/Delete/Rename** | Full CRUD in `projectPanel()` | Not implemented | Missing |
| **Cloud sync per project** | Toggle → `cloud.js push/pull`, shows cloud badge | Not implemented | Missing |
| **Project file export** | JSON with embedded images (dataURL), videos excluded | Not implemented | Missing |
| **Project file import** | `openProject(file)` → restores state + media | Not implemented | Missing |
| **New project** | Resets to defaults, clears media | Not implemented | Missing |

---

## 9. Social Presets & Export Panel — HIGH

| Feature | Reference | Rebuild | Gap |
|---------|-----------|---------|-----|
| **Social presets** | 9 platforms with aspect, resolution, fps, safe zones | Not implemented | **Missing** |
| **Safe zone guides** | Toggle per platform, shows title/logo/action zones | `SafeZones.tsx` empty | Missing |
| **Resolution picker** | Segmented: 480/720/1080/1440/4K (Pro-gated) | Not implemented | Missing |
| **Format picker** | MP4 / WebM / GIF | Not implemented | Missing |
| **FPS picker** | 24/30/60/120 (Pro-gated for 60/120) | Not implemented | Missing |
| **Quality picker** | Low/Med/High/Max | Not implemented | Missing |
| **Seamless loop toggle** | Adjusts duration to integer loops | Not implemented | Missing |
| **Duration slider** | 0.5–60s, "Auto" = one loop | `ExportPanel.tsx` has duration | Partial |
| **Still export** | PNG/JPEG/WebP, size picker (1080–8K), transparent | Not implemented | Missing |
| **Sequence export** | PNG sequence ZIP, fps picker (12/24/30/60), Pro-gated | Not implemented | Missing |
| **Embed** | Announced, Pro, iframe snippet | `ExportPanel.tsx` has placeholder | Missing |

---

## 10. Milestone 9 Verification — LOW

| Feature | Status | Notes |
|---------|--------|-------|
| **13 Keyboard shortcuts** | ❌ Only 9 implemented | Missing: Home, F, G, R, T, E, Shift+Cmd+Z, Paste/Drop |
| **ShortcutsModal (? key)** | ⚠️ Exists but incomplete | Update shortcut list |
| **9-step Tour** | ⚠️ Exists but steps don't match reference | Update `Tour.tsx` steps |
| **Theme Toggle (3-state)** | ⚠️ Exists | Verify light/dark/system |
| **Toast system** | ⚠️ Exists | Verify single toast, 2400ms, animation |

---

## Priority Roadmap

### Phase 1: Make It Render (Week 1-2)
1. Fix texture bind OOB in `Renderer.ts:187`
2. Connect image data flow: `mediaSource.ts` → `buildFrame.ts` → `Renderer.ts`
3. Implement HiDPI canvas sizing in `StageCanvas.tsx`
4. Add 10 default photos to `public/media/photos/`
5. Verify playback clock + timeline scrubber

### Phase 2: Make It Export (Week 2-3)
1. Implement `export.ts` with WebCodecs (MP4/WebM), gifenc (GIF), fflate (ZIP)
2. Add `prepareFrame()` + `syncVideos()` for frame-exact video
3. Build Export Panel: format, resolution, fps, quality, seamless, duration
4. Add social presets (9 platforms) + safe zones
5. Implement still export (PNG/JPEG/WebP) + copy to clipboard

### Phase 3: Make It Usable (Week 3-4)
1. Port all 126+ templates from reference (layouts.ts)
2. Implement Flare Duo with traced atlas
3. Build Media Panel: upload, drag-reorder, built-in sets, library
4. Implement Stock Library (fetch manifest, search, tags, pagination)
5. Add keyboard shortcuts + guided tour + theme toggle

### Phase 4: Pro & Polish (Week 4-5)
1. Brand Kit: colors, fonts (FontFace), logo, apply to project
2. Pro gating: templates, exports, video, brand, anim, logo
3. Stripe checkout + billing portal (document as external API)
4. Cloud sync: Supabase auth + project push/pull
5. Project CRUD + thumbnails + file import/export

---

## File Mapping: Reference → Rebuild

| Reference File | Rebuild Target | Status |
|----------------|----------------|--------|
| `js/main.js` (App class) | `src/App.tsx` + `src/state/store.ts` | Partial |
| `js/renderer.js` | `src/render/Renderer.ts` | **Broken** (texture OOB) |
| `js/engine.js` | `src/engine/*.ts` | OK |
| `js/templates.js` + `x/y/z` + `choreo-*` | `src/templates/layouts.ts` | **70% missing** |
| `js/flare.js` | `src/templates/flare.ts` | Params only |
| `js/faces.js` | `src/media/mediaSource.ts` + procedural sets | **Missing** |
| `js/media.js` | `src/media/library.ts` | **Missing** |
| `js/export.js` | `src/export/run.ts` | **Stub only** |
| `js/ui.js` | `src/ui/panels/*.tsx` + `src/ui/shell/*.tsx` | Partial |
| `js/brand.js` | `src/brand/*.ts` | **Missing** |
| `js/store.js` | `src/storage/indexedDB.ts` | OK |
| `js/cloud.js` | `src/cloud/sync.ts` | **Missing** |
| `js/account.js` + `auth-ui.js` | `src/auth/*.tsx` | **Missing** |
| `js/tour.js` | `src/ui/shell/Tour.tsx` | Steps wrong |
| `js/analytics.js` | Not needed (external) | N/A |

---

## Estimated Effort

| Phase | Files to Create/Modify | Est. Days |
|-------|------------------------|-----------|
| Phase 1: Core Render | 8 | 5-7 |
| Phase 2: Export Pipeline | 12 | 7-10 |
| Phase 3: Templates + Media | 25 | 10-14 |
| Phase 4: Pro + Polish | 18 | 7-10 |
| **Total** | **~63 files** | **4-5 weeks** |

---

## Next Steps

1. **Immediate**: Fix `Renderer.ts:187` texture OOB — this blocks all rendering
2. **Immediate**: Connect `mediaSource.ts` → `buildFrame.ts` so images appear
3. **This week**: Implement export pipeline (highest user value)
4. **Parallel**: Port templates from reference (can be done incrementally)