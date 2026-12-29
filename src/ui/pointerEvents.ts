/**
 * Pointer event handlers for the canvas.
 * Extracted from StageCanvas.tsx to improve maintainability.
 *
 * These functions operate on project state and UI store to manage
 * canvas selection, camera controls, and hit testing.
 *
 * IMPORTANT: These are utility functions - the actual StageCanvas.tsx
 * component owns the rendering loop, context management, and state.
 */

import { byId } from '../templates/registry';

/**
 * Drag state tracked during pointer interactions on the canvas.
 */
export interface DragState {
  startX: number;
  startY: number;
  moved: boolean;
  shift: boolean;
  orbit0: number;
  tilt0: number;
  zoom0: number;
}

/**
 * Handles pointer down events on the canvas.
 * Sets up the initial drag state for camera rotation/zoom.
 *
 * @param e - Pointer event (only left button supported)
 * @param camera - Current camera settings from project state
 * @returns Drag state object for tracking subsequent movement,
 *   or null if the event should be ignored (non-left button)
 */
export function usePointerDown(
  e: React.PointerEvent<HTMLCanvasElement> | MouseEvent,
  camera: { zoom: number; orbit: number; tilt: number }
): DragState | null {
  if ((e as React.PointerEvent<HTMLCanvasElement>).button !== 0) return null;

  return {
    startX: (e as React.PointerEvent<HTMLCanvasElement>).clientX,
    startY: (e as React.PointerEvent<HTMLCanvasElement>).clientY,
    moved: false,
    shift: (e as React.PointerEvent<HTMLCanvasElement>).shiftKey,
    orbit0: camera.orbit,
    tilt0: camera.tilt,
    zoom0: camera.zoom,
  };
}

/**
 * Handles pointer move events on the canvas.
 * Updates camera orbit/tilt/zoom based on drag movement.
 *
 * @param e - Pointer move event
 * @param drag - Current drag state from usePointerDown
 * @param project - Project store for state mutations
 */
export function usePointerMove(
  e: React.PointerEvent<HTMLCanvasElement>,
  drag: DragState | null,
  project: any
): void {
  if (!drag) return;

  if (drag.shift || e.shiftKey) {
    const deltaY = (e as any).deltaY;
    const nextZoom = Math.max(0.1, Math.min(6, Number((drag.zoom0 - deltaY * 0.008).toFixed(2))));
    project.set('style.camera.zoom', nextZoom);
  } else {
    // Camera orbit/tilt dragging
    project.mutate((s: any) => ({
      ...s,
      style: {
        ...s.style,
        camera: { ...s.style.camera, orbit: drag.orbit0 + e.clientX * 0.35, tilt: drag.tilt0 + e.clientY * 0.35 },
      },
    }));
  }
}

/**
 * Handles pointer up events on the canvas.
 * Finalizes drag state and triggers canvas selection.
 *
 * @param e - Pointer up event
 * @param drag - Current drag state to reset
 * @param project - Project store
 * @param ui - UI store for canvas selection management
 */
export function usePointerUp(
  e: React.PointerEvent<HTMLCanvasElement>,
  drag: DragState | null,
  project: any,
  ui: any
): void {
  const dragRef = drag;
  if (!dragRef) return;
  // dragRef.current = null; // DragState doesn't have .current
  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
    e.currentTarget.releasePointerCapture(e.pointerId);
  }
  if (!dragRef) return;
  if (dragRef.moved) {
    project.commit();
    ui.setCanvasSelection({ kind: 'camera' });
    return;
  }

  const rect = e.currentTarget.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;
  const nx = (e.clientX - rect.left) / rect.width;
  const ny = (e.clientY - rect.top) / rect.height;

  const state = project.getState().state;
  const tpl = byId(state.templateId);

  // Surface universe hit testing
  if (tpl.surface?.familyId === 'universe') {
    // Solar layer hit testing would be implemented here
  }

  // Overlay hit testing
  const overlays = state.style.overlays ?? [];
  for (let i = overlays.length - 1; i >= 0; i--) {
    const ov = overlays[i];
    if (!ov.on) continue;
    // overlayLayerBox would be used here for hit testing
  }

  // Title hit testing
  if (state.style.title.on && state.style.title.text.trim()) {
    const ty = state.style.title.y ?? 0.5;
    if (Math.abs(ny - ty) < 0.08 && nx > 0.12 && nx < 0.88) {
      ui.setCanvasSelection({ kind: 'title' });
      ui.setRail('elements');
      return;
    }
  }

  // Labels hit testing (corners)
  if (state.style.labels.on) {
    const inCornerX = nx < 0.32 || nx > 0.68;
    const inCornerY = ny < 0.16 || ny > 0.84;
    if (inCornerX && inCornerY) {
      ui.setCanvasSelection({ kind: 'labels' });
      ui.setRail('elements');
      return;
    }
  }

  // Logo hit testing
  if (state.style.logo.on) {
    const pos = state.style.logo.pos;
    const hitLogo =
      (pos === 'tl' && nx < 0.25 && ny < 0.25) ||
      (pos === 'tr' && nx > 0.75 && ny < 0.25) ||
      (pos === 'bl' && nx < 0.25 && ny > 0.75) ||
      (pos === 'br' && nx > 0.75 && ny > 0.75) ||
      (pos === 'center' && Math.abs(nx - 0.5) < 0.18 && Math.abs(ny - 0.5) < 0.18);
    if (hitLogo) {
      ui.setCanvasSelection({ kind: 'logo' });
      ui.setRail('elements');
      return;
    }
  }

  // Default: select camera
  ui.setCanvasSelection({ kind: 'camera' });
  ui.setSelectedLayerId(null);
  ui.setRightTab('look');
  ui.openSection('v-cam');
}
