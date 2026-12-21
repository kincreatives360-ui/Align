import { create } from 'zustand';

/**
 * Everything that is *interface* state rather than *project* state.
 *
 * None of this is ever written into a project file, and none of it appears in
 * an undo snapshot.
 */
export type CanvasSelection =
  | { kind: 'camera' }
  | { kind: 'card'; index: number }
  | { kind: 'title' }
  | { kind: 'labels' }
  | { kind: 'logo' }
  | { kind: 'overlay'; id: string }
  | { kind: 'solar-layer'; id: string }
  | null;

interface UiStore {
  /** Which left-hand rail button is active. */
  rail: 'motion' | 'media' | 'text' | 'project';
  /** Sub-tab inside the Motion rail section. */
  leftTab: 'templates' | 'controls';
  /** Which right-hand inspector tab is showing. */
  rightTab: 'visual' | 'export';
  /** Thirds grid over the canvas. Preview only, never exported. */
  guides: boolean;
  /** Template browser search box. */
  search: string;
  /** Category accordion open/closed, keyed by category id. */
  openCats: Record<string, boolean>;
  /** Control sections that the user has collapsed. */
  closedSections: Record<string, boolean>;
  /** Shot id currently open in Trim mode (null = main sequence view). */
  trimShotId: string | null;
  /** Shot id whose transitionIn is being edited in RightPanel. */
  transitionShotId: string | null;
  /** Horizontal timeline zoom factor (1 = fit to width). */
  timelineZoom: number;
  /** Whether scrubbing the playhead auto-selects the shot under the playhead. */
  followPlayhead: boolean;
  /** User-saved custom colour swatches (persisted in localStorage). */
  customPalette: string[];
  /** Currently selected on-canvas element (preview only, never exported). */
  canvasSelection: CanvasSelection;
  /** Active mobile bottom-drawer tab (<= 860px). */
  mobileTab: 'templates' | 'controls' | 'media' | 'visual' | 'export';
  /** Whether the mobile bottom-drawer is expanded. */
  mobileDrawerOpen: boolean;

  setRail: (rail: UiStore['rail']) => void;
  setLeftTab: (tab: UiStore['leftTab']) => void;
  setRightTab: (tab: UiStore['rightTab']) => void;
  setMobileTab: (tab: UiStore['mobileTab']) => void;
  setMobileDrawerOpen: (open: boolean) => void;
  toggleGuides: () => void;
  setSearch: (q: string) => void;
  toggleCat: (id: string) => void;
  toggleSection: (id: string) => void;
  openSection: (id: string) => void;
  setCanvasSelection: (sel: CanvasSelection) => void;
  openTrim: (shotId: string) => void;
  closeTrim: () => void;
  openTransition: (shotId: string | null) => void;
  setTimelineZoom: (zoom: number) => void;
  toggleFollowPlayhead: () => void;
  addPaletteColor: (hex: string) => void;
  removePaletteColor: (hex: string) => void;
}

const DEFAULT_PALETTE = ['#0c0c0e', '#ffffff', '#eac1ff', '#0055ff'];

function loadPalette(): string[] {
  try {
    const raw = localStorage.getItem('ac-palette');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.every(x => typeof x === 'string')) return parsed.slice(0, 12);
    }
  } catch { /* ignore */ }
  return DEFAULT_PALETTE;
}

function savePalette(palette: string[]): void {
  try {
    localStorage.setItem('ac-palette', JSON.stringify(palette));
  } catch { /* ignore */ }
}

export const useUi = create<UiStore>(set => ({
  rail: 'motion',
  leftTab: 'templates',
  rightTab: 'visual',
  guides: false,
  search: '',
  openCats: {},
  closedSections: {},
  trimShotId: null,
  transitionShotId: null,
  timelineZoom: 1,
  followPlayhead: true,
  customPalette: loadPalette(),
  canvasSelection: null,
  mobileTab: 'templates',
  mobileDrawerOpen: true,

  setRail: rail => set({ rail }),
  setLeftTab: leftTab => set({ leftTab }),
  setRightTab: rightTab => set({ rightTab, transitionShotId: null }),
  setMobileTab: mobileTab => set({ mobileTab, mobileDrawerOpen: true }),
  setMobileDrawerOpen: mobileDrawerOpen => set({ mobileDrawerOpen }),
  toggleGuides: () => set(s => ({ guides: !s.guides })),
  setSearch: search => set({ search }),
  toggleCat: id =>
    set(s => ({ openCats: { ...s.openCats, [id]: !s.openCats[id] } })),
  toggleSection: id =>
    set(s => ({ closedSections: { ...s.closedSections, [id]: !s.closedSections[id] } })),
  openSection: id =>
    set(s => {
      if (!s.closedSections[id]) return s;
      const next = { ...s.closedSections };
      delete next[id];
      return { closedSections: next };
    }),
  setCanvasSelection: canvasSelection => set({ canvasSelection }),
  openTrim: trimShotId => set({ trimShotId }),
  closeTrim: () => set({ trimShotId: null }),
  openTransition: transitionShotId => set({ transitionShotId }),
  setTimelineZoom: zoom => set({ timelineZoom: Math.max(1, Math.min(6, zoom)) }),
  toggleFollowPlayhead: () => set(s => ({ followPlayhead: !s.followPlayhead })),
  addPaletteColor: hex =>
    set(s => {
      const norm = hex.toLowerCase();
      if (s.customPalette.some(c => c.toLowerCase() === norm)) return s;
      const next = [...s.customPalette, norm].slice(-12);
      savePalette(next);
      return { customPalette: next };
    }),
  removePaletteColor: hex =>
    set(s => {
      const norm = hex.toLowerCase();
      const next = s.customPalette.filter(c => c.toLowerCase() !== norm);
      savePalette(next);
      return { customPalette: next };
    }),
}));

/** Sections are open unless the user has closed them. */
export const isSectionOpen = (id: string): boolean => !useUi.getState().closedSections[id];
