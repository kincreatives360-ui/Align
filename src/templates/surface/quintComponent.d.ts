import type * as THREE from 'three';

export const MASTER: {
  primary: [number, number, number, number];
  secondary: [number, number, number, number];
};

export const ASPECTS: Record<string, number>;

export const FRAME_ASPECTS: ReadonlyArray<readonly [string, number]>;

export function aspectRatio(label: string): number;

export function placeholderCanvas(
  ci: number,
  ar: number,
  corner: number,
  light?: boolean,
): HTMLCanvasElement | OffscreenCanvas;

export interface ComponentDefinition {
  id: string;
  name: string;
  kind: string;
  version: number;
  layout: Record<string, unknown>;
  pose: {
    tilt: { x: number; y: number; z: number };
    stagger?: { radial: number; vertical: number };
    [key: string]: unknown;
  };
  behaviour: Record<string, unknown>;
  timing: Record<string, unknown>;
  easing: Record<string, unknown>;
  animationIn: Record<string, unknown>;
  content: {
    kind?: string;
    count?: number;
    matte?: boolean;
    aspect?: string;
    [key: string]: unknown;
  };
  params: Record<string, { value: unknown; [key: string]: unknown }>;
  bindings?: Record<string, unknown>;
}

export interface ComponentOptions {
  THREE?: typeof THREE;
  brand?: {
    curve?: string | number[];
    speed?: number;
  };
  format?: string;
  preserveDrawingBuffer?: boolean;
  backContent?: ((ci: number, ar: number, corner: number) => HTMLCanvasElement | null) | null;
  backColor?: string | { g: boolean; c1: string; c2: string; ang?: number; range?: number } | null;
  gradient?: { on?: boolean; opacity?: number; [key: string]: unknown };
  cardImages?: Array<string | HTMLImageElement | HTMLCanvasElement>;
}

export interface QuintComponentInstance {
  mount(el: HTMLElement): QuintComponentInstance;
  setDefinition(def: ComponentDefinition): QuintComponentInstance;
  setBrand(brand: { curve?: string | number[]; speed?: number }): QuintComponentInstance;
  setFormat(label: string): QuintComponentInstance;
  setContent(
    fn: (ci: number, ar: number, corner: number) => HTMLCanvasElement | OffscreenCanvas | null,
  ): QuintComponentInstance;
  refreshContent(): QuintComponentInstance;
  setBackContent(
    fn: ((ci: number, ar: number, corner: number) => HTMLCanvasElement | null) | null,
  ): QuintComponentInstance;
  setBackColor(
    color: string | { g: boolean; c1: string; c2: string; ang?: number; range?: number } | null,
  ): QuintComponentInstance;
  setGradient(cfg: { on?: boolean; opacity?: number; [key: string]: unknown }): QuintComponentInstance;
  setPaused(on: boolean): QuintComponentInstance;
  setLive(fn: ((ci: number) => boolean) | null): QuintComponentInstance;
  setPoseDrag(on: boolean): QuintComponentInstance;
  onPoseChange(
    fn:
      | ((dx: number, dy: number, phase: 'move' | 'end', mod?: { shift?: boolean; meta?: boolean }) => void)
      | null,
  ): QuintComponentInstance;
  pickCard(nx: number, ny: number): { i: number; ci: number } | null;
  getCardRect(ci: number): { x: number; y: number; w: number; h: number } | null;
  setCardPick(ci: number | null): QuintComponentInstance;
  setUniEdit(on: boolean): QuintComponentInstance;
  setUniShow(ci: number | null): QuintComponentInstance;
  replay(t0?: number): QuintComponentInstance;
  resetClock(): QuintComponentInstance;
  cancelOut(): QuintComponentInstance;
  restart(): QuintComponentInstance;
  globeCount(): number;
  portalAnchor(): [number, number] | null;
  spoolClock(): { t: number; R: number; L: number } | null;
  setTimeScale(k: number): QuintComponentInstance;
  setLoopCap(sec: number | null): QuintComponentInstance;
  setExportDriving(on: boolean): QuintComponentInstance;
  setDepthSplit(cv: HTMLCanvasElement | null): QuintComponentInstance;
  onRender(fn: (() => void) | null): QuintComponentInstance;
  renderAt(t: number): QuintComponentInstance;
  renderMorph(
    fromDef: ComponentDefinition,
    toDef: ComponentDefinition,
    fromTime: number,
    toTime: number,
    progress: number,
    opts?: { stagger?: number; arc?: number },
  ): QuintComponentInstance;
  loopPeriod(): number;
  fitFor(label: string): number;
  setIn(o: { type?: string; variant?: unknown }): QuintComponentInstance;
  setOut(o: { type?: string; variant?: unknown; dur?: number }): QuintComponentInstance;
  playOut(t0?: number): QuintComponentInstance;
  resize(): QuintComponentInstance;
  serialize(): ComponentDefinition;
  setRenderSize(w: number, h: number): QuintComponentInstance;
  setFadeColor(css: string): QuintComponentInstance;
  setBackground(css: string | null): QuintComponentInstance;
  setCenterPiece(canvas: HTMLCanvasElement | null): QuintComponentInstance;
  refreshCenter(): QuintComponentInstance;
  setUniLayers(list: Array<Record<string, unknown>>): QuintComponentInstance;
  uniLayers(): Array<{
    id: string;
    x: number;
    y: number;
    k: number;
    s: number;
    op: number;
    over: number;
    z: number;
    im?: number;
    ex?: [number, number, number];
    ey?: [number, number, number];
    wx?: number;
    wy?: number;
    cam?: { cd: number; th: number; asp: number };
  }>;
  readonly canvas: HTMLCanvasElement;
  readonly state: Record<string, unknown>;
  dispose(): void;
}

export function createComponent(def: ComponentDefinition, opts?: ComponentOptions): QuintComponentInstance;
