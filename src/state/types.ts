/**
 * The project data model.
 *
 * This file is the contract for the whole app: templates, engine, renderer and
 * UI all speak in these shapes. Nothing here imports anything else except
 * small helper types.
 */
import type { SocialPresetKey } from './config';
import type { VectorNetwork } from '../engine/vectorNetwork';

/** Bumped whenever the persisted shape changes. See `migrate.ts`. */
export const SCHEMA_VERSION = 4 as const;

/** Values a template parameter or a control can hold. */
export type ParamValue = number | string | boolean;

/** Frame shapes the canvas can be set to. */
export type Aspect =
  | '16:9'
  | '9:16'
  | '1:1'
  | '4:5'
  | '5:4'
  | '4:3'
  | '3:4'
  | '21:9'
  | '2:3';

export type ThemeSetting = 'light' | 'dark' | 'system';

export interface AnimationState {
  /** 0 follows the selected template's duration. */
  duration: number;
  alternate: boolean;
  movement: 'auto' | 'continuous' | 'steps' | 'cycle' | 'random';
  direction: 'forward' | 'reverse';
  speed: number;
  /** Amount of per-card phase spread, from 0 to 1. */
  window: number;
  tilt: boolean;
  easingIntensity: number;
  easingCurve: string;
  inOut: boolean;
  previewFps: 15 | 25 | 30 | 60 | 120;
  entrancePreset?: string;
  entranceDuration?: number;
  entranceStagger?: number;
  entranceOrder?: 'forward' | 'reverse' | 'center-out' | 'random';
  exitPreset?: string;
  exitDuration?: number;
  exitStagger?: number;
  exitOrder?: 'forward' | 'reverse' | 'center-out' | 'random';
}

export interface DistributionState {
  enabled: boolean;
  axis: 'vertical' | 'horizontal';
  fill: boolean;
  gap: number;
  columns: number;
  symmetry: number;
  fade: number;
  x: number;
  y: number;
  z: number;
}

export interface CompositionState {
  padding: number;
  displacement: 'normal' | 'organic';
  distribution: DistributionState;
}

/** Your images and videos, in card order. The array order IS the layer order. */
export interface MediaState {
  /** How images are assigned to cards. */
  order: 'in' | 'shuffle';
  /** Drives the shuffle and all per-card randomness. */
  seed: number;
  /** Index in this array = card number. */
  images: MediaItem[];
  /** Optional explicit card-slot -> MediaItem.id overrides. */
  pins?: Record<number, string>;
}

export interface MediaItem {
  /** Stable id — this is all a history snapshot stores. */
  id: string;
  kind: 'image' | 'video';
  name: string;
  width: number;
  height: number;
  /** Videos only, in seconds. */
  duration?: number;
  /** Stock library only — a path, never copied into storage. */
  libraryPath?: string;
}

export interface FrameState {
  aspect: Aspect;
  /** Preview quality hint for the renderer. */
  preview: 'draft' | 'auto' | 'max';
  /** Which safe-zone overlay to draw. Never exported. */
  zone: '' | 'reels' | 'story' | 'feed';
  /** Whether the overlay is shown at all. */
  zoneShow: boolean;
  /** Active social preset key. */
  social: SocialPresetKey | '';
}

/** Still / video / sequence export settings. */
export interface ExportSettings {
  kind: 'video' | 'gif' | 'image' | 'sequence';
  format: 'mp4' | 'webm';
  /** Long edge in pixels: 480 | 720 | 1080 | 1440 | 2160 */
  res: number;
  fps: number;
  quality: 'low' | 'medium' | 'high' | 'max';
  /** 0 means "auto" = exactly one template loop. */
  duration: number;
  /** Fit a whole number of loops into the duration. */
  seamless: boolean;
  // stills
  img: 'png' | 'jpeg' | 'webp';
  scale: number;
  transparent: boolean;
  // gif
  gifWidth: number;
  gifFps: number;
  gifColors: number;
  // image sequence
  seqFps: number;
  /** Enable 4x sub-frame temporal motion blur on video/GIF/sequence export. */
  motionBlur?: boolean;
  /** Mux timeline audio track into MP4/WebM exports (defaults to true when audio exists). */
  includeAudio?: boolean;
  /** Preserve alpha transparency on WebM (VP9) exports. */
  alpha?: boolean;
  /** Render video frames at 2x resolution and downsample for sharper anti-aliased edges. */
  supersample?: boolean;
}

/* ------------------------------------------------------------------ */
/* The "look"                                                         */
/* ------------------------------------------------------------------ */

export type GlassMode = 'all' | 'per';
export type GlassCurve = 'panel' | 'lens' | 'wave';
export type LensMode = 'glass' | 'hole';
export type LensShape = 'pill' | 'circle' | 'square';
export type LensMotion = 'static' | 'drift' | 'sweep' | 'orbit';
export type BgMode =
  | 'solid'
  | 'linear'
  | 'radial'
  | 'mesh'
  | 'reflected'
  | 'diamond'
  | 'conic'
  | 'aurora'
  | 'grid'
  | 'dots'
  | 'holo'
  | 'spotlight'
  | 'plasma'
  | 'image';
export type CardAspect = 'auto' | '1:1' | '4:5' | '3:4' | '2:3' | '9:16' | '16:9' | '8:5';
export type CardMaterial =
  | 'none'
  | 'frosted'
  | 'holographic'
  | 'metal'
  | 'acrylic'
  | 'crt'
  | 'ceramic'
  | 'risograph'
  | 'mercury'
  | 'liquid-chrome'
  | 'holographic-foil'
  | 'grass'
  | 'wildflowers'
  | 'neon'
  | 'neon-sign'
  | 'inflated'
  | 'balloon'
  | 'vinyl-toy'
  | 'clay'
  | 'fluffy'
  | 'jelly'
  | 'cloud'
  | 'cotton-candy'
  | 'pearls'
  | 'cross-stitch'
  | 'charcoal'
  | 'pencil'
  | 'particles'
  | 'fireflies'
  | 'acid-blur'
  | 'fire'
  | 'ice';
export type TitleAnim = 'fade' | 'rise' | 'pop' | 'type' | 'slide'
  | 'cursor-scramble' | 'proofread' | 'telegram' | 'loupe' | 'overtype' | 'autocomplete'
  | 'multi-cursor' | 'swipe' | 't9' | 'find-all' | 'collaborators' | 'live-captions'
  | 'voice-note' | 'speed-reader' | 'screen-reader' | 'filament' | 'photocopy' | 'photon' | 'caustics';
export type LogoPos = 'tl' | 'tr' | 'center' | 'bl' | 'br';

export type KineticSplitMode = 'none' | 'chars' | 'words' | 'lines';
export type KineticSplitOrder = 'forward' | 'reverse' | 'center' | 'edges' | 'random';

export type CardBodyMode = 'smooth' | 'flat';
export type CardTangentMode = 'auto' | 'cylindrical' | 'spherical' | 'helical' | 'arch';

export interface StyleTree {
  card: {
    radius: number;
    border: number;
    aspect: CardAspect;
    material?: CardMaterial;
    bodyMode?: CardBodyMode;
    tangent?: CardTangentMode;
    /** Dynamic motion inertia / flex deformation (0..1). */
    inertia?: number;
    back: 'mirror' | 'same' | 'solid' | 'inverted';
    backColor: string;
    brightness: number;
    opacity: number;
    tint: string;
    tintA: number;
  };
  shadow: { on: boolean; alpha: number; soft: number; offset: number; color: string };
  shade: { on: boolean; amount: number; glare: number; sweep: boolean };
  blur: { on: boolean; depth: number; focus: number; edge: number };
  cardGlass: { on: boolean; width: number; refraction: number; dispersion: number };
  glass: {
    on: boolean;
    mode: GlassMode;
    amount: number;
    top: number;
    bottom: number;
    left: number;
    right: number;
    width: number;
    refraction: number;
    stretch: number;
    bulge: number;
    curve: GlassCurve;
    dispersion: number;
    soften: number;
    feather: number;
    highlight: number;
  };
  lens: {
    on: boolean;
    mode: LensMode;
    shape: LensShape;
    x: number;
    y: number;
    w: number;
    h: number;
    refraction: number;
    frost: number;
    dispersion: number;
    bevel: number;
    highlight: number;
    magnify: number;
    shadow: number;
    tint: string;
    tintA: number;
    motion: LensMotion;
  };
  bg: {
    mode: BgMode;
    /** Up to 4 colours, `#rrggbb`. */
    c: string[];
    /** Optional normalised stop positions (0..1) for multi-stop gradients. */
    stops?: number[];
    /** Number of active gradient stops (2..4). */
    stopCount?: number;
    cycles: number;
    scale: number;
    angle: number;
    amt: number;
    transparent: boolean;
    /** Background image URL / data URL when mode === 'image'. */
    image?: string;
  };
  fx: {
    grainOn?: boolean;
    grain: number;
    grainSize?: number;
    grainAnimated?: boolean;
    vignetteOn?: boolean;
    vignette: number;
    vignetteSoftness?: number;
    vignetteRadius?: number;
    bloomOn?: boolean;
    bloom: number;
    bloomThreshold?: number;
    bloomSpread?: number;
    chromaOn?: boolean;
    chroma: number;
    chromaAngle?: number;
    contrastOn?: boolean;
    contrast: number;
    contrastPivot?: number;
    saturationOn?: boolean;
    saturation: number;
    vibrance?: number;
    exposureOn?: boolean;
    exposure: number;
    gamma?: number;
    halftoneOn?: boolean;
    halftone?: number;
    halftoneSize?: number;
    scanlinesOn?: boolean;
    scanlines?: number;
    scanlinesDensity?: number;
    posterizeOn?: boolean;
    posterize?: number;
    pixelateOn?: boolean;
    pixelate?: number;
    halationOn?: boolean;
    halation?: number;
    halationThresh?: number;
    gradientMapOn?: boolean;
    gradientMapA?: string;
    gradientMapB?: string;
    gradientMapMix?: number;
  };
  camera: { fov: number; zoom: number; orbit: number; tilt: number; drift: number };
  title: {
    on: boolean;
    text: string;
    color: string;
    size: number;
    weight: 400 | 600 | 700;
    font: string;
    y: number;
  };
  labels: {
    on: boolean;
    tl: string;
    tr: string;
    bl: string;
    br: string;
    size: number;
    color: 'auto' | '#ffffff' | '#111111';
    mark: boolean;
    font: string;
  };
  logo: { on: boolean; id: string; pos: LogoPos; size: number; opacity: number };
  anim: {
    on: boolean;
    kind: TitleAnim;
    speed: number;
    at: number;
    dur: number;
    splitMode?: KineticSplitMode;
    splitOrder?: KineticSplitOrder;
    stagger?: number;
    waveAmp?: number;
    skew?: number;
  };
  /** Multi-layer layout overlay stack (text, glass pills, shapes, logos). */
  overlays?: OverlayLayer[];
  /** Per-card transform and style overrides keyed by card index. */
  cardOverrides?: Record<number, CardOverride>;
}

export interface CardOverride {
  x?: number;
  y?: number;
  z?: number;
  rx?: number;
  ry?: number;
  rz?: number;
  sx?: number;
  sy?: number;
  opacity?: number;
  border?: number;
}

export type OverlayKind = 'text' | 'pill' | 'shape' | 'logo';
export type OverlayDepth = 'front' | 'center' | 'back';
export type OverlayAnchor = 'tl' | 'tc' | 'tr' | 'ml' | 'mc' | 'mr' | 'bl' | 'bc' | 'br';
export type OverlayShape = 'rect' | 'circle' | 'ring' | 'line';
export type OverlayAnim = 'none' | 'rise' | 'fade' | 'pop' | 'slide' | 'float';

export interface OverlayLayer {
  id: string;
  kind: OverlayKind;
  on: boolean;
  label: string;
  text: string;
  color: string;
  bgColor: string;
  shape?: OverlayShape;
  logoId?: string;
  depth: OverlayDepth;
  anchor: OverlayAnchor;
  /** Normalized offset (-0.5..0.5) relative to anchor. */
  x: number;
  y: number;
  /** Scale multiplier (0.25..3). */
  scale: number;
  opacity: number;
  anim: OverlayAnim;
}

/* ------------------------------------------------------------------ */
/* The project                                                         */
/* ------------------------------------------------------------------ */

export interface ShotTiming {
  /** Seconds trimmed from the start of the shot's loop (>= 0). */
  trimIn: number;
  /** Seconds trimmed from the end of the shot's loop (>= 0). */
  trimOut: number;
}

export type TransitionKind =
  | 'cut'
  | 'morph'
  | 'crossfade'
  | 'dip'
  | 'slide'
  | 'push'
  | 'wipe'
  | 'zoom'
  | 'blur'
  | 'iris'
  | 'whip';

export type TransitionDirection = 'left' | 'right' | 'up' | 'down';

export type MorphSequence =
  | 'simultaneous'
  | 'cascade'
  | 'reverse'
  | 'center-out'
  | 'edges-in';

export interface Keyframe {
  /** Normalized time in [0, 1] across the shot's duration. */
  time: number;
  value: number;
  /** Optional per-segment cubic-bezier [x1, y1, x2, y2] easing from this keyframe to the next. */
  curve?: [number, number, number, number];
}

export interface AudioTrackState {
  /** IndexedDB media record id storing the audio blob. */
  id: string;
  name: string;
  duration: number;
  /** Normalized RMS amplitude peaks (0..1) for waveform rendering & beat pulse. */
  peaks: number[];
  /** Optional 3-band FFT-like envelopes (0..1) for bass, mid, and treble reactivity. */
  bass?: number[];
  mid?: number[];
  treble?: number[];
  reactBand?: 'full' | 'bass' | 'mid' | 'treble';
  volume: number;
  offset: number;
  beatBpm: number;
  beatReact: number;
}

export interface ShotTransition {
  kind: TransitionKind;
  /** Overlap duration in seconds (0 when kind === 'cut'). */
  duration: number;
  easing: string;
  /** Optional custom cubic-bezier [x1, y1, x2, y2]. */
  curve?: [number, number, number, number];
  direction?: TransitionDirection;
  softness?: number;
  color?: string;
  /** Choreography order for 3D card morph transitions. */
  morphSequence?: MorphSequence;
  /** Stagger spread (0..0.85) across cards during a morph sequence. */
  morphSpread?: number;
}

/* ------------------------------------------------------------------ */
/* Per-Shot Layers, Modular Animators, Shaders, Camera Stops & SFX    */
/* ------------------------------------------------------------------ */

export type LayerKind = 'text' | 'shape' | 'style' | 'shader' | 'media' | 'vector';

export interface StyleStackEntry {
  id: string;
  isRecipe?: boolean;
  isLookSection?: boolean;
  intensity: number;
  speed: number;
  params: Record<string, ParamValue>;
}

export type LayerBlendMode =
  | 'normal'
  | 'darken'
  | 'multiply'
  | 'color-burn'
  | 'lighten'
  | 'screen'
  | 'color-dodge'
  | 'overlay'
  | 'soft-light'
  | 'hard-light'
  | 'difference'
  | 'exclusion'
  | 'hue'
  | 'saturation'
  | 'color'
  | 'luminosity';

export type AnimatorCategory =
  | 'layout'
  | 'transform'
  | 'appearance'
  | 'reveal'
  | 'frame'
  | 'type'
  | 'noise';

export type AnimatorSelector =
  | 'wave'
  | 'random'
  | 'once'
  | 'pulse'
  | 'wiggle'
  | 'music'
  | 'constant';

export type AnimatorSplit = 'letters' | 'words' | 'lines' | 'whole';

export type AnimatorEasing =
  | 'linear'
  | 'ease'
  | 'ease-in'
  | 'ease-out'
  | 'ease-in-out'
  | 'sine-in-out'
  | 'quad-out'
  | 'cubic-out'
  | 'cubic-in-out'
  | 'quart-out'
  | 'quint-out'
  | 'expo-out'
  | 'circ-out'
  | 'back-out'
  | 'bounce-out'
  | 'elastic-out'
  | 'spring-soft'
  | 'spring-bouncy'
  | 'spring-wobbly';

export interface LayerAnimator {
  id: string;
  on: boolean;
  category: AnimatorCategory;
  /** e.g. 'move', 'scale', 'rotate', 'skew', 'blur', 'fade', 'glow', 'scramble', 'typewriter', 'axis', 'tracking', 'wiggle', 'boil' */
  type: string;
  selector: AnimatorSelector;
  split: AnimatorSplit;
  easing: AnimatorEasing;
  /** Primary strength/amount (0..2) */
  amount: number;
  /** Secondary axis/parameter (e.g. X/Y/angle/hue) */
  amountY?: number;
  period: number;
  speed: number;
  phase: number;
  blendIn: number;
  blendOut: number;
  invert?: boolean;
  /** 0 = smooth 60fps; > 0 = stop-motion frame rate (e.g. 8, 12, 15) */
  stopMotionFps?: number;
  /** Variable font axis tag when type === 'axis' (e.g. 'wght', 'opsz', 'wdth') */
  axisTag?: string;
}

export interface RepeaterEnvelope {
  target: 'all' | 'offset' | 'scale' | 'rotate' | 'skew' | 'opacity';
  mode: 'wave' | 'progress';
  from: number;
  to: number;
  period: number;
  shape?: 'sine' | 'triangle' | 'square';
  ease?: AnimatorEasing;
  cascade?: number;
}

export interface RepeaterConfig {
  on: boolean;
  copies: number;
  distribution: 'stack' | 'centered' | 'grid';
  offsetX: number;
  offsetY: number;
  scaleStep: number;
  rotateStep: number;
  skewStep: number;
  fadeStep: number;
  delaySpread: number;
  mirror: 'none' | 'alternate';
  copyColors?: string[];
  copyBlend?: 'normal' | 'add' | 'multiply' | 'screen';
  flow?: number;
  spread?: AnimatorEasing;
  envelope?: RepeaterEnvelope;
  extraEnvelopes?: RepeaterEnvelope[];
}

export interface MovementConfig {
  path: 'none' | 'circle' | 'bounce' | 's-curve';
  turnsPerSec: number;
  radius: number;
  phase: number;
  turnAlongPath?: boolean;
  angle?: number;
  margin?: number;
  ease?: AnimatorEasing;
  oneWay?: boolean;
  hold?: number;
  repeat?: number;
}

export type ShapeKind =
  | 'rectangle'
  | 'capsule'
  | 'circle'
  | 'triangle'
  | 'diamond'
  | 'pentagon'
  | 'hexagon'
  | 'star';

export interface LayerDecorations {
  outline?: { on: boolean; width: number; color: string; opacity: number; position: 'outside' | 'center' | 'inside' };
  shadow?: { on: boolean; offsetX: number; offsetY: number; blur: number; color: string; opacity: number };
  bgBlur?: { on: boolean; blur: number; tintOpacity: number };
}

export interface WordCyclerConfig {
  on: boolean;
  preset: string;
  words: string[];
  hold: number;
  transition: number;
}

export interface TextPathConfig {
  type: 'none' | 'wave' | 'serpentine' | 'frame' | 'arc';
  amplitude: number;
  frequency: number;
  offset: number;
}

export interface TextDeformConfig {
  type: 'none' | 'flag' | 'arc' | 'wedge' | 'barrel' | 'drip' | 'arch' | 'shear';
  amount: number;
  speed: number;
}

export interface Text3DConfig {
  type: 'none' | 'ring' | 'sphere' | 'helix' | 'twisted-bar' | 'stack' | 'cube' | 'sheet';
  tiltX: number;
  tiltY: number;
  speed: number;
  depthTint: number;
}

export interface SelectionAnnotConfig {
  type:
    | 'none'
    | 'frame-select'
    | 'phone-select'
    | 'marker'
    | 'corners-select'
    | 'marching-ants'
    | 'invert-select'
    | 'transform-select'
    | 'caret-select'
    | 'circle-it'
    | 'hand-underline'
    | 'scribble-out'
    | 'hand-box'
    | 'brackets'
    | 'spotlight'
    | 'vector-scan';
  color: string;
  thickness: number;
  progress: number;
}

export interface ShaderRegion {
  /** Normalized 0..1 center X/Y and width/height */
  x: number;
  y: number;
  w: number;
  h: number;
  radius: number;
  softEdge: number;
}

export interface ShotLayer {
  id: string;
  name: string;
  kind: LayerKind;
  visible: boolean;
  locked?: boolean;
  opacity: number;
  blendMode: LayerBlendMode;
  /** Normalized timeline window [0..1] within the shot */
  start: number;
  end: number;
  /** Normalized offset (-0.5..0.5) */
  x: number;
  y: number;
  scale: number;
  rotation: number;
  flipX?: boolean;
  flipY?: boolean;
  material?: CardMaterial;
  animators: LayerAnimator[];
  repeater?: RepeaterConfig;
  movement?: MovementConfig;
  decorations?: LayerDecorations;

  // Text layer payload
  text?: {
    content: string;
    font: string;
    size: number;
    weight: number;
    lineHeight: number;
    letterSpacing: number;
    align: 'left' | 'center' | 'right';
    color: string;
    colorEnd?: string;
    gradient?: boolean;
    gradientAngle?: number;
    axes?: Record<string, number>;
    cycler?: WordCyclerConfig;
    path?: TextPathConfig;
    deform?: TextDeformConfig;
    shape3d?: Text3DConfig;
    selection?: SelectionAnnotConfig;
    marquee?: 'none' | 'ticker' | 'credits';
    /** Applied text preset id from TEXT_PRESETS and its parameter values. */
    presetId?: string;
    presetParams?: Record<string, ParamValue>;
  };

  // Shape layer payload
  shape?: {
    kind: ShapeKind;
    width: number;
    height: number;
    cornerRadius: number;
    color: string;
    colorEnd?: string;
    gradient?: boolean;
  };

  // Shader / Style Adjustment layer payload
  shader?: {
    /** Either a style/shader id (58 styles) or recipe id (40 recipes) */
    id: string;
    isRecipe?: boolean;
    intensity: number;
    speed: number;
    params: Record<string, ParamValue>;
    region?: ShaderRegion;
  };
  /** Multi-style adjustment stack (supports stacking multiple styles & look sections on one layer). */
  styles?: StyleStackEntry[];

  // Media layer payload
  media?: {
    mediaId: string;
    fit: 'cover' | 'contain';
    cornerRadius: number;
  };

  // Vector / SVG / animated sticker / Vector Network path payload
  vector?: {
    /** Built-in sticker/badge preset id, 'custom' for SVG markup, or 'path' for Vector Network. */
    preset: 'sparkle' | 'badge-new' | 'arrow-burst' | 'vinyl' | 'star-seal' | 'custom' | 'path';
    /** Custom SVG markup when preset === 'custom'. */
    svgMarkup?: string;
    /** Graph-based Figma-style Vector Network when preset === 'path'. */
    network?: VectorNetwork;
    /** Stroke width in px (relative to min(W,H)) when preset === 'path'. */
    strokeWidth?: number;
    /** Fill detected closed loops/regions when preset === 'path'. */
    closed?: boolean;
    /** Optional badge label text for badge presets. */
    label?: string;
    color: string;
    accentColor?: string;
    /** Continuous spin speed in degrees/sec (0 = static). */
    spin?: number;
    /** Subtle breathing pulse amplitude (0..0.3). */
    pulse?: number;
  };
}

export interface CameraStop {
  id: string;
  /** Normalized time 0..1 */
  time: number;
  orbit: number;
  tilt: number;
  zoom: number;
  fov: number;
  shake?: number;
}

export type CameraPathMode = 'straight' | 'arc' | 'spline';

export interface SfxSettings {
  enabled: boolean;
  preset: 'auto' | 'click' | 'whoosh' | 'pop' | 'mechanical';
  volume: number;
  pitch: number;
  duckingDb: number;
}

export interface ShotState {
  id: string;
  name: string;
  templateId: string;
  /** Values for this shot's template parameters, keyed by param key. */
  params: Record<string, ParamValue>;
  style: StyleTree;
  animation: AnimationState;
  composition: CompositionState;
  media: MediaState;
  timing: ShotTiming;
  /** Transition entering this shot (shot[0].transitionIn is the loop seam). */
  transitionIn: ShotTransition;
  /** Per-parameter keyframes keyed by dotted `style.*` path. */
  keyframes?: Record<string, Keyframe[]>;
  /** Optional custom cubic-bezier [x1, y1, x2, y2] for keyframe interpolation. */
  easingCurve?: [number, number, number, number];
  /** Per-shot composited layers (text, vector shapes, shaders/recipes, media). */
  layers?: ShotLayer[];
  /** Multi-stop camera path keyframes. */
  cameraStops?: CameraStop[];
  cameraPathMode?: CameraPathMode;
}

export interface ProjectState {
  v: typeof SCHEMA_VERSION;
  name: string;
  /** Ordered sequence of shots. Always contains at least 1 shot. */
  shots: ShotState[];
  /** Currently selected shot id (mirrored to root fields below). */
  activeShotId: string;
  /** Optional timeline audio track with beat-sync settings. */
  audio?: AudioTrackState | null;
  /** Procedural motion SFX and audio ducking settings. */
  sfx?: SfxSettings;
  templateId: string;
  /** Values for the active template's parameters, keyed by param key. */
  params: Record<string, ParamValue>;
  style: StyleTree;
  animation: AnimationState;
  composition: CompositionState;
  /** "Keep my look" when switching templates. */
  keepStyle: boolean;
  media: MediaState;
  frame: FrameState;
  export: ExportSettings;
  theme: ThemeSetting;
}

/* ------------------------------------------------------------------ */
/* Engine types                                                        */
/* ------------------------------------------------------------------ */

export interface FaceRef {
  key: string;    // media key
  aspect: number; // aspect ratio (width/height)
  res: number;    // texture resolution (pixels on long edge)
  kind: 'image' | 'video';
  img: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement;
  tex?: WebGLTexture[];
}

/** Cached face entry with textures ready for rendering. */
export interface FaceEntry {
  tex: WebGLTexture[];
  w: number;
  h: number;
  face: FaceRef;
  info: any;
  used: number;
  k?: string;
  item?: FaceRef;
  ver?: number;
  vt?: number;
  blurT?: number;
  stale?: boolean;
}

export interface FrameBackground {
  mode: number;         // BG_MODES enum
  c: number[];      // up to 4 colours as [r,g,b,a] or just [r,g,b]
  stops: [number, number, number, number];
  stopCount: number;
  phase: number;    // 0..1 animation phase
  cycles: number;   // motion multiplier
  scale: number;    // background scale
  angle: number;    // degrees (UI) / radians (engine converts ×D2R)
  amt: number;      // strength
  transparent: boolean;
  image?: string;
}

export interface CameraDesc {
  fov: number;          // vertical FOV in radians
  eye: [number, number, number]; // world-space eye position
  target: [number, number, number]; // point camera looks at
  up?: [number, number, number]; // up vector
}

export interface CardDesc {
  m: Float32Array;        // model matrix (column-major)
  x: number; y: number; z: number; // world position
  rx: number; ry: number; rz: number; // rotation in radians
  sx: number; sy: number; // scale
  w: number; h: number; // pixel dimensions
  face: FaceRef;        // reference to media (converted to FaceEntry by renderer)
  radius: number;       // corner rounding
  opacity: number;      // 0..1
  blur: number;         // depth-of-field blur
  shade: number;        // edge shading amount 0..1
  border: number;       // rim light
  glare: number;        // glare intensity 0..1
  glareP: number;       // glare phase offset 0..2.8-.8
  backMix: number;      // 0=mirror, 1=solid back
  backCol: number[];    // [r,g,b]
  bright: number;       // card brightness multiplier
  tint: number[];       // [r,g,b]
  tintA: number;        // tint amount 0..1
  glassW: number;       // card glass width 0..1
  glassR: number;       // refraction 0..1.5
  glassD: number;       // dispersion 0..1.5
  crumple: number;      // crumple amount 0..1
  crSeed: number;       // crumple seed
  cloth: number;        // fabric drape amount
  flutter: number;      // fabric movement
  fabricPhase: number;  // deterministic fabric phase
  weave: number;         // fabric texture strength
  fabricSheen: number;  // woven highlight amount
  bend: number;         // bend amount
  bendY: number;        // bendY amount
  zBias: number;        // depth bias
  thick: number;        // card thickness
  edgeCol: number[];    // edge color
  material?: number;    // 0=none, 1..8=surface material
  matTime?: number;     // animation time for material shader
}

export interface ShadowDesc {
  on: boolean; alpha: number; soft: number; offset: number; color: number[];
}

export interface PostDesc {
  labels: boolean; seed: number;
  u: {
    uEdge: number[]; uEW: number; uER: number; uED: number; uES: number; uEF: number; uEH: number; uEB: number; uEX: number;
    uEdgeTint: number[]; uECurve: { i: number; }; uLensOn: number | { i: number }; uLensMode: number | { i: number };
    uLensC: [number, number]; uLensS: [number, number]; uLensR: number;
    uLensRef: number; uLensFrost: number; uLensDisp: number; uLensBevel: number; uLensHi: number; uLensMag: number;
    uLensShadow: number; uLensTint: number[]; uLensTintA: number;
    uGrain: number; uVig: number; uBloom: number; uChroma: number; uContrast: number; uSat: number; uEdgeBlur: number; uExposure: number;
    [key: string]: any;
  };
}

/** Complete frame descriptor for rendering. */
export interface FrameDescriptor {
  W: number;
  H: number;
  bg: FrameBackground | null;
  camera: CameraDesc;
  cards: CardDesc[];
  shadow: ShadowDesc | null;
  flare: any | null;
  post: PostDesc;
}
