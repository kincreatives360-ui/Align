/**
 * Accessibility constants for Align application.
 * Single source of truth for ARIA labels, roles, and accessibility configuration.
 */

// ARIA label strings
export const ARIA = {
  // Button labels
  undo: 'Undo',
  redo: 'Redo',
  play: 'Play',
  pause: 'Pause',
  fullscreenEnter: 'Enter fullscreen',
  fullscreenExit: 'Exit fullscreen',
  theme: 'Theme',
  lightTheme: 'Light theme',
  darkTheme: 'Dark theme',
  surprise: 'Surprise me',
  export: 'Export',
  copyPng: 'Copy as PNG',
  resetLook: 'Reset look',
  help: 'Help',
  close: 'Close',
  open: 'Open',
  save: 'Save',
  newProject: 'New project',
  // Role strings
  role: {
    status: 'status',
    dialog: 'dialog',
    group: 'group',
    radiogroup: 'radiogroup',
    tablist: 'tablist',
    tab: 'tab',
    button: 'button',
    switch: 'switch',
    img: 'img',
    list: 'list',
    listitem: 'listitem',
    main: 'main',
    complementary: 'complementary',
    artwork: 'artwork',
  },
  // Live region politeness
  live: {
    polite: 'polite',
    assertive: 'assertive',
  },
  // Focus management
  focus: {
    firstElement: 'first element',
    lastElement: 'last element',
  },
} as const;

// Reduced motion preference
export const REDUCED_MOTION = 'reduce-motion';

// Accessibility-friendly easing curves (no bounce/elastic that could trigger motion sensitivity)
export const SAFE_EASING_CURVES = [
  'linear',
  'ease',
  'ease-in',
  'ease-out',
  'ease-in-out',
  'sine-in-out',
  'quad-out',
  'cubic-out',
  'cubic-in-out',
  'quart-out',
  'quint-out',
  'expo-out',
  'circ-out',
  'back-out',
] as const;

// Accessibility contrast levels (WCAG AA minimum)
export const CONTRAST = {
  aaNormal: 4.5, // WCAG AA for normal text
  aaLarge: 3, // WCAG AA for large text (18pt+ or 14pt+ bold)
  AAANormal: 7, // WCAG AAA for normal text
  AAALarge: 4.5, // WCAG AAA for large text
} as const;

// Screen reader announcement messages
export const SCREEN_READER = {
  projectSaved: 'Project saved',
  projectFailed: 'Save failed',
  undoPerformed: 'Undo',
  redoPerformed: 'Redo',
  exportStarted: 'Export started',
  exportCompleted: 'Export completed',
  exportFailed: 'Export failed',
  templateSwitched: 'Template switched',
  lookReset: 'Look reset',
  guidesToggled: 'Guides toggled',
} as const;

export type AriaLabel = keyof typeof ARIA;
export type AriaRole = keyof typeof ARIA.role;
export type LiveRegion = keyof typeof ARIA.live;
export type ScreenReaderMessage = keyof typeof SCREEN_READER;

export default ARIA;
