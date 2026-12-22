/**
 * UI Constants for Align application.
 * Single source of truth for padding, breakpoints, defaults, and design tokens.
 */

// Viewport padding constants (matching useFitBox usage)
export const VIEWPORT_PADDING_X = 56; // 28px each side
export const VIEWPORT_PADDING_Y = 140; // 70px top and bottom

// Panel breakpoints
export const PANEL_COLLAPSED_WIDTH = 48;
export const PANEL_EXPANDED_WIDTH = 280;

// Timeline constants
export const TIMELINE_ZOOM_MIN = 1;
export const TIMELINE_ZOOM_MAX = 6;
export const FRAME_SECOND = 1 / 60;

// Animation defaults
export const ANIMATION_SPEED_DEFAULT = 1;
export const ANIMATION_SPEED_MIN = 0.05;
export const ANIMATION_SPEED_MAX = 8;

// Export defaults
export const EXPORT_RES_DEFAULT = 1080;
export const EXPORT_FPS_DEFAULT = 60;
export const EXPORT_QUALITY_DEFAULT = 'high';

// Theme defaults
export const THEME_DEFAULT = 'dark';
export const THEME_SYSTEM = 'system';

// Media defaults
export const MEDIA_SEED_DEFAULT = 1;
export const MEDIA_ORDER_DEFAULT = 'in';

// Grid defaults
export const GRID_COLUMNS_DEFAULT = 3;
export const GRID_GAP_DEFAULT = 0.08;

// Shader material indices
export const MATERIAL_NONE = 0;
export const MATERIAL_FROSTED = 1;
export const MATERIAL_HOLOGRAPHIC = 2;
export const MATERIAL_METAL = 3;
export const MATERIAL_ACRYLIC = 4;
export const MATERIAL_CRT = 5;
export const MATERIAL_CERAMIC = 6;
export const MATERIAL_RISOGRAPH = 7;
export const MATERIAL_MERCURY = 8;

// Accessibility
export { ARIA, REDUCED_MOTION, SAFE_EASING_CURVES, CONTRAST, SCREEN_READER } from './accessibility';

// Color utility
export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16) / 255;
  const g = parseInt(h.slice(2, 4), 16) / 255;
  const b = parseInt(h.slice(4, 6), 16) / 255;
  return [r, g, b];
}
