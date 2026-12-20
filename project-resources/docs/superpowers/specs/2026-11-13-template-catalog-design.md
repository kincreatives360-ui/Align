# Template Catalog Parity Design

## Intent

Make the Align app's template catalog complete against the archived source for
`https://aligncanvas.com/create`. The current catalog explains the reported
missing-template issue: the reference contains 166 distinct template IDs, while
the app contains 44; 39 IDs overlap and 127 reference templates are missing.
The source is split across the base, X, Y, and choreography scripts. The live
catalog has 11 categories: Signature (10), Transitions (10), Carousel & Slider
(16), Ring & Orbit (17), Stack & Grid (20), 3D Showcase (11), Liquid Glass (4),
Infinite Gallery (13), Kinetic (14), Sculpture (11), and Choreography (40).

The user wants all templates implemented and fully wired, including templates
marked Pro on the live page, with no subscription gating in this app.

## Goals

- Make every one of the 166 reference template IDs discoverable in the app,
  under the corresponding catalog category.
- Implement each template's actual layout, animation timing, parameter controls,
  fill behavior, camera, and appearance defaults where present in the source;
  do not use placeholder layouts for missing entries.
- Keep template selection, saved projects, preview, and export working through
  the app's existing typed registry and frame-building pipeline.
- Preserve the five app-only template IDs (`carousel-classic`, `grid-classic`,
  `perspective-classic`, `ring-classic`, and `stack-classic`) so existing
  projects and current functionality are not discarded.
- Preserve current user-authored work and existing fixes, especially Flare Duo.

## Non-goals

- Rebuild or embed the archived website, its page shell, or its UI.
- Add subscription, account, or entitlement behavior.
- Redesign the editor or alter unrelated media, rendering, or export features.
- Delete the existing app-only templates or change their persisted IDs.

## Constraints and findings

- The app uses `Template`, `Env`, `CardPose`, typed controls, `registry.ts`,
  `layouts.ts`, and `buildFrame.ts`; the archive is JavaScript and is reference
  material, not a runtime dependency.
- The app's current category union and list do not cover the reference's 11
  category IDs.
- `Template.camera` exists but `buildCamera` currently uses only the global
  camera settings. `Template.style` exists but `buildFrame` currently takes
  only project style. The layout environment also does not initially set every
  value declared by `Env` (including `mb`). These gaps must be addressed where
  source templates depend on them.
- Template controls already support parameter definitions, and the frame
  builder already supports fill callbacks and most card-pose fields. The
  archived control objects use a different shape (`key`, group markers,
  `seg` options as maps, and source-specific range units), so porting must
  normalize them into the app's typed control schema. Reuse the existing
  renderer and control widgets rather than creating parallel systems.
- The five app-only templates currently use legacy categories. Keep their IDs
  and map them into the closest canonical category so the catalog can use the
  live 11-category structure without leaving stale/empty category groups.

## Implementation approach

Use the archived scripts as the behavioral source and port their template
definitions and layout algorithms into app-side typed modules. Reuse the
existing layout helpers when their semantics match; do not load archived
scripts or HTML at runtime. Keep the existing 39 matching implementations and
Flare Duo behavior unless parity checks reveal a specific discrepancy.

Update the typed category/catalog model to the 11 canonical groups, preserve
the five app-only templates as described above, and ensure IDs remain unique.
Wire source-defined controls/defaults, fill and media-slot behavior, custom
cameras, and template appearance defaults through the existing state and
rendering flow. User-selected visual settings must remain usable over template
defaults; selecting a template must not silently erase user media or unrelated
project settings.

## Validation and acceptance

- A catalog regression test verifies all 166 reference IDs are present,
  template IDs are unique, every category is listed, and every entry has a
  usable layout.
- Focused engine tests verify default frame construction for every template
  and cover source features that were previously disconnected, particularly
  custom cameras, template styles, fill counts, and media mapping.
- Build and type-check the app, then visually smoke-test representative
  templates from all 11 categories in the browser, including a choreography
  entry and a Pro-marked entry. Confirm selection, controls, looping, preview,
  and export use the same template implementation.
- No subscription gating is introduced; all 166 reference templates are
  selectable.

## Builder decisions

- Keep all five app-only template IDs and map them into the canonical
  categories; do not treat them as part of the 166-source coverage count.
- Treat the archive as the source for behavior, but keep the app implementation
  in its own typed modules.
- Prefer incremental, testable batches grouped by category or shared layout
  behavior; do not reduce scope by substituting generic layouts.
