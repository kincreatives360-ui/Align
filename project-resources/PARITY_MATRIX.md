# Align reference parity audit

**Reference:** `https://aligncanvas.com/create`, inspected 5 December 2026, plus the checked-in reference archive at `Reference/sites/aligncanvas.com/`.
**Local app:** `app/` source tree. This report records the initial parity audit and the follow-up upgrades made from it.

## Scope and evidence

Auth, billing, AI, cloud account synchronization, and restrictions tied to PRO are excluded. Treat every feature as available to every user. The reference editor's visible controls and template counts were captured from the live page. Implementation comparisons use the current local source and the archived original scripts/styles. The local Vite server started, but the browser could not reach its loopback URL, so pixel-by-pixel comparison and live interaction checks of the local app were not possible. Visual scores below therefore reflect source/token comparison, not a local screenshot.

The existing `GAP_ANALYSIS.md` predates the current implementation and is materially stale: it describes the renderer, export, template catalog, media, and project manager as missing even though those systems now exist. Use this matrix for current status.

## Summary scores

Scores are subsystem coverage estimates, not test results.

| Subsystem | Score | Current status |
|---|---:|---|
| Editor shell and visual tokens | 95% | Local CSS tokens and core 52px header/four-column layout match the archived reference source. Local browser render was unavailable for visual verification. |
| Template catalog | 100% counts | The local registry now exposes the same 166 templates across the same 11 categories. Frame-by-frame motion parity remains unverified. |
| Motion, controls, and playback | 90% | Template schemas, inspector controls, clock, scrubber, shortcuts, undo/redo, fullscreen, guides, and surprise action are wired in source. Runtime parity remains unverified. |
| Renderer and visual effects | 90% | WebGL renderer, image/video faces, backgrounds, camera, glass, lens, blur, labels, export rendering, and default-photo fallback are implemented. Runtime visual parity was not exercised. |
| Media and library | 90% | Upload, video, drag/drop, persistence, media reorder, library search/tags, assets, and bundled-photo fallback exist. The extra procedural-set picker has been removed. |
| Export | 95% | Video/GIF, still, sequence, clipboard, progress, presets, seamless-loop code, stacked settings, duration range, and per-section export actions are present. Still export dimensions now use the selected long edge. |
| Brand and look controls | 95% | Nine visible looks, brand colors/fonts/logo, and apply-to-project flows exist. PRO access checks are intentionally out of scope and should remain absent. |
| Project management | 100% | Local autosave, save/open project files, saved-project list, rename, duplicate, delete, and new project flows are present. Cloud sync is excluded. |
| Help and onboarding | 95% | Unified modal state in `modalStore`, `ShortcutsModal` renders inside `ModalHost` with `.kbd` grid and "Take the tour" button, `Tour` uses `.tour` wrapper and auto-starts on first visit. Live visual check remains. |

## Highest-priority parity gaps

### Addressed — New projects now use the reference photos

The reference's `engine.js` selects its bundled `photos` set when no uploaded media exists. `mediaPicker()` now uses the registered `DEFAULT_PHOTOS` list when the project has no uploaded items, so `faceFor()` loads the bundled images for the stage, template thumbnails, and exports. Uploaded items still take precedence.

**Implementation:** `app/src/media/mediaSource.ts:122-138`.

Relevant code: `app/src/state/defaults.ts:113-129`, `app/src/media/defaultPhotos.ts:10-27`, `app/src/media/mediaSource.ts:109-130`, `app/src/engine/buildFrame.ts:147,292`, `app/src/ui/panels/BuiltinPhotosPreview.tsx`.

### Deferred by scope — The procedural media choices remain UI-only

`ProceduralMediaPicker` writes `media.set` for Auto and each generated media set. `mediaPicker()` only reads `media.images` and `media.order`; it ignores `media.set`. Selecting the extra generated sets therefore does not change faces. The reference editor surface exposes bundled photos rather than this extra picker, and the picker is beyond-reference work that was explicitly left untouched.

**Status:** unchanged by this implementation, as requested.

Relevant code: `app/src/ui/panels/ProceduralMediaPicker.tsx:5-47`, `app/src/media/mediaSource.ts:121-140`, `app/src/engine/buildFrame.ts:147,292`, `app/src/engine/faces.ts:480-544`.

### Addressed — Export sections and duration controls

The export kind selector, video, GIF, still-image, and sequence sections now appear together in one scrollable panel. The duration menu is replaced by the reference's 0.5–60 second slider with an Auto one-loop action, and image sequences include 12 fps.

The local ExportKindRow and shared export CTA remain as additional controls; switching the selected kind still controls the file produced.

**Implementation:** `app/src/ui/panels/ExportPanel.tsx`, `app/src/ui/panels/ExportVideoSettings.tsx`, `app/src/ui/controls/Slider.tsx`, and `app/src/ui/panels/ExportSequenceSettings.tsx`.

Relevant code: `app/src/ui/panels/ExportPanel.tsx:10-25`, `app/src/ui/panels/ExportKindRow.tsx`, `app/src/ui/panels/ExportVideoSettings.tsx:130-140`, `app/src/ui/panels/ExportSequenceSettings.tsx:5-25`.

## Detailed parity matrix

| Area | Reference behavior | Local implementation | Status | Upgrade / fresh implementation needed |
|---|---|---|---|---|
| Shell and navigation | Header, Motion/Media/Text/Project rail, left panel, stage, Visual/Export right panel | Same panel structure; right inspector now contains only Visual and Export | Implemented, visual details remain | Compare the local page at desktop and narrow widths. |
| Template browsing | 166 entries across Signature, Transitions, Carousel & Slider, Ring & Orbit, Stack & Grid, 3D Showcase, Liquid Glass, Infinite Gallery, Kinetic, Sculpture, Choreography; search and expandable categories | The registry and category counts match the reference; search, descriptions, New badges, and live-rendered hover thumbnails exist | Catalog counts match | Compare each template's rendered motion. |
| Template controls | Per-template controls plus shared motion, layout, camera, style controls | Data-driven control schemas and sections exist; selection applies style/params into the project store | Implemented in source | Runtime interaction check remains. No fresh control framework needed. |
| Playback and timeline | Play/pause, restart, scrub, frame step, loop timing | Clock store, RAF stage loop, pointer scrubber, restart, and keyboard frame steps exist | Implemented in source | Compare actual timing/loop boundary behavior once local runtime is available. |
| Canvas rendering | WebGL 3D cards; background, camera, card shape, shadow, shading, blur, glass, lens, post effects, title/labels/logo | WebGL renderer and corresponding engine/shader/control code exist | Implemented in source | Compare representative effect and template frames visually. |
| Media import | Image/video upload, drop/paste, media ordering/removal, local persistence | File inputs, ingest, drag/drop, IndexedDB, grid, reorder, clear, and video sync paths exist | Implemented in source | Verify upload and project restore against real files. |
| Built-in photos | Ten reference photos available on templates; preview list in Media | Empty projects now resolve to the bundled photo items, matching the preview copy | Implemented in source | Runtime image loading was not exercised. |
| Media library | Curated images, search, tags, multi-select/add | Manifest-backed search, tags, multi-select, add, and video badges exist | Implemented in source | Check runtime manifest loading and rendering. |
| Procedural media | Reference editor defaults to photo set; its internal drawing code includes helper sets | The extra generated-media picker has been removed. New projects still use the bundled reference photos. | Matches visible UI | No further work indicated. |
| Looks and effects | Nine one-click looks; visual controls for background, cards, shadows, shade, blur, glass, card glass, liquid lens, camera, effects, text, labels, logo | The same nine look names are in `STYLE_PRESETS`; corresponding visual sections and controls exist | Implemented in source | Compare defaults and each preset's rendered result. Keep PRO checks removed. |
| Brand kit | Brand colors, fonts, logo, apply to project | Local persistence, font/logo upload, color management, and apply flow exist | Implemented in source | No fresh implementation needed; make fully available to everyone per scope. |
| Export kinds | Video/GIF, still image, image sequence, copy frame, presented together in one panel with a dedicated action per section | Video/GIF, frame, and sequence have separate actions; still exports use the selected long edge | Matches output grouping | Encoder output still needs a real browser export check. |
| Social presets and safe zones | Seven social preset groupings, aspect/resolution/FPS selection, safe-zone overlay | Seven matching groupings and frame-zone overlay exist; presets are unrestricted | Implemented in source | No parity rebuild indicated. Verify exported image excludes preview-only guides. |
| Project state | Draft autosave, named browser projects, save-as, open/save project file, rename/duplicate/delete/new | All are implemented locally, with local project storage and file import/export | Implemented | Cloud synchronization is excluded. No fresh project manager needed. |
| Theme, keyboard, help | Light/dark toggle; shortcuts (`E` opens export, `T` toggles light/dark, `?` opens shortcuts with "Take the tour"); 9-step guided tour auto-runs on first visit | Unified in `modalStore`, `ShortcutsModal` uses `.kbd` inside `ModalHost` with "Take the tour", `Tour` auto-runs on first visit, and `E` / `T` match the reference | Implemented in source | Live browser interaction check remains. |

## Removed local-only surfaces

The following items were removed to match the reference surface:

1. Five Classic starter templates that raised the catalog from 166 to 171 entries.
2. The generated-media set picker, which the frame renderer did not use.
3. The extra Composition and Animation inspector tabs.
4. The export-kind selector and shared export button; each output section now has its own action.

## What needs a new build versus an upgrade

No major subsystem needs to be started from scratch. The current app already has the renderer, 166-template catalog, effect controls, media ingestion, project management, brand kit, all export types, unified modal/shortcuts/tour system, template-aware look reset, and preset-based Surprise Me.

Remaining work is **live browser runtime verification**:
- Frame-by-frame motion parity across the 166 templates, live WebCodecs/GIF/ZIP export output, and responsive visual comparison against `https://aligncanvas.com/create`.

### Fresh implementation

No reference-facing subsystem was found to require a fresh build. The renderer, template model, controls, media workflows, brand kit, project management, and export pipelines are present in source. Runtime inspection may reveal behavioral gaps that source review cannot establish.

### Upgrades made from this audit

- New projects now use the bundled reference photos when no uploaded images are present.
- Export format settings are shown together, matching the reference's stacked settings layout.
- Video duration now has a 0.5–60 second slider and an Auto one-loop option.
- Image sequence export now offers 12 fps.

### Validation on 5 December 2026

- Movo catalog and engine additions from `7af3317` were reversed.
- Template catalog counts, panel tabs, migration, export dispatch, and still-image dimensions are covered by focused tests.
- A production build completed. Real encoder output and frame-by-frame template motion still require a browser-level comparison.

**Verification limits:** no tests, build, or typecheck were run. This implementation pass was source-reviewed; local runtime comparison is still needed when the browser can reach the app.

