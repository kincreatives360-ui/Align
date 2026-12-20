# IMPLEMENTATION: MOVO template parity

**Mode:** A — codebase implementation roadmap  
**Depth:** Deep  
**Reference:** [Movo editor, Perspective 01](https://movo.video/editor?variant=perspective-01)  
**Evidence captured:** 2026-12-04, public editor/catalog, approximately 1366×768 viewport  
**Local renderer:** `app/src/engine/buildFrame.ts` → `app/src/render/Renderer.ts`

## Objective and parity definition

Replicate all 147 catalog variants inventoried below as selectable local templates. Each variant must reproduce its default composition and controls, respond to supported parameter changes, and render the same animation at matching timestamps with the same media, canvas ratio, and viewport. “Looks similar” is not acceptance: parity requires measured frame comparisons and verified loop behavior.

This is a clean-room implementation roadmap. Use the observed UI, captured screenshots, and measurements as behavioral evidence; do not copy Movo source code or proprietary assets.

## Evidence labels and confidence

- **[OBSERVED]** The catalog has 147 entries across 11 families. Names/counts were read from the editor. A profile-capture pass recorded inspector inputs/options and duration for 141 entries. Six had incomplete captures: Lightroom 05–07, Showcase 01, Arc 02 and Arc 03. Two Arc entries matched only one card during selection; the remaining four hit UI timeouts. The family totals and representative setting values below were directly observed.
- **[OBSERVED]** The public editor uses canvas elements for card thumbnails and a large stage. Its static asset paths indicate a Next.js build. The browser console emitted `THREE.Clock` deprecation warnings from a Movo chunk, confirming an executing Three.js code path. The exact scene graph, shader/material implementation, and renderer configuration remain unknown.
- **[OBSERVED]** The local app has a template registry and `Template`/`CardPose` model. `buildFrame.ts` resolves animation state and template layout into poses; `Renderer.ts` draws through the local WebGL2 renderer. These are local-app facts, not claims about Movo internals.
- **[INFERRED]** The catalog’s families are useful implementation boundaries, but names alone do not prove shared geometry or code. The same family may include unrelated render rules.
- **[UNKNOWN]** Exact per-variant pose equations, motion curves, random-seed rules, shape/deformation algorithms, media loading behavior, and export defaults have not been established. The Three.js warning identifies a runtime dependency, but does not expose exact material/shader behavior. Do not label the work pixel-exact until those are measured.

## Current registry gap

An exact-name/variant search in `app/src/templates/registry.ts` found no Movo variant IDs. The local registry has broad conceptual analogues—such as orbit, sphere, wheel, stack, fan, slider, and paper effects—but they are not parity implementations. Treat all 147 catalog entries as missing exact variants, even where a local template may provide a useful starting point.

Likely reuse candidates for investigation (not equivalence claims):

| Movo family | Possible local starting points | Main parity risk |
|---|---|---|
| Frames | slider, coverflow, elastic, orb-marquee | Grid fill, perspective, camera, and ticker motion may differ per variant |
| Orbit | orbit, ring, double-ring, cylinder, sphere, helix, wheel | Face mode, wrap, rotation, fade, and depth ordering |
| Paper | paper-roll, crumple, pleats, mosaic | Deformation/material behavior and time-varying folds |
| Showcase | cubic, hero-tilt, gallery-walk, page-fan | Exact path, depth, and shadow profile |
| Sliders | slider, scale, coverflow | Focus, alignment, scaling, and transition timing |
| Sphere | sphere, planetarium, sculpture layouts | Distribution and orientation of cards on the surface |
| Spinner | spin, ferris, fan, hinge-like layouts | Per-card phase, hinge axis, and loop curve |
| Stack | stack-shuffle, fan, masonry, grid-wave | Ordering, depth, stagger, and randomized layout |
| Stickers | generic card layouts and material primitives | Curl, peel, stroke, backface, and reshuffle determinism |
| Twist | twist-band, twist-tower | Twist axis, profile, and phase progression |
| Wheel | wheel, ferris, arc | Arc geometry, orientation, and motion phase |

## Catalog inventory (all exact variants currently missing)

### Frames — 29

Perspective 01–05; Ticker 01–05; Grid 01–05; Zoom 01; Organic 01–13.

### Orbit — 24

Pure 01–06; Carousel 01–05; Lightroom 01–08; Bloom 01–05.

### Paper — 10

Paper Ball 01–03; Paper Carousel 01–07.

### Showcase — 6

Showcase 01–06.

### Sliders — 19

Slider 01–12; Scale 01–07.

### Sphere — 14

Sphere 01–07; Brace 01–03; Generative 01–04.

### Spinner — 14

Spinner 01–06; Hinge 01–05; Fan 01–03.

### Stack — 8

Stack 01; Stairs 01; Arc 01; Radial 01; Infinite 01–04.

### Stickers — 9

Poster 01–06; Stickers 01–03.

### Twist — 6

Twist 01–06.

### Wheel — 8

Arc 01–03; Wheel 01–05.

## Render model to target in this codebase

The current app’s rendering flow is suitable for a clean-room port:

1. A registry entry provides a stable ID, display name, family/category, default parameter profile, control metadata, and layout function.
2. The editor state supplies media, canvas ratio, user overrides, and animation settings.
3. `app/src/engine/buildFrame.ts` resolves normalized clip time/phase and calls template layout for each card, applying the app’s distribution, camera, face, shape, and motion stages.
4. Template layout returns `CardPose` values (position, rotation, scale, opacity, blur and supported deformation fields).
5. `app/src/render/Renderer.ts` renders those poses on the local WebGL2 stage.

Preserve a pure, seekable frame function in the implementation: `frameAt(templateId, params, media, time, viewport) -> FrameDescriptor`. Any randomness must come from an explicit seed and stable card index, never ambient randomness during rendering. A frame requested at the same time and state must produce the same output.

Do not force every Movo concept into existing generic distribution options. First identify which effects fit the local pose contract. If a template requires a new deformation/material primitive, add it deliberately to the pose and renderer stages instead of hiding it in a layout approximation.

## Measured representative profiles

These are captured defaults for representative variants, useful as calibration fixtures. They are not substitutes for the unreported per-variant profiles.

| Variant | Captured controls/defaults |
|---|---|
| Perspective 01 | 4:5 selected; size 505 px; 18 cards; gap 62 px; columns 9; symmetry/fade 0%; X −38, Y −19, Z 17; camera zoom 102.5%, perspective 164; 45 s; alternate on; continuous/forward; speed 2; linear easing; shadow off |
| Ticker 01 | Size 503 px; 18 cards; gap 61 px; rows 9; X/Y/Z 0; zoom 102.5%, perspective 168 |
| Pure 01 | 18 cards; contrast 0%; corner 10%; flat/wrap surface; cover/billboard face; rotation 0°; gap 35%; diameter 0; fade 30% alpha; front/back show; X −10, Y −10, Z 50; zoom 100%, perspective 300 |
| Paper Ball 01 | 9 cards; crumple 0.9; memory 0; density 16; sharpness 1; texture 0.35; single/double faces; 6 variants; tilt 0.4; zoom 125%, perspective 2000; shadow off |
| Organic 01 | Size 251 px; 36 cards; corner 25%; gap 26 px; rows 24; symmetry 50%; X −5, Y 10, Z 30; organic displacement; wave/globe style; flat/wrap; curvature 20; radius 400 px; zoom 175%, perspective 2000 |
| Showcase 01 | 7 cards; size 702; corner 10%; gap 134%; angle −51°; X 30, Y/Z 0; zoom 100%, perspective 139; shadow on (offset 0/15 px, blur 100 px, opacity 25%, multiply) |
| Stickers 01 | 17 cards; size 50; corner 20%; roll 90°; curl 15%; spread 42%; normal/random angle and amount; peel 0°; white color; stroke 0 |
| Slider 01 | 5 cards; size 350; corner 10%; gap 11%; start/center/end alignment; focus off; zoom 100%; camera offsets 0 |
| Generative 01 | 100 cards; size 100; contrast 150%; corner 10%; cover/billboard; diameter 700; fade 0%; X/Y/Z 0; zoom 450, perspective 2000; shadow off |

## Step 0 evidence completion (2026-12-04)

**[OBSERVED]** The six previously incomplete profiles were recaptured in the editor. Lightroom 05: 6 cards, 0% contrast/corner, flat/wrap surface, cover/billboard, rotation 0°, gap 15%, diameter 120, bloom/fade 0%, X/Y/Z 0, zoom 125%, perspective 2000; animation duration 18 s, action 3 s, pause 0 s. Lightroom 06 uses the same layout values with rotation 90° and Z −90°, duration 18 s. Lightroom 07 uses 12 cards, diameter 58, zoom 37%, otherwise the same base orbit controls, duration 36 s. All three expose direction, cycles, easing, and in/out controls.

Showcase 01: 7 cards, size 702, corner 10%, gap 134%, angle −51°, X 30/Y/Z 0, zoom 100%, perspective 139, shadow enabled with 0/15 px offset, 0 spread, 100 px blur, 25% opacity, black Multiply. Its animation profile is action 0.8 s, pause 0.25 s, duration 9.45 s, direction Right/Left, stagger enabled at 0.05 s, Pull/Push mode, 50% easing intensity.

Wheel Arc 02: 8 cards, size 500, corner 10%, gap 20, diameter 2500, zoom 75%, shadow on (0/15 px, 0 spread, 100 px blur, 25% opacity, black Multiply); duration 13.5 s, action 1.09 s, pause 0.25 s, forward/reverse, Normal/Boomerang, stagger on at 0.05 s, Pull/Push. Wheel Arc 03 has the same composition defaults and 13.5 s duration.

**[OBSERVED]** Representative motion was seek-sampled at 0, 25%, 50%, 75%, and 99% of each displayed timeline using the default demo media and 4:5 stage. Captured timeline durations: Perspective 01 45 s; Organic 01 11.75 s; Pure 01 20 s; Paper Ball 01 18 s; Showcase 01 9.45 s; Slider 01 13 s; Sphere 01 30 s; Spinner 01 12 s; Stack 01 13.5 s; Stickers 01 36 s; Twist 01 14 s; Wheel Arc 01 4.2 s. The samples show materially different motion and presentation across families; they are not enough to derive all 147 layout functions.

**[OBSERVED]** Slider 01's Focus switch reveals Contrast (50%), a Focus position selector (Start/Center/End), and Isolation (Off/On). With Focus enabled, the selected focus position enlarges its card and reduces neighboring cards; Isolation On leaves only the focused card visible. The local port now exposes these controls conditionally and maps focus scale/isolation into its slider layout; exact scale curves and phase alignment still need frame measurements.

**[OBSERVED]** Poster 01 rendered a black/empty stage at all five sampled phases in the public editor session while its controls showed 8 cards, size 150, roll 0°, peel 50°, and Normal angle. Stickers 01 rendered the scattered cards. Poster 01 is tracked as a specific unresolved case and must be retried with a fresh session/media state before treating blank output as intended behavior.

## Implementation audit — 2026-12-04

**[OBSERVED]** The local catalog now registers 147 variants in 11 categories, and the local app can select Perspective 01. The dev preview and reference editor were opened in separate browser tabs. The local project frame was explicitly set to 4:5 and its playhead restarted before visual inspection.

**[OBSERVED]** The reference Perspective 01 inspector reports 18 cards, size 505 px, 62 px gap, 9 columns, 0% corner, Squircle shape, and a 4:5 canvas. A live reference frame showed a close, rotated perspective arrangement. The local preview showed a mostly axis-aligned grid with materially different visible card placement and scale. The reference frame was captured mid-play while the local frame was at the start, and the demo media sets differ, so this is a qualitative mismatch finding, not a pixel-diff score.

**[OBSERVED]** The clean-room family layout initially consumed measured pixel and percentage controls as world-unit scalars. This made values such as 62 px gap and 42% sticker spread produce out-of-scale poses. `movoLayout.ts` now normalizes frame gaps against card size and percentage gaps/spread/curl to unit fractions. This corrects unit handling only; it does not establish trajectory, geometry, camera, material, or pixel parity.

**[OBSERVED]** Perspective 01's `Fill` control is set to Yes and its inspector reports 9 columns; the default media count is 18. The local model previously rendered only the 18 entries, leaving uncovered areas where the reference shows a repeated wall. The local port now uses the existing fill contract to repeat media into a deterministic 9×9 grid, and uses the measured pixel perspective/zoom and plane orientation values in the local camera/layout. The fill count and gap units have focused regression checks.

**[OBSERVED]** Perspective 01 has Squircle selected and 0% corner radius. The local template now stores its observed shape/radius in style state and renders a superellipse silhouette in the card face and shadow shaders. Its 4:5 frame and animation profile are loaded on selection. The default stage is set to black based on the reference capture's visible gaps; treat this background color as **[INFERRED]** because the editor did not expose its underlying canvas color value.

**[INFERRED]** MOVO's displayed Perspective 01 duration is 45 seconds even with Alternate enabled. Align previously doubled its timeline duration for alternate motion. Movo clip length now follows the displayed duration while `animationPhaseAt` retains alternate motion. This is based on the observed timeline and control state, but the five-phase reference samples are not yet dense enough to confirm the alternate/speed interaction.

**[OBSERVED]** At a 22.5-second seek on both editors, Perspective 01 still has major composition and motion differences. The local stage remains visibly different in card placement, scale, filled coverage, and media assignment. The demo media sets differ, so this capture is a qualitative frame audit and not a pixel metric.

**[UNKNOWN]** Exact per-variant card profiles and controls remain incomplete for most of the 147 variants. The current family formulas and unprofiled defaults are approximations. The local demo media differs from the reference's 18-item media set. No aligned pixel comparison or full 147-template acceptance sweep has been completed. The parity gate remains open for all 147 entries.

Step 0’s initial gates (recapture the six incomplete profiles and obtain representative five-phase captures across all 11 families) are complete. The profile pass has 147/147 variants visited; retain the detailed values and screenshots as reference fixtures as they are converted into the local machine-readable catalog. The remaining exactness gate is per-variant equation/control capture and pixel/geometry comparison.

The catalog also exposed the general animation controls on Perspective 01: duration, alternate, movement type (continuous/steps/cycle/random), direction, speed, window, tilt, easing intensity/curve, in/out, and target FPS. Confirm control availability and semantics separately for each variant; do not assume every family has the same controls.

## Roadmap

### 0. Close the evidence gaps

**Work:** Retry the six incomplete inspector captures. For every variant, save a normalized profile containing defaults, control labels/types/ranges/options, duration, animation mode, and screenshot. For representative and exceptional variants, record stage screenshots at `t = 0, 0.25T, 0.5T, 0.75T, 0.99T`, plus a short capture across the loop boundary. Use a fixed set of media and fixed viewport/canvas ratio. Change one control at a time and record the resulting frame delta.

**Acceptance:** 147/147 profile records, no ambiguous selector/card matches, source screenshot per record, and known UI values in a machine-readable fixture. Each apparent motion mode has seekable time samples. Record uncertain behaviors as open questions rather than filling them in by intuition. **Current status:** initial six missing profiles and family representative captures are complete; full profile normalization, per-variant trajectory evidence, and the Poster 01 retry remain open.

### 1. Define the local catalog/profile schema

**Likely targets:** `app/src/templates/types.ts`, `app/src/templates/registry.ts`, and a new `app/src/templates/movo/` catalog area.

**Work:** Define stable IDs such as `movo.frames.perspective-01`; keep display labels separate from IDs. Store family, default parameters, control definitions, camera/material defaults, supported media count, aspect behavior, animation defaults, and implementation status. Keep reusable controls/profile data declarative and layouts as pure functions. Make missing or unsupported parameters visible during development rather than silently ignored.

**Acceptance:** All 147 IDs resolve, are unique, expose the right defaults and controls, and can be previewed through the existing template selection flow. Profiles serialize and reload without changing values.

### 2. Establish frame and comparison tooling

**Likely targets:** `app/src/engine/buildFrame.ts`, a small local frame-capture utility, and a new `docs/movo-parity/` fixture directory.

**Work:** Make normalized time/frame seeking deterministic; capture PNGs using a fixed viewport, fixed device scale, fixed media fixture, and fixed camera. Save reference/replica pairs with per-frame difference images and metrics. Measure stage bounds, card bounds, center positions, rotations, occlusion order, and alpha as well as pixels.

**Acceptance:** Repeated captures of the local app at the same timestamp are byte-identical or differ only within a documented renderer tolerance. The comparison utility reports aligned dimensions, image difference, and frame timestamp.

### 3. Implement geometric families on the pose contract

**Suggested order:** Frames/Sliders → Showcase/Stack → Orbit/Sphere/Wheel/Spinner/Twist. This order starts with planar arrangements before depth-heavy motion.

**Likely targets:** family modules under `app/src/templates/movo/`, `app/src/engine/buildFrame.ts`, and camera/distribution helpers as needed.

**Work:** Build one measured variant at a time, identify shared layout primitives from evidence, then parameterize only behavior that is actually shared. Match card center, dimensions, orientation, depth/occlusion, opacity, camera framing, and motion phase. Keep variant exceptions explicit. Implement all 128 geometric/non-specialty entries: Frames 29, Orbit 24, Showcase 6, Sliders 19, Sphere 14, Spinner 14, Stack 8, Twist 6, Wheel 8.

**Acceptance:** Each variant passes static-frame comparisons at all five sampled phases, control perturbation comparisons, repeatability checks, and loop-boundary checks. No family-wide approximation is accepted in lieu of per-variant review.

### 4. Add deformation and special surface behavior

**Likely targets:** `app/src/templates/types.ts`, pose/deformation stages in `app/src/engine/buildFrame.ts`, `app/src/render/Renderer.ts`, and the relevant shader modules.

**Work:** Implement remaining 39 specialty entries: Paper (10) and Stickers (9), plus any special deformation/material behavior discovered in other families. Measure whether bends/curls are time-dependent, how texture/face settings interact, and whether reshuffle/variants use stable seeds. Extend `CardPose` or renderer material inputs only for verified required behavior. Keep controls (crumple, memory, density, sharpness, texture, curl, peel, stroke, backface) connected to visible output.

**Acceptance:** Each surface control has a demonstrated effect matching reference screenshots; identical seed/state/time reproduces the same shape and card assignment. Face visibility, fold/curl silhouette, shading, and shadows are compared across representative angles and timestamps.

### 5. Wire profiles into editor controls and presets

**Likely targets:** template selector/profile editor components under `app/src/`, plus registry/profile modules.

**Work:** Generate editor controls from profile metadata where possible. Match labels, units, defaults, ranges, toggles, and option ordering captured in Step 0. Implement reset behavior, randomization/reshuffle semantics, ratio choices, shadow settings, and variant-specific camera controls. Avoid a generic panel that exposes irrelevant controls.

**Acceptance:** Selecting each catalog entry loads its default state; reset restores the captured defaults; every visible control affects only its intended parameter; saved/reopened state preserves overrides.

### 6. Verify export and runtime consistency

**Likely targets:** existing export/render entry points and the deterministic frame API.

**Work:** Ensure preview, frame capture, and export all call the same frame builder and renderer configuration. Determine the reference’s frame rate, dimensions, loop endpoints, and encoding only if export parity is in scope; those settings are currently unknown. Profile representative high-card-count scenes and avoid per-frame allocation/random work that causes drift or dropped frames.

**Acceptance:** The same frame at a given timestamp matches between preview and exported frames. A full loop has no discontinuity beyond the measured reference. Performance is recorded for worst-case observed card counts, including 100-card Generative 01.

### 7. Run the parity sweep and close variants individually

**Work:** Compare every one of the 147 templates at default settings and canonical timestamps. Add targeted sweeps for each unique control, ratio, front/back mode, and shadow/material option. Keep an explicit ledger of pass/fail and remaining visual delta by variant.

**Acceptance:** No variant is marked complete based only on family resemblance. Required default views meet a declared image-difference threshold, geometry measurements stay within declared tolerances, animation phase and loop continuity match, and all exposed controls have parity evidence. The threshold must be set from repeat-capture noise and documented before the final sweep.

## Risk register / unresolved measurements

1. **Motion curves and equations:** thumbnails and a few sampled frames do not identify interpolation or trajectory. Capture denser time samples around transitions and loop boundaries before tuning.
2. **Renderer identity:** browser evidence shows canvases but does not establish WebGL/2D, shader stack, or compositing. Recreate output behavior without claiming backend equivalence.
3. **Randomness:** Generative 01 and Stickers controls suggest random layouts; seed persistence and reshuffle rules are unknown.
4. **Deformation:** Paper and sticker thumbnails imply non-rigid surfaces, but time-varying geometry and texture response require direct control experiments.
5. **Incomplete profiles:** Lightroom 05–07, Showcase 01, Arc 02/03 need clean recapture before implementation defaults are frozen.
6. **Responsive behavior and media:** one viewport and bundled demo media were inspected. Different aspect ratios, user media, loading/fallback behavior, and crop rules require their own fixtures.
7. **Export semantics:** no export codec, dimensions, frame-rate, or loop endpoint contract was verified.

## Suggested delivery slices

1. Evidence pack + 147 normalized profiles + capture-comparison tooling.
2. Registry integration and editor selection for all 147 IDs with accurate default controls.
3. Geometry parity for Frames, Sliders, Showcase, and Stack.
4. Depth-layout parity for Orbit, Sphere, Spinner, Twist, and Wheel.
5. Paper and Stickers deformation/material parity.
6. Full 147-variant parity sweep and export consistency.

Each slice should produce reviewable reference/replica frame pairs and a variant ledger. Start implementation only after the incomplete profiles and representative motion captures in Step 0 are available; otherwise exact defaults and trajectory work will be built on guesses.
