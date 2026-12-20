# MOVO Template Parity Implementation Plan

> **For agentic workers:** Implement this plan task by task. Keep each task independently reviewable and update its checkbox only after verification.

**Goal:** Add all 147 MOVO templates to Align and verify their default rendering, controls, and animation against the reference.

**Architecture:** Store exact MOVO IDs, names, measured defaults, and control metadata in family catalog modules. Implement each layout as a deterministic `Template.layout` function, adding local pose or renderer features only when reference evidence requires them. Reuse the existing `buildFrame` and WebGL2 renderer and compare local captures against the reference at the same media, ratio, viewport, and timestamp.

**Tech Stack:** TypeScript, React, Vitest, existing WebGL2 renderer.

**Spec:** `docs/IMPLEMENTATION-movo-template-replication.md`

## Global Constraints

- Register exactly 147 distinct MOVO variants with stable `movo.<family>.<slug>` IDs.
- Keep layouts deterministic and seekable for fixed parameters, media, seed, viewport, and time.
- Rebuild behavior from observed UI and captures; do not copy MOVO code or demo assets.
- Preserve existing Align templates and template-selection behavior.
- Do not mark parity complete without matching reference/local frames and documented control sweeps.

## Review Focus

- **Loop timing and animation controls:** duration and direction vary by profile; test phase repeatability and endpoint continuity.
- **Aspect ratios and camera:** reference camera controls differ by template; test 4:5 plus other supported ratios.
- **Card count and distribution:** layouts include large counts and hidden/filled cards; test minimum/maximum and small media sets.
- **Random layouts:** all random choices must be seed-stable and change only when the observed reshuffle control changes seed.
- **Deformation and face modes:** Paper and Stickers require geometry/backface checks, not only finite poses.

---

### Task 1: Establish the MOVO catalog contract

**Files:** Create family catalog modules under `app/src/templates/movo/`; modify `app/src/templates/types.ts`, `app/src/templates/registry.ts`; test `app/src/templates/registry.test.ts`.

- [ ] Add a failing test for 147 unique MOVO IDs, family counts, exact display names, and callable layouts.
- [ ] Run `npm test -- src/templates/movoRegistry.test.ts`; confirm it fails for the absent MOVO catalog.
- [ ] Define MOVO profile metadata and family modules; register all variants without altering existing entries.
- [ ] Run the focused registry test and app typecheck.

### Task 2: Encode measured composition and animation profiles

**Files:** Create `app/src/templates/movo/profiles.ts` and profile fixtures; modify state/control integration only where the existing contract cannot express the reference controls.

- [ ] Add tests for the six recaptured profiles plus the 12 five-phase representative duration fixtures.
- [ ] Store per-variant defaults and control options, marking each field as measured or still pending recapture.
- [ ] Map MOVO-specific animation timing/actions to the local `Template` and animation model with deterministic phase behavior.
- [ ] Verify defaults, selected control options, duration, and serialization after template selection.

### Task 3: Implement planar layout families

**Files:** `app/src/templates/movo/frames.ts`, `sliders.ts`, `showcase.ts`, `stack.ts`; targeted helpers in `app/src/templates/movo/geometry.ts` only when shared by evidence.

- [ ] Write failing frame tests for measured phase landmarks and geometry invariants for one template at a time.
- [ ] Implement Frames, Sliders, Showcase, and Stack layouts and their per-variant exceptions.
- [ ] Compare local/reference screenshots and pose measurements at five canonical phases.
- [ ] Keep a per-variant parity ledger; do not close a family based only on its representative.

### Task 4: Implement depth and rotation families

**Files:** `orbit.ts`, `sphere.ts`, `spinner.ts`, `twist.ts`, `wheel.ts`; modify `buildFrame.ts` or `camera.ts` only for verified missing behavior.

- [ ] Add failing phase/pose tests for the family representative and each distinct movement subtype.
- [ ] Implement orbit, sphere, spinner, twist, and wheel layouts with stable card ordering and explicit camera parameters.
- [ ] Compare reference/local image and geometry landmarks for every variant, including backface and fade behavior.

### Task 5: Implement Paper and Stickers surfaces

**Files:** `paper.ts`, `stickers.ts`, `types.ts`, `buildFrame.ts`, and renderer/shader modules only for evidenced geometry/material needs.

- [ ] Add failing tests for deterministic deformation, face visibility, reshuffle, and parameter effects.
- [ ] Implement Paper and Stickers, including measured crumple/curl/peel behavior and stable random seeds.
- [ ] Revisit the blank Poster 01 preview in a fresh reference session before accepting its expected output.
- [ ] Compare silhouette, orientation, fold/curl, shading, and shadow at canonical phases.

### Task 6: Integrate controls and all template entry points

**Files:** existing template picker, panel controls, thumbnail generation, selection and serialization paths under `app/src/`.

- [ ] Add tests proving selection, reset, presets, thumbnails, save/reopen, and export use the same MOVO profile.
- [ ] Expose the right controls per profile, with captured labels, units, defaults, ranges, and options.
- [ ] Verify all 147 templates are selectable and no controls silently map to unrelated parameters.

### Task 7: Complete the reference parity sweep

**Files:** reference fixtures, parity capture/comparison scripts, and the MOVO parity ledger.

- [ ] Capture reference/local pairs for all 147 variants at defaults and five canonical phases.
- [ ] Sweep every unique control and supported canvas ratio; compare repeatability, endpoint continuity, card placement, occlusion, and image differences.
- [ ] Set tolerances from measured renderer noise and record each pass/failure with evidence.
- [ ] Mark a template exact only when its default frames, animation, and controls pass; finish only when all 147 rows pass.

