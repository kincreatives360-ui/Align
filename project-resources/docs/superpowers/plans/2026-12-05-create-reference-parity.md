# Align `/create` Reference Parity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove Movo and confirmed local-only editor surfaces so the local editor follows the visible `https://aligncanvas.com/create` reference.

**Architecture:** Keep the existing React editor and reference-derived catalog. Remove local-only templates and controls at their source, preserve shared rendering internals where their defaults do not alter the reference workflow, and make export actions explicit per reference section.

**Tech Stack:** React, TypeScript, Zustand, Vitest, Vite.

**Spec:** User request and live `/create` observations on 2026-12-05; archived source under `Reference/sites/aligncanvas.com/`.

## Global Constraints

- Keep the 11 reference template categories and 166 listed templates.
- Keep the right inspector tabs limited to Visual and Export.
- Keep export formats/settings grouped under their output sections.
- Do not add dependencies.

## Review Focus

- Old saved projects containing removed template IDs still load to a valid fallback.
- Each export action invokes its matching output kind.
- No Movo identifiers remain in application source or rendered template list.

---

### Task 1: Remove Movo changes

**Files:** `app/src/engine/*`, `app/src/render/*`, `app/src/state/*`, `app/src/templates/*`

- [x] Reverse the Movo commit without changing unrelated earlier work.
- [x] Confirm the local rendered catalog no longer contains Movo groups.

### Task 2: Remove confirmed local-only catalog and inspector surfaces

**Files:** `app/src/templates/registry.ts`, `app/src/templates/registry.test.ts`, `app/src/ui/shell/RightPanel.tsx`, `app/src/ui/shell/RightPanel.test.tsx`, `app/src/state/uiStore.ts`, `app/src/ui/panels/MediaPanel.tsx`, `app/src/ui/panels/ProceduralMediaPicker.tsx`, `app/src/styles/app.css`

- [ ] Assert the exact reference category counts and remove the five Classic starter templates.
- [ ] Remove the generated media set picker.
- [ ] Limit the inspector to Visual and Export and remove local-only panel components/tests.

### Task 3: Match export actions to the reference

**Files:** `app/src/ui/panels/ExportPanel.tsx`, `app/src/ui/panels/ExportVideoSettings.tsx`, `app/src/ui/panels/ExportImageSettings.tsx`, `app/src/ui/panels/ExportSequenceSettings.tsx`, `app/src/ui/panels/ExportRunButton.tsx`, `app/src/ui/panels/ExportKindRow.tsx`, `app/src/ui/panels/ExportSummary.tsx`

- [ ] Remove the global export kind selector and shared action button.
- [ ] Add matching per-section actions for video/GIF, still frame, and image sequence.
- [ ] Verify each action selects the correct output kind and settings.

### Task 4: Verify parity changes

- [ ] Run focused template and panel tests.
- [ ] Run the app build and inspect the local rendered catalog and inspector.
- [ ] Search application source for residual Movo UI/catalog references.
