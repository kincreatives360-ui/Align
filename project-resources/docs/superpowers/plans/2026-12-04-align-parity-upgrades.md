# Align Parity Upgrades Implementation Plan

> **For agentic workers:** Implement the tasks in order. Preserve the unrelated, uncommitted user changes already present in the workspace.

**Goal:** Close the audited first-run media and export workflow parity gaps while keeping all features available and leaving beyond-reference additions alone.

**Architecture:** Reuse the registered default photo items as the frame builder's fallback only when a project has no uploaded media. Keep media selection in the existing media source. Render all export settings sections together, retain the current export-kind selector and CTA, replace the duration menu with the existing slider control plus Auto, and include the missing sequence frame rate.

**Tech Stack:** React 19, TypeScript, Zustand, existing media/frame and export controls.

**Spec:** `PARITY_MATRIX.md`

## Global Constraints

- Do not modify the Classic templates or procedural media-set picker.
- Do not add auth, billing, AI, cloud sync, or PRO restrictions.
- Preserve existing uncommitted work in `app/src/ui/panels/ExportVideoSettings.tsx` and adjacent files.
- Do not add or run tests in this task.

## Tasks

- [x] Make `mediaPicker()` return `DEFAULT_PHOTOS` when `media.images` is empty, preserving existing shuffle/order behavior for non-empty uploads.
- [x] Change `ExportPanel` to render video, GIF, still, and sequence settings together while retaining the selected output-kind row, summary, and shared export action.
- [x] Replace the fixed duration select with a 0.5–60 second slider and an Auto button that stores duration `0`; keep the seamless loop note current.
- [x] Add 12 fps to image-sequence choices.
- [x] Update `PARITY_MATRIX.md` to mark the completed items and document the untouched beyond-reference picker.

## Review

- Inspect the resulting diff to confirm only the intended source, plan, and audit files changed in this task.
- Confirm media order still applies to uploaded items and empty projects resolve to the bundled photo items.
- Confirm all export setting components render together and Auto continues to mean one template loop.
