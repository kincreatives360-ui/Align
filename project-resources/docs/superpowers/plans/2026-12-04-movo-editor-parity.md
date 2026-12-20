# Movo Editor Parity Implementation Plan

> **Status:** Shared animation/composition controls, the 147-entry Movo catalog, and generic per-template control schemas are implemented. Exact visual parity for Movo variants and canvas/audio workflows remain unverified or unimplemented.

**Goal:** Make template-specific controls complete and extensible in Align, then add the Movo template families and editor capabilities that are absent from Align.

**Architecture:** Keep template-specific parameters declarative on `Template.params`; render them through the existing control renderer and shared project store. Port Movo templates as ordinary `Template` records and layout functions, grouped into families that can reuse the current renderer, camera, media, card, and effect pipelines. Add a separate composition model only for Movo canvas elements and layout behavior that the current project schema cannot represent.

**Tech Stack:** React, TypeScript, Zustand, existing WebGL renderer and template catalog.

**Evidence:** Live Movo editor `https://movo.video/editor?variant=perspective-01`, inspected 4 December 2026 at the supplied 993×581 browser viewport, unauthenticated. The Movo catalog reports 147 templates in 11 families. Align source currently registers 171 templates: 166 reference-derived templates and five Classic starters.

## Global Constraints

- Keep all features open; auth, billing, AI, and PRO restrictions are outside this work.
- Reuse Align's renderer and control primitives; do not build a second animation engine.
- Every new template declares its own controls on `Template.params`; do not add per-template UI registration maps.
- Preserve template defaults when adding controls.
- The Movo template browser was inspected by family. Individual Movo templates were not selected in the live editor, so their exact per-template values remain unknown until implementation capture.
- Add regression tests for shared animation/composition, every template schema, media ingestion, and audio synchronization.

## Review Focus

- Existing projects with no explicit parameter values must still render at each template's declared defaults.
- A Cards control must display the active template's actual default count, including counts above 24.
- Templates with their own Speed or Cards control must not show duplicate shared controls.
- Resetting a control group must restore the declared defaults without creating false modified indicators for unset project values.
- Movo template names are often numbered variants; confirm rendered behavior before assuming two variants differ only by parameter values.

---

## Current Audit

| Movo area | Visible controls/features | Align status | Planned treatment |
|---|---|---|---|
| Template library | 147 templates in 11 families | 171 templates, 166 with custom schemas; no exact Movo template-name match | Port as new template records in family waves; reuse comparable layouts where evidence supports it |
| Shared composition | Ratio, card size/count/corner/shape, distribution axis, fill, gap, columns, symmetry, fade, XYZ offsets, displacement mode, camera zoom/perspective, shadow | Frame ratios, card shape/finish, camera, shadow, wave/displacement, and template-specific layout controls exist in separate panels | Consolidate missing global composition controls; make shared values feed the existing frame pipeline |
| Animation | Duration, alternate, movement mode, direction, speed, window, tilt, easing intensity/curve/in-out, preview FPS | Per-template speed, timing, easing, step/continuous behavior, camera tilt, and export FPS exist; global alternate/window/easing/preview-performance controls are missing or distributed | Add one shared Animation section with global values and documented interaction with template-specific controls |
| Canvas/layout | Canvas ratio/background/color/padding, Magic Layout, logotype and heading elements | Ratio/background/text/logo exist; no canvas padding or auto-layout action; title/labels/logo are fixed semantic overlays, not general canvas objects | Add composition padding and an explicit canvas element model; treat Magic Layout as a later deterministic arrangement operation |
| Effects | Cinematic, refraction, blur toggles | Grain/vignette/bloom/chromatic/contrast/saturation/exposure, glass/card glass, blur, lens and style presets exist | Reuse current effects; add a Cinematic look only if captured behavior is distinct from existing presets |
| Media | Grid/list, media ordering, clear, audio | Image/video ingest, ordering, library, and persistence exist; dedicated soundtrack/timeline audio workflow is absent | Add audio ingestion and a soundtrack track only after its timing/trim/loop behavior is captured |

## Movo Template Catalog and Align Mapping

Movo's 147 template entries were enumerated from the live family browser. The names below are catalog labels; exact variants require reference interaction capture before implementation.

| Movo family | Catalog entries | Align counterparts to reuse or compare | New implementation scope |
|---|---|---|---|
| Frames (29) | Perspective 01–05; Ticker 01–05; Grid 01–05; Zoom 01; Organic 01–13 | Perspective view, Coverflow, Hero Tilt, Slider, Hero Strip, Orb Marquee, Elastic Scroll, Classic Grid, Bento Reveal, Grid Wave, Infinite Grid, Grid Zoom, Infinite Zoom, Zoom Blur | Port variant-specific geometry, timing, and controls; add only variants not expressible by current layouts |
| Orbit (24) | Pure 01–06; Carousel 01–05; Lightroom 01–08; Bloom 01–05 | Orbit, Ring, Double Ring, Helix, Sphere, Glass Carousel, Arc Wheel, Bloom | Reuse circular/card-ring math where appropriate; capture Lightroom and Bloom differences |
| Paper (10) | Paper Ball 01–03; Paper Carousel 01–07 | Paper Roll, Pleated Wall, Page Turn, Card Flip | Add folding, crumpling, and paper-edge behavior only where the rendered variants require it |
| Showcase (6) | Showcase 01–06 | Cubic, Space, Hero Tilt, Immersive, Rack Focus, Exploded View | Compare camera and stage arrangements; add unmatched exhibit compositions |
| Sliders (19) | Slider 01–12; Scale 01–07 | Slider, Prism Slider, Coverflow, Elastic Scroll, Infinite Zoom | Capture movement/scale variants and map each to reusable layout parameters |
| Sphere (14) | Sphere 01–07; Brace 01–03; Generative 01–04 | Sphere, Helix, Tornado, Spiral Collection, Atom, Planetarium | Add brace and generative field layouts if not expressible through existing templates |
| Spinner (14) | Spinner 01–06; Hinge 01–05; Fan 01–03 | Spin, Pinwheel, Turbine, Fan, Page Fan, Flip Trio | Port spinner/hinge/fan variants and their per-template timing/axis controls |
| Stack (8) | Stack 01; Stairs 01; Arc 01; Radial 01; Infinite 01–04 | Stack Shuffle, Cascade, Riffle, Stack Peel, Infinite Grid, Ring | Reuse existing stacks and infinite layouts; add only unmatched distributions |
| Stickers (9) | Poster 01–06; Stickers 01–03 | Stamp, Mood Board, Vinyl Crate | Capture sticker/poster scale, peel/rotation, and placement behavior |
| Twist (6) | Twist 01–06 | Twist Band, Braid, Ribbon Loop, Torus Knot | Reuse ribbon/twist paths where possible; add distinct twist paths as layouts |
| Wheel (8) | Arc 01–03; Wheel 01–05 | Arc Wheel, Wheel, Ferris Wheel, Roulette, Saturn | Reuse wheel/orbit geometry and parameterize radius, tilt, and card orientation |

No exact Movo template names match Align's registry. The counterpart column is a behavior-level shortlist, not a claim of visual parity.

## Implementation Plan

### Phase 1 — Shared template-control contract

Files: `app/src/templates/params.ts`, `app/src/templates/types.ts`, `app/src/ui/panels/ControlsPanel.tsx`, `app/src/ui/panels/sections/index.ts`, `app/src/templates/flareParams.ts`.

- [x] Remove the Flare Duo one-off settings map and render its schema through `Template.params`.
- [x] Avoid duplicate shared Speed/Cards controls when a template declares its own control for that path.
- [x] Derive the shared Cards default from `template.n`, and permit at least that value in the control range.
- [x] Treat unset project values as the schema default when calculating modified state.
- [x] Require `params` on the `Template` type, so each future registered template must declare a schema (the internal fallback uses an empty schema).
- [x] Confirm controls are generated from each template schema without a per-template UI registration change.

### Phase 2 — Complete Align's Classic controls

Files: `app/src/templates/registry.ts`, `app/src/templates/layouts.ts`.

- [x] Add Layout and Motion parameter groups to Classic carousel and consume spacing, drift, and depth in its layout.
- [x] Add Layout and Motion groups to Classic stack for spread, scatter, deck depth, shrink, hold, and throw behavior.
- [x] Add radius, turns, and bob controls to Classic ring.
- [x] Add column, gap, and breathing controls to Classic grid.
- [x] Add spacing, depth, and sway controls to Perspective view.

### Phase 3 — Movo shared animation and composition controls

Files: project state/defaults/migration, `ControlsPanel`, Visual/Animation sections, `buildFrame`, `engine/layout.ts`, and the timeline/preview loop.

- [x] Add shared animation state for duration, alternate, movement (continuous/steps/cycle/random), direction, window, easing curve/intensity/in-out, and preview FPS. Template-specific speed/count controls suppress their shared duplicates.
- [x] Add global card distribution controls for axis, fill, columns, symmetry, fade, and XYZ offsets, applying them in the existing frame-building pipeline.
- [x] Extend displacement to match Movo's selectable Normal/Organic mode while retaining the current per-template wave/displacement parameters.
- [x] Add canvas padding to frame composition without changing exported aspect ratio unexpectedly.
- [ ] Decide whether Movo Cinematic is a distinct look by capturing its actual result; reuse existing shader effects if it is only a preset composition.

### Phase 4 — Port Movo templates in catalog waves

Files: `app/src/templates/catalog/*`, `registry.ts`, and existing layout/effect helpers as needed.

- [x] Register catalog waves A–C: Frames, Sliders, Stack, Orbit, Sphere, Spinner, Wheel, Paper, Showcase, Stickers, and Twist (147 entries total).
- [ ] Replace approximate layout-family mappings with behavior-verified ports; numbered variants have not yet been individually compared against the reference.
- [x] Give every new template a unique stable ID, category, default dimensions/count/duration, a `params` schema with explicit group headers, and a layout function.
- [ ] Do not copy Movo's assets or source; implement from observed behavior and locally owned assets.

### Phase 5 — Canvas elements and media workflows

Files: project data model, defaults/migration, canvas renderer, TextPanel/LogoSection, media ingestion and timeline.

- [ ] Add general canvas element records for independently positioned heading/logo/content objects; preserve Align's semantic title, labels, and brand-logo controls as convenient presets over that model.
- [ ] Add deterministic Magic Layout presets only after the reference's arrangement rules are captured; maintain manual position overrides.
- [ ] Capture Movo audio import, placement, trim, loop, mute, and export-mix behavior before designing an audio track. Align currently has no dedicated soundtrack workflow.

## Verification

- [ ] Manually inspect Controls for every registered template and confirm reference-specific controls match its `params` schema. Local inspection confirms the controls tab renders a selected Movo template schema.
- [x] Confirm each registered template can produce a finite frame descriptor at its declared defaults (engine test matrix includes all 318 templates).
- [ ] Compare representative Movo variants from each family at matching frame ratio and media; do not mark a family complete from names alone.
- [ ] Inspect save/open migration for new shared animation and canvas-element state.
- [ ] Capture desktop and narrow layouts for the catalog, controls inspector, and canvas-element tools.
