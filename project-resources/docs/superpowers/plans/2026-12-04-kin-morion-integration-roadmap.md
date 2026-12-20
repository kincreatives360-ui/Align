# Kin-Morion Integration Roadmap

> **For agentic workers:** Use the executing-plans workflow to carry out these tracks task by task. Keep the inventory first; do not copy a source template or effect before its Align gap is recorded.

**Goal:** Bring every Kin-Morion template, setting, and effect that Align lacks into Align while preserving Kin-Morion’s observable defaults, controls, timing, and rendered behavior.

**Architecture:** Keep Align’s React, Zustand, typed template, and custom WebGL2 renderer architecture. Translate Kin-Morion’s frame-indexed pixel-space template transforms into Align’s normalized-world `Template.layout`/`CardPose` pipeline; extend the renderer and persisted state only for inventoried behaviors that Align cannot express. Port effects into the existing WebGL pipeline, adding ordered passes only where a source effect actually needs them.

**Tech Stack:** TypeScript, React, Zustand, Vite, WebGL2 / GLSL, Vitest.

**Spec:** User request in chat; source snapshot is `kincreatives360-ui/Kin-Morion` `main` at `696dca205ded49536e78a0edecc371dfda97a584` (private repo; inspect source read-only).

## Global Constraints

- Preserve Align’s current public template and project-state contracts unless the inventory shows a source behavior those contracts cannot represent.
- Do not add Three.js, Pixi, or another rendering framework to Align; use its existing custom WebGL2 renderer.
- Preserve the existing uncommitted MOVO changes; treat MOVO parity as a separate, still-unverified effort.
- Keep scene rendering deterministic from frame/time inputs so preview and export produce the same frame.
- Do not claim exact parity until every imported preset/effect has its defaults, controls, and representative rendered frames compared against the pinned Kin-Morion source.
- Keep Kin-Morion source ownership/provenance attributable; do not import unrelated assets or secrets.

## Review Focus

- Missing or malformed saved control values: imported templates must resolve declared defaults without mutating shared objects.
- Canvas aspect and card aspect changes: pixel-space recipes must preserve alignment and crop across supported frame shapes.
- Variable and derived layer counts: scene cards, previews, and exports must agree on the actual count.
- First, middle, last, and loop-boundary frames: cyclic templates remain seamless and lifecycle templates preserve their entrance/exit phases.
- Effect order, alpha, and export determinism: effects must match preview and export without changing transparent output unexpectedly.

---

## Fit Inventory

The Kin-Morion catalog has about 60 template modules plus a registry that combines their variants, applies camera controls/default resilience, filters hidden catalog items, and derives layer counts. A module count is not the number of catalog presets. The first track must capture the actual registered preset IDs and their control definitions from the pinned source.

Its template modules cover arc, blank, bloom, box, carousel (including reference and 3D variants), coverflow, deck, field, flicker, flip, grids, gallery, globe, gravity, helix, isometric, lattice, magazine, orbit, parallax, proximity, reveal, revolve, rings, scale, scatter, showcase, spin, spiral, spotlight reel, stack, stickers, stories, surface, ticker, tour, tube, unwoven, wheel, wipe, and zoom families. The registry also contains one-off variants from modules such as `interactiveCards`, `premium3d`, `refScene3d`, and `variant`.

Align’s catalog already has carousel, transition, ring, stack/grid, 3D showcase, glass, gallery, kinetic, sculpture, choreography, and MOVO families. That establishes conceptual overlap only; exact preset overlap must be computed by registry ID and then reviewed by behavior. Align’s relevant contracts are `app/src/templates/types.ts` (`Env`, `CardPose`, `Template`), `app/src/templates/registry.ts`, `app/src/templates/params.ts`, and `app/src/engine/buildFrame.ts`.

Kin-Morion’s per-layer 2D transform carries pixel `x/y`, rotation, uniform and non-uniform scale, skew, pivot, dim, clip, taper, alpha, and depth. Its optional 3D transform adds z, Euler/quaternion rotation, thickness, material/shadow values, bend, curl, corner peel, sticker roll, and unwoven deformation. Align’s `CardPose` already covers position, Euler rotation, scale, opacity, blur/brightness, bend, dimensions, image assignment, and select deformation values. The exact inventory will flag absent pose fields and renderer support instead of assuming similarly named fields are equivalent.

Kin-Morion’s controls include slider, toggle, pills, select, direction, color, XY pad, upload, and text, with option groups, conditional visibility, advanced controls, sections, units, and precision. Align currently has range, segment, select, toggle, color, text, and header controls. Add only missing control types needed by imported templates/effects. Align’s project model already contains animation, frame, export, media, composition, and style state; map every Kin setting to an existing field or record why a new persisted field is required.

Kin-Morion registers 14 effects: `bloom`, `blur`, `grain`, `halftone`, `liquidGlass`, `pixelate`, `posterize`, `rgbSplit`, `scanlines`, `tiltShift`, `vignette`, `wave`, `depthOfField`, and `lensDistortion`. Align’s `StyleTree.fx` already has grain, vignette, bloom, chroma, contrast, saturation, and exposure; its shader also has edge glass and localized lens behavior, and its card style has blur/depth settings. These are candidates for parameter-level comparison, not automatic equivalents. Kin-Morion effects have controls, GLSL uniforms, and optional ordered shader passes; Align currently renders one combined post shader.

Kin-Morion’s template context uses absolute frame, fps, duration, lifecycle progress, and easing. Align’s template context uses loop phase, normalized layout dimensions, deterministic per-card random, and a build-frame camera. Port formulas into Align’s time/space semantics rather than passing the source context through unchanged.

## Planned Files

- Create: `docs/superpowers/plans/2026-12-04-kin-morion-integration-roadmap.md` — this roadmap.
- Create: `docs/superpowers/plans/kin-morion-parity-inventory.md` — generated/maintained source-to-Align matrix of template IDs, controls, settings, effect IDs, and implementation status.
- Modify: `app/src/templates/catalog/*.ts` — missing template recipes grouped with Align’s existing catalog families.
- Modify: `app/src/templates/types.ts`, `app/src/state/controls.ts`, and their UI consumers — only for required missing control or pose vocabulary.
- Modify: `app/src/state/types.ts`, `app/src/state/defaults.ts`, and `app/src/state/migrate.ts` — only for missing persisted settings/effect state, including a schema migration when needed.
- Modify: `app/src/engine/buildFrame.ts`, `app/src/render/Renderer.ts`, and `app/src/render/shaders/*.glsl.ts` — only for missing transform/effect behavior.
- Modify: `app/src/templates/registry.ts` and its tests — register imported templates and enforce unique, complete IDs/defaults.
- Add focused tests next to the affected catalog, state, engine, and renderer code.

## Track 0: Produce the Exact Gap Matrix

**Deliverable:** `docs/superpowers/plans/kin-morion-parity-inventory.md` lists every source preset ID and every source effect ID, classifies it as `already equivalent`, `partial`, or `missing`, and names the Align behavior/file that supports that classification.

- [ ] Read the pinned `templateList`, `effectList`, control definitions, settings/state definitions, renderer adapters, and geometry helpers from Kin-Morion.
- [ ] Record every template ID, display/group metadata, hidden status, default easing, layer-count behavior, controls (type, key, default, min/max/step/options/visibility), transform fields, and camera behavior.
- [ ] Record every effect ID, default controls, uniform mapping, shader pass count/order, scope, and alpha behavior.
- [ ] Extract Align’s current registered IDs, control schemas, persisted state/defaults, shader uniforms, and renderer capabilities from the workspace.
- [ ] Compare by exact IDs first, then compare behavior for conceptual overlaps; do not mark matching names as equivalent without matching controls/defaults/render behavior.
- [ ] Record the current MOVO catalog as existing Align work but explicitly mark its exact visual verification as outstanding.
- [ ] Review the matrix and split items into direct recipe ports, control/state work, single-pass shader work, multi-pass/geometry work, and already-covered behavior.

## Track 1: Port Missing Template Recipes

**Goal:** Add all catalog-visible Kin-Morion templates not already equivalent in Align, retaining each preset’s identity, group/order, default count/aspect/timing/easing, controls, and behavior.

- [ ] For each candidate family, write a focused failing layout test before changing the recipe. Assert representative poses at start, midpoint, end, and loop boundary, including the source defaults and at least one changed control.
- [ ] Port the recipe into `app/src/templates/catalog/<family>.ts` using the existing pure `(i, P, Env) => CardPose` interface; preserve source control paths/defaults/ranges/units/options and source catalog names where they do not collide with an existing equivalent.
- [ ] Convert source pixel positions to Align world units using the resolved card/canvas dimensions. Convert frame/time/lifecycle math to Align’s `Env.p`, duration, and easing behavior without introducing wall-clock state.
- [ ] Add only necessary `CardPose`/renderer fields for unsupported source fields such as clip/taper/pivot, and test rendering consequences before using them in catalog recipes.
- [ ] Register the template and category in `app/src/templates/registry.ts`; ensure every source-visible preset is addressable and picker ordering is stable.
- [ ] Compare the source and Align at the same dimensions, media, settings, and normalized times; adjust defaults/formulas until every recorded sample matches. Keep screenshots or numeric pose comparisons with the inventory entry.

## Track 2: Port Missing Settings and Controls

**Goal:** Expose the Kin-Morion settings required by imported templates/effects while keeping existing Align project files valid.

- [ ] Add failing control/default tests for source control types not represented by Align (initial candidates: direction picker, XY pad, and upload); add only types referenced by the gap matrix.
- [ ] Extend `ControlDef` and its existing inspector renderer so defaults, ranges, units, advanced sections, option groups, and `visibleWhen` conditions work from schema data.
- [ ] Map Kin global settings onto existing `AnimationState`, `FrameState`, `ExportSettings`, `MediaState`, `StyleTree`, or template params wherever semantics match; list any deliberate semantic mismatch in the inventory.
- [ ] Add persisted state only for settings that have no equivalent. Update defaults, hydration/migration, reset behavior, serialization, undo/history, and export consumers together.
- [ ] Verify old projects with missing fields load with defaults and retain their saved values when edited; verify new settings persist through save/reopen and participate correctly in undo/redo.

## Track 3: Port Effects

**Goal:** Match each Kin-Morion effect that is not already behaviorally equivalent, including its controls and compositing order.

- [ ] Add an effect parity test fixture from each source effect’s defaults and control values; classify source effect passes and scope from the inventory.
- [ ] Port one-pass effects into the existing WebGL2 post shader where that preserves Kin-Morion’s controls and compositing behavior. Initial likely candidates are halftone, pixelate, posterize, scanlines, tilt shift, wave, and RGB split; confirm each against source code before implementation.
- [ ] Reconcile bloom, blur, grain, vignette, liquid glass, depth of field, and lens distortion control-by-control. Keep existing Align behavior where it is equivalent; implement missing controls/math where it is only partial.
- [ ] If any source effect requires separate shader passes, add a bounded ping-pong pass path in `Renderer` with typed effect state and deterministic frame-derived time. Do not add a generic effect framework if the source inventory can be implemented in the existing combined shader.
- [ ] Verify each effect at default, zero/off, and representative maximum values; compare preview and export output, transparent output, effect order, and resolution changes.

## Track 4: Complete Geometry and 3D-only Presets

**Goal:** Make source 3D presets render with their required camera, material, and mesh behavior in Align’s WebGL2 renderer.

- [ ] Use the Track 0 matrix to identify presets that require capabilities absent from `CardPose`/the current card and side shaders; do not port source renderer scaffolding.
- [ ] Add regression tests for each missing mesh behavior (including edge-on cards, card back faces, clipping/taper, bend/curl/peel, and unwoven geometry only where used by catalog-visible presets).
- [ ] Extend `CardPose` and the existing mesh/shader pipeline minimally for those behaviors; keep ordinary flat cards on the existing fast path.
- [ ] Port the associated template recipe and camera profile, then compare at the same source camera, canvas size, media, lighting/material controls, and times.
- [ ] Check preview/export parity and confirm no dependency on Kin-Morion’s Three.js/Pixi renderers remains.

## Track 5: Catalog and Fidelity Sign-off

**Goal:** Ensure imported behavior fits the codebase and matches the pinned source for every feature in scope.

- [ ] Run focused template/control/effect tests as each track lands, then the full Align test suite, typecheck, and production build.
- [ ] Compare every matrix entry marked imported in a browser at fixed canvas dimensions and captured timestamps; include at least one non-default control state per configurable template/effect.
- [ ] Confirm imported template/effect IDs are unique, all declared defaults exist, no effect/control is orphaned, and saved projects remain backward-compatible.
- [ ] Update the inventory with final `matched`, `known difference`, or `not yet ported` status and evidence. Exact-parity sign-off requires no unreviewed item.

## Self-Review

- The catalog and effects are independent subsystems; they remain separate tracks so each can be reviewed and verified on its own.
- No exact count of catalog presets is assumed: the source has dozens of modules whose variants are composed by `templateList`; Track 0 records the actual registry.
- The roadmap does not claim all Kin-Morion settings are missing. It requires exact field/control comparison before extending Align state.
- The roadmap preserves existing MOVO changes and does not mark their earlier visible Paper Carousel mismatch as resolved.
- The source uses a private repo without a visible license file; the current GitHub page shows the workspace account owns it. Preserve source attribution and inspect file provenance during Track 0 before moving literal code or assets.
