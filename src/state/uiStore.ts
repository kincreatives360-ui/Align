import { create } from 'zustand';
import type { ShotLayer } from './types';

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
  | { kind: 'shot-layer'; id: string }
  | null;

interface UiStore {
  /** Which left-hand rail button is active. */
  rail: 'motion' | 'text' | 'styles' | 'materials' | 'media' | 'project';
  /** Whether the left panel is expanded. */
  leftOpen: boolean;
  /** Left panel width in px (desktop). */
  leftWidth: number;
  /** Sub-tab inside the Motion rail section. */
  leftTab: 'templates' | 'controls';
  /** Which right-hand inspector tab is showing. */
  rightTab: 'visual' | 'export' | 'cards';
  /** Whether the right panel is expanded. */
  rightOpen: boolean;
  /** Right panel width in px (desktop). */
  rightWidth: number;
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
  /** Whether the timeline is collapsed to a compact 1-row transport bar. */
  timelineCollapsed: boolean;
  /** Whether per-shot layer sub-tracks are expanded in the timeline. */
  timelineLayersOpen: boolean;
  /** Currently selected ShotLayer id across Timeline and LayersPanel. */
  selectedLayerId: string | null;
  /** In-memory clipboard for copying/pasting layers across shots. */
  copiedLayer: ShotLayer | null;
  /** Whether scrubbing the playhead auto-selects the shot under the playhead. */
  followPlayhead: boolean;
  /** Whether timeline drags snap to grid, shot edges, and audio beats. */
  snapToGrid: boolean;
  /** Temporary In/Out playback loop region on the timeline. */
  workArea: { in: number | null; out: number | null; enabled: boolean };
  /** User-saved custom colour swatches (persisted in localStorage). */
  customPalette: string[];
  /** Currently selected on-canvas element (preview only, never exported). */
  canvasSelection: CanvasSelection;
  /** Active mobile bottom-drawer tab (<= 860px). */
  mobileTab: 'templates' | 'controls' | 'styles' | 'materials' | 'media' | 'visual' | 'project' | 'export';
  /** Whether the mobile bottom-drawer is expanded. */
  mobileDrawerOpen: boolean;
  /** Stage viewport zoom (0 = Fit, or scale factor 0.5..2). */
  stageZoom: number;
  /** Stage viewport pan offset in px when zoomed. */
  stagePan: { x: number; y: number };
  /** Whether Hand (pan) tool is active on the stage. */
  stageHand: boolean;
  /** Whether Pen (vector path drawing) tool is active on the stage. */
  stagePen: boolean;
  /** Whether Vector Edit (Node) mode is active on the stage. */
  stageVectorEdit: boolean;

  setRail: (rail: UiStore['rail']) => void;
  toggleRailSection: (rail: UiStore['rail']) => void;
  setLeftOpen: (open: boolean) => void;
  setLeftWidth: (width: number) => void;
  setLeftTab: (tab: UiStore['leftTab']) => void;
  setRightTab: (tab: UiStore['rightTab']) => void;
  toggleRightSection: (tab: UiStore['rightTab']) => void;
  setRightOpen: (open: boolean) => void;
  setRightWidth: (width: number) => void;
  setMobileTab: (tab: UiStore['mobileTab']) => void;
  setMobileDrawerOpen: (open: boolean) => void;
  setStageZoom: (zoom: number) => void;
  setStagePan: (pan: { x: number; y: number }) => void;
  toggleStageHand: () => void;
  toggleStagePen: () => void;
  toggleStageVectorEdit: () => void;
  setStageVectorEdit: (on: boolean) => void;
  resetStageView: () => void;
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
  toggleTimelineCollapsed: () => void;
  toggleTimelineLayers: () => void;
  setSelectedLayerId: (id: string | null) => void;
  setCopiedLayer: (layer: ShotLayer | null) => void;
  toggleFollowPlayhead: () => void;
  toggleSnapToGrid: () => void;
  setWorkIn: (t: number) => void;
  setWorkOut: (t: number) => void;
  toggleWorkArea: () => void;
  clearWorkArea: () => void;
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

export const DEFAULT_LEFT_WIDTH = 292;
export const DEFAULT_RIGHT_WIDTH = 316;

function loadPanelWidths(): { left: number; right: number } {
  try {
    const raw = localStorage.getItem('ac-panel-widths');
    if (raw) {
      const p = JSON.parse(raw);
      return {
        left: typeof p.left === 'number' ? Math.max(220, Math.min(480, p.left)) : DEFAULT_LEFT_WIDTH,
        right: typeof p.right === 'number' ? Math.max(240, Math.min(520, p.right)) : DEFAULT_RIGHT_WIDTH,
      };
    }
  } catch { /* ignore */ }
  return { left: DEFAULT_LEFT_WIDTH, right: DEFAULT_RIGHT_WIDTH };
}

function savePanelWidths(left: number, right: number): void {
  try {
    localStorage.setItem('ac-panel-widths', JSON.stringify({ left, right }));
  } catch { /* ignore */ }
}

const initialWidths = loadPanelWidths();

export const useUi = create<UiStore>(set => ({
  rail: 'motion',
  leftOpen: true,
  leftWidth: initialWidths.left,
  leftTab: 'templates',
  rightTab: 'visual',
  rightOpen: true,
  rightWidth: initialWidths.right,
  guides: false,
  search: '',
  openCats: {},
  closedSections: {},
  trimShotId: null,
  transitionShotId: null,
  timelineZoom: 1,
  timelineCollapsed: false,
  timelineLayersOpen: false,
  selectedLayerId: null,
  copiedLayer: null,
  followPlayhead: true,
  snapToGrid: true,
  workArea: { in: null, out: null, enabled: false },
  customPalette: loadPalette(),
  canvasSelection: null,
  mobileTab: 'templates',
  mobileDrawerOpen: true,
  stageZoom: 0,
  stagePan: { x: 0, y: 0 },
  stageHand: false,
  stagePen: false,
  stageVectorEdit: false,

  setRail: rail => set({ rail, leftOpen: true }),
  toggleRailSection: rail =>
    set(s => (s.leftOpen && s.rail === rail ? { leftOpen: false } : { rail, leftOpen: true })),
  setLeftOpen: leftOpen => set({ leftOpen }),
  setLeftWidth: w =>
    set(s => {
      const leftWidth = Math.max(220, Math.min(480, Math.round(w)));
      savePanelWidths(leftWidth, s.rightWidth);
      return { leftWidth };
    }),
  setLeftTab: leftTab => set({ leftTab }),
  setRightTab: rightTab => set({ rightTab, rightOpen: true, transitionShotId: null }),
  toggleRightSection: tab =>
    set(s =>
      s.rightOpen && s.rightTab === tab && !s.transitionShotId
        ? { rightOpen: false }
        : { rightTab: tab, rightOpen: true, transitionShotId: null },
    ),
  setRightOpen: rightOpen => set({ rightOpen }),
  setRightWidth: w =>
    set(s => {
      const rightWidth = Math.max(240, Math.min(520, Math.round(w)));
      savePanelWidths(s.leftWidth, rightWidth);
      return { rightWidth };
    }),
  setMobileTab: mobileTab => set({ mobileTab, mobileDrawerOpen: true }),
  setMobileDrawerOpen: mobileDrawerOpen => set({ mobileDrawerOpen }),
  setStageZoom: stageZoom =>
    set(s => ({
      stageZoom,
      stagePan: stageZoom === 0 ? { x: 0, y: 0 } : s.stagePan,
      stageHand: stageZoom === 0 ? false : s.stageHand,
    })),
  setStagePan: stagePan => set({ stagePan }),
  toggleStageHand: () => set(s => ({ stageHand: !s.stageHand, stagePen: false, stageVectorEdit: false })),
  toggleStagePen: () => set(s => ({ stagePen: !s.stagePen, stageHand: false, stageVectorEdit: false })),
  toggleStageVectorEdit: () => set(s => ({ stageVectorEdit: !s.stageVectorEdit, stageHand: false, stagePen: false })),
  setStageVectorEdit: on => set({ stageVectorEdit: on, stageHand: false, stagePen: false }),
  resetStageView: () => set({ stageZoom: 0, stagePan: { x: 0, y: 0 }, stageHand: false, stagePen: false, stageVectorEdit: false }),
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
  openTransition: transitionShotId => set(s => ({ transitionShotId, rightOpen: transitionShotId ? true : s.rightOpen })),
  setTimelineZoom: zoom => set({ timelineZoom: Math.max(1, Math.min(6, zoom)) }),
  toggleTimelineCollapsed: () => set(s => ({ timelineCollapsed: !s.timelineCollapsed })),
  toggleTimelineLayers: () => set(s => ({ timelineLayersOpen: !s.timelineLayersOpen })),
  setSelectedLayerId: selectedLayerId => set({ selectedLayerId }),
  setCopiedLayer: copiedLayer => set({ copiedLayer }),
  toggleFollowPlayhead: () => set(s => ({ followPlayhead: !s.followPlayhead })),
  toggleSnapToGrid: () => set(s => ({ snapToGrid: !s.snapToGrid })),
  setWorkIn: t =>
    set(s => {
      const clean = Math.max(0, Number(t.toFixed(2)));
      const out = s.workArea.out !== null && s.workArea.out > clean + 0.1 ? s.workArea.out : null;
      return { workArea: { in: clean, out, enabled: true } };
    }),
  setWorkOut: t =>
    set(s => {
      const clean = Math.max(0.1, Number(t.toFixed(2)));
      const inPt = s.workArea.in !== null && s.workArea.in < clean - 0.1 ? s.workArea.in : null;
      return { workArea: { in: inPt, out: clean, enabled: true } };
    }),
  toggleWorkArea: () =>
    set(s => ({ workArea: { ...s.workArea, enabled: !s.workArea.enabled } })),
  clearWorkArea: () => set({ workArea: { in: null, out: null, enabled: false } }),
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
