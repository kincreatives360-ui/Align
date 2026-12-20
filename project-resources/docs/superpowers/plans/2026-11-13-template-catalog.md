# Template Catalog Parity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement and wire all 166 templates from the archived Align catalog into the app.

**Architecture:** Keep `registry.ts` as the catalog entry point and port archived template definitions and layout callbacks into typed app-side category modules. Extend the existing frame, camera, control, and template-selection paths so source layouts, controls, fill behavior, camera, and appearance defaults all work without loading archived scripts at runtime.

**Tech Stack:** React 19, TypeScript 5.8, Vite 6, Vitest 3, WebGL2.

**Spec:** `docs/superpowers/specs/2026-11-13-template-catalog-design.md`

## Global Constraints

- Make every one of the 166 reference template IDs discoverable in the app.
- Implement each template's actual layout, animation timing, parameter controls, fill behavior, camera, and appearance defaults where present in the source.
- Keep template selection, saved projects, preview, and export working through the app's existing typed registry and frame-building pipeline.
- Preserve the five app-only template IDs (`carousel-classic`, `grid-classic`, `perspective-classic`, `ring-classic`, and `stack-classic`) and existing Flare Duo behavior.
- Include templates marked Pro without subscription or entitlement gating.
- Do not rebuild or embed the archived website or load its scripts at runtime.
- Preserve user media and unrelated project settings when switching templates; honor the existing `keepStyle` preference.

## Review Focus

- **Template selection and saved state:** a switch resets template parameters but must preserve media, frame, export, and theme; `keepStyle` must retain the user's look. Pin with `applyTemplate` unit tests.
- **Filled layouts with no media:** generated slots must still resolve to placeholders and valid card faces. Pin with `buildFrame` tests for fill templates.
- **Archived control formats:** group markers, segmented option maps, and custom units must become working local controls with the same defaults and labels. Pin with adapter and section tests.
- **Custom cameras plus global camera controls:** template camera defaults must affect the frame without disabling global camera settings. Pin with camera/frame tests.
- **Counts and fill limits:** user card counts and generated slots must remain bounded and map images consistently. Pin with tests at minimum, default, and maximum supported counts.
- **Loop boundaries:** layouts must remain finite and visually continuous at phase wrap. Pin with per-template frame comparisons at one loop duration.

---

## File Structure

- Modify `app/src/templates/types.ts` and `registry.ts` for canonical categories and central catalog composition.
- Create `app/src/templates/catalog/*.ts` category modules. Each exports typed templates and their layout callbacks; choreography is split into A–E and F–J modules.
- Extend `app/src/templates/kit.ts` only for shared helpers needed by the archived layouts.
- Create `app/src/templates/referenceControls.ts` to normalize archived control definitions; extend the existing control grouping and slider display only as needed.
- Create `app/src/templates/select.ts` for the template-switch state transition, including parameter reset and `keepStyle`.
- Modify `app/src/engine/buildFrame.ts` and `camera.ts` to supply the complete layout environment and honor template cameras and style defaults.
- Extend `app/src/templates/registry.test.ts`, `app/src/engine/buildFrame.test.ts`, and focused new tests for selection and camera behavior.
- Keep rendering and export on the current `buildFrame` path; modify renderer/export files only if an integration test demonstrates an unsupported source field.

## Tasks

### Task 1: Align the category model

**Files:**
- Modify: `app/src/templates/types.ts`
- Modify: `app/src/templates/registry.ts`
- Modify: `app/src/templates/registry.test.ts`

**Interfaces:**
- Produces canonical category IDs and the ordered `CATEGORIES` list consumed by `CategoryList` and `CategoryGroup`.
- Retains the five app-only templates and assigns them to the closest canonical categories.

- [ ] **Step 1: Write the failing category regression test**

Assert the exact 11 IDs and labels in the order from the spec, and assert every template's category is present. Include assertions that the five app-only IDs remain in `TEMPLATES`.
- [ ] **Step 2: Run the focused test**

Run: `npm --prefix app test -- src/templates/registry.test.ts`
Expected: FAIL because the current category union/list is the legacy set.
- [ ] **Step 3: Implement canonical categories**

Use the IDs `signature`, `transitions`, `carousel`, `ring`, `stack`, `3d`, `glass`, `gallery`, `kinetic`, `sculpture`, and `choreo`; use the spec's labels and order. Move app-only templates into `carousel`, `stack`, `ring`, or `3d` as appropriate.
- [ ] **Step 4: Run the focused test**

Run: `npm --prefix app test -- src/templates/registry.test.ts`
Expected: PASS.

### Task 2: Wire camera, style, and template selection behavior

**Files:**
- Create: `app/src/templates/select.ts`
- Create: `app/src/templates/select.test.ts`
- Modify: `app/src/ui/panels/TemplateCard.tsx`
- Modify: `app/src/engine/buildFrame.ts`
- Modify: `app/src/engine/camera.ts`
- Modify: `app/src/engine/buildFrame.test.ts`

**Interfaces:**
- `applyTemplate(state: ProjectState, template: Template): ProjectState` resets `params`, preserves media/frame/export/theme, and applies template style defaults unless `keepStyle` is true.
- Frame construction honors `Template.camera(params, env)` and applies existing global camera controls.

- [ ] **Step 1: Write failing selection and camera tests**

Assert selection resets `params`, preserves unrelated state, applies a partial template style over `BASE_STYLE` when `keepStyle` is false, and preserves style when it is true. Add a test proving a template camera changes the frame camera and the global camera settings still take effect.
- [ ] **Step 2: Run focused tests**

Run: `npm --prefix app test -- src/templates/select.test.ts src/engine/buildFrame.test.ts`
Expected: FAIL because selection and custom template cameras are not wired.
- [ ] **Step 3: Implement the selection helper and engine integration**

Have `TemplateCard` call `applyTemplate`; populate the layout environment fields declared by `Env`, including media-block count; merge template style defaults according to `keepStyle`; and use template camera output as the base for global camera adjustments.
- [ ] **Step 4: Run focused tests**

Run: `npm --prefix app test -- src/templates/select.test.ts src/engine/buildFrame.test.ts`
Expected: PASS, including existing Flare Duo tests.

### Task 3: Adapt archived parameter controls

**Files:**
- Create: `app/src/templates/referenceControls.ts`
- Create: `app/src/templates/referenceControls.test.ts`
- Modify: `app/src/state/controls.ts`
- Modify: `app/src/templates/params.ts`
- Modify: `app/src/ui/controls/Slider.tsx`

**Interfaces:**
- `adaptReferenceControls(controls: ReferenceControl[]): ControlDef[]` maps archived `key` paths to `params.<key>`, source groups to local headers, `seg` options maps to local segment options, and range units/off labels to local slider metadata.
- `controlGroups(template)` preserves explicit source group boundaries while keeping the existing automatic grouping for app-authored templates.

- [ ] **Step 1: Write failing adapter and grouping tests**

Cover a grouped range control with a custom unit and `off` label, a segmented control whose options are an object map, and an ungrouped source control.
- [ ] **Step 2: Run focused tests**

Run: `npm --prefix app test -- src/templates/referenceControls.test.ts src/templates/registry.test.ts`
Expected: FAIL because archived control shapes are not valid app controls.
- [ ] **Step 3: Implement typed conversion and display**

Keep the archived input type narrow and explicit; preserve labels, hints, defaults, range bounds, option values, units, and group order. Do not weaken `ControlDef` typing.
- [ ] **Step 4: Run focused tests**

Run: `npm --prefix app test -- src/templates/referenceControls.test.ts src/templates/registry.test.ts`
Expected: PASS.

### Task 4: Add shared archived-layout helpers

**Files:**
- Modify: `app/src/templates/kit.ts`
- Create: `app/src/templates/kit.test.ts`

**Interfaces:**
- Produces `S(x, y, z)`, `aim(fx, fy, fz)`, `fibo(i, n)`, and `frame3(px, py, pz, X, Z)` with the return shapes and coordinate semantics from `Reference/sites/aligncanvas.com/js/kit.js`.

- [ ] **Step 1: Write failing tests for helpers missing from the app kit**

- Cover `aim(0, 0, 1)`, `fibo(0, 1)`, `frame3` orthogonality, and `S` matrix scaling against concrete outputs from the archived kit.
- [ ] **Step 2: Run the focused test**

Run: `npm --prefix app test -- src/templates/kit.test.ts`
Expected: FAIL because the app kit does not yet export all four helpers.
- [ ] **Step 3: Port only required helpers**

Reuse existing helpers in `kit.ts`; add only missing typed helpers used by the source templates. Keep the archived JavaScript files out of the app runtime.
- [ ] **Step 4: Run the focused test**

Run: `npm --prefix app test -- src/templates/kit.test.ts`
Expected: PASS.

### Task 5: Implement Signature and Transitions

**Files:**
- Create: `app/src/templates/catalog/signature.ts`
- Create: `app/src/templates/catalog/transitions.ts`
- Modify: `app/src/templates/registry.ts`
- Modify: `app/src/engine/buildFrame.test.ts`

**Interfaces:**
- Each module exports typed template arrays; `registry.ts` includes them in `TEMPLATES`.
- Uses the category IDs `signature` and `transitions`.
- After registry composition, these categories contain all 20 source IDs exactly once; add only missing IDs and correct any mismatch in an existing implementation rather than duplicating it.

- [ ] **Step 1: Add failing category coverage and frame-smoke tests**

Assert all source IDs in these categories are present with unique IDs, correct names/categories, and layouts; build a finite frame at phase 0 and one loop duration for each.
- [ ] **Step 2: Run focused tests**

Run: `npm --prefix app test -- src/templates/registry.test.ts src/engine/buildFrame.test.ts`
Expected: FAIL for missing entries.
- [ ] **Step 3: Port the 10 Signature and 10 Transition templates**

Port source layouts, parameter definitions/defaults, fill callbacks, styles, timing, and cameras. Compare the existing matching templates in these categories with the archive and correct any behavioral mismatches. Keep Flare Duo's existing special renderer path intact.
- [ ] **Step 4: Run focused tests**

Run: `npm --prefix app test -- src/templates/registry.test.ts src/engine/buildFrame.test.ts`
Expected: PASS for both categories and existing Flare Duo coverage.

### Task 6: Implement Carousel & Slider

**Files:**
- Create: `app/src/templates/catalog/carousel.ts`
- Modify: `app/src/templates/registry.ts`
- Modify: `app/src/templates/registry.test.ts`
- Modify: `app/src/engine/buildFrame.test.ts`

**Interfaces:**
- Exports typed carousel templates for central registry composition.
- Add only IDs missing from the registry; the category must cover all 16 source IDs exactly once while retaining its app-only template.

- [ ] **Step 1: Add failing ID and frame-smoke tests for the 16 source entries**
- [ ] **Step 2: Run the focused tests and verify they fail for absent or incomplete entries**
- [ ] **Step 3: Port source callbacks, controls, fill/media mapping, styles, and timing; audit existing matching IDs against the archive**
- [ ] **Step 4: Run the focused registry and frame tests; expect all carousel entries to pass**

Run: `npm --prefix app test -- src/templates/registry.test.ts src/engine/buildFrame.test.ts`

### Task 7: Implement Ring & Orbit

**Files:**
- Create: `app/src/templates/catalog/ring.ts`
- Modify: `app/src/templates/registry.ts`
- Modify: `app/src/templates/registry.test.ts`
- Modify: `app/src/engine/buildFrame.test.ts`

**Interfaces:**
- Exports typed ring/orbit templates for central registry composition.
- Add only IDs missing from the registry; the category must cover all 17 source IDs exactly once while retaining its app-only template.

- [ ] **Step 1: Add failing ID, custom-camera, and frame-smoke tests for the 17 source entries**
- [ ] **Step 2: Run focused tests and verify they fail**
- [ ] **Step 3: Port source behavior and audit existing matching IDs; ensure fill, custom camera, and card-facing behavior use the wired engine**
- [ ] **Step 4: Run the focused registry and frame tests; expect all ring/orbit entries to pass**

Run: `npm --prefix app test -- src/templates/registry.test.ts src/engine/buildFrame.test.ts`

### Task 8: Implement Stack & Grid

**Files:**
- Create: `app/src/templates/catalog/stack.ts`
- Modify: `app/src/templates/registry.ts`
- Modify: `app/src/templates/registry.test.ts`
- Modify: `app/src/engine/buildFrame.test.ts`

**Interfaces:**
- Exports typed stack/grid templates for central registry composition.
- Add only IDs missing from the registry; the category must cover all 20 source IDs exactly once while retaining the app-only templates.

- [ ] **Step 1: Add failing ID and frame-smoke tests for the 20 source entries**
- [ ] **Step 2: Run focused tests and verify they fail**
- [ ] **Step 3: Port source behavior, including stepped motion, fill behavior, and defaults; audit existing matching IDs**
- [ ] **Step 4: Run the focused registry and frame tests; expect all stack/grid entries to pass**

Run: `npm --prefix app test -- src/templates/registry.test.ts src/engine/buildFrame.test.ts`

### Task 9: Implement 3D Showcase and Liquid Glass

**Files:**
- Create: `app/src/templates/catalog/showcase3d.ts`
- Create: `app/src/templates/catalog/glass.ts`
- Modify: `app/src/templates/registry.ts`
- Modify: `app/src/templates/registry.test.ts`
- Modify: `app/src/engine/buildFrame.test.ts`

**Interfaces:**
- Exports typed templates for categories `3d` and `glass`.
- Add only IDs missing from the registry; source IDs must appear exactly once while retaining the app-only perspective template in `3d`.

- [ ] **Step 1: Add failing source-ID and frame-smoke tests for the 11 3D Showcase and 4 Liquid Glass entries**
- [ ] **Step 2: Run focused tests and verify they fail**
- [ ] **Step 3: Port actual source layouts and look defaults; audit matching IDs and verify camera, bending, glass, and lens features reach the frame descriptor**
- [ ] **Step 4: Run the focused registry and frame tests; expect all 15 entries to pass**

Run: `npm --prefix app test -- src/templates/registry.test.ts src/engine/buildFrame.test.ts`

### Task 10: Implement Infinite Gallery

**Files:**
- Create: `app/src/templates/catalog/gallery.ts`
- Modify: `app/src/templates/registry.ts`
- Modify: `app/src/templates/registry.test.ts`
- Modify: `app/src/engine/buildFrame.test.ts`

**Interfaces:**
- Exports typed gallery templates for central registry composition.
- Add only IDs missing from the registry; all 13 source IDs must appear exactly once.

- [ ] **Step 1: Add failing ID, fill-boundary, media-mapping, and frame-smoke tests for the 13 source entries**
- [ ] **Step 2: Run focused tests and verify they fail**
- [ ] **Step 3: Port source layouts and fill algorithms; audit existing matching IDs and ensure generated slots remain bounded and preserve image cycles**
- [ ] **Step 4: Run the focused registry and frame tests; expect all gallery entries to pass**

Run: `npm --prefix app test -- src/templates/registry.test.ts src/engine/buildFrame.test.ts`

### Task 11: Implement Kinetic

**Files:**
- Create: `app/src/templates/catalog/kinetic.ts`
- Modify: `app/src/templates/registry.ts`
- Modify: `app/src/templates/registry.test.ts`
- Modify: `app/src/engine/buildFrame.test.ts`

**Interfaces:**
- Exports typed kinetic templates for central registry composition.
- Add only IDs missing from the registry; all 14 source IDs must appear exactly once.

- [ ] **Step 1: Add failing ID and frame-smoke tests for the 14 source entries**
- [ ] **Step 2: Run focused tests and verify they fail**
- [ ] **Step 3: Port source motion, controls, defaults, and fill behavior; audit existing matching IDs**
- [ ] **Step 4: Run the focused registry and frame tests; expect all kinetic entries to pass**

Run: `npm --prefix app test -- src/templates/registry.test.ts src/engine/buildFrame.test.ts`

### Task 12: Implement Sculpture

**Files:**
- Create: `app/src/templates/catalog/sculpture.ts`
- Modify: `app/src/templates/registry.ts`
- Modify: `app/src/templates/registry.test.ts`
- Modify: `app/src/engine/buildFrame.test.ts`

**Interfaces:**
- Exports typed sculpture templates for central registry composition.
- Add only IDs missing from the registry; all 11 source IDs must appear exactly once.

- [ ] **Step 1: Add failing ID and frame-smoke tests for the 11 source entries**
- [ ] **Step 2: Run focused tests and verify they fail**
- [ ] **Step 3: Port source layouts and parameters; audit existing matching IDs and ensure camera, bend, and matrix behavior use the common frame pipeline**
- [ ] **Step 4: Run the focused registry and frame tests; expect all sculpture entries to pass**

Run: `npm --prefix app test -- src/templates/registry.test.ts src/engine/buildFrame.test.ts`

### Task 13: Implement Choreography A–E

**Files:**
- Create: `app/src/templates/catalog/choreographyAtoE.ts`
- Modify: `app/src/templates/registry.ts`
- Modify: `app/src/templates/registry.test.ts`
- Modify: `app/src/engine/buildFrame.test.ts`

**Interfaces:**
- Exports the first 20 choreography templates from `choreo-a.js` through `choreo-e.js`.
- Add only IDs missing from the registry; these 20 source IDs must appear exactly once.

- [ ] **Step 1: Add failing ID and frame-smoke tests for the first 20 choreography entries**
- [ ] **Step 2: Run focused tests and verify they fail**
- [ ] **Step 3: Port source choreography and required controls/styles; keep all motion periodic over one loop**
- [ ] **Step 4: Run the focused registry and frame tests; expect all 20 entries to pass**

Run: `npm --prefix app test -- src/templates/registry.test.ts src/engine/buildFrame.test.ts`

### Task 14: Implement Choreography F–J

**Files:**
- Create: `app/src/templates/catalog/choreographyFtoJ.ts`
- Modify: `app/src/templates/registry.ts`
- Modify: `app/src/templates/registry.test.ts`
- Modify: `app/src/engine/buildFrame.test.ts`

**Interfaces:**
- Exports the remaining 20 choreography templates from `choreo-f.js` through `choreo-j.js`.
- Add only IDs missing from the registry; these 20 source IDs must appear exactly once.

- [ ] **Step 1: Add failing ID and frame-smoke tests for the remaining 20 choreography entries**
- [ ] **Step 2: Run focused tests and verify they fail**
- [ ] **Step 3: Port source choreography and required controls/styles; keep all motion periodic over one loop**
- [ ] **Step 4: Run the focused registry and frame tests; expect all 40 choreography entries to pass**

Run: `npm --prefix app test -- src/templates/registry.test.ts src/engine/buildFrame.test.ts`

### Task 15: Complete catalog-wide validation

**Files:**
- Modify: `app/src/templates/registry.test.ts`
- Modify: `app/src/engine/buildFrame.test.ts`
- Modify: relevant catalog modules if validation finds a mismatch

**Interfaces:**
- Registry coverage test contains the 166 distinct IDs captured from the archived source and verifies every one is present exactly once.
- Frame tests exercise each template at default, minimum, and maximum supported counts where applicable, plus phase 0 and one full loop duration.

- [ ] **Step 1: Add the complete reference-ID fixture and end-to-end catalog assertions**

Assert 166 archived IDs are included, all IDs are unique, all 11 categories are represented, the five app-only IDs remain present, and every non-flare template builds finite drawable cards with placeholder media.
- [ ] **Step 2: Run targeted catalog and engine tests**

Run: `npm --prefix app test -- src/templates/registry.test.ts src/templates/select.test.ts src/templates/referenceControls.test.ts src/templates/kit.test.ts src/engine/buildFrame.test.ts`
Expected: PASS for all catalog entries, selection, layout helpers, and frame construction.
- [ ] **Step 3: Run type-check and production build**

Run: `npm --prefix app run build`
Expected: TypeScript and Vite production build succeed.
- [ ] **Step 4: Browser smoke-test the catalog**

Open the app and check at least one template from each of the 11 categories, including a choreography template and a Pro-marked template. Verify template selection, controls, looping, preview, and export; confirm no template is gated and no console errors occur.

