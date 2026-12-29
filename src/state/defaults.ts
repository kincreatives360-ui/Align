import type { StyleTree, ProjectState, FrameState, ExportSettings, MediaState, ShotState, ShotTiming, ShotTransition } from './types';
import { SCHEMA_VERSION } from './types';

/**
 * The neutral starting "look". Every template layers its own preferences on
 * top of this, so it has to be a tasteful all-off default: no effect should
 * be visibly active until someone asks for it.
 */
export const BASE_STYLE: StyleTree = {
  card: {
    radius: .06,
    border: 0,
    aspect: 'auto',
    material: 'none',
    bodyMode: 'smooth',
    tangent: 'auto',
    inertia: 0,
    back: 'mirror',
    backColor: '#1a1a1d',
    brightness: 1,
    opacity: 1,
    tint: '#ffffff',
    tintA: 0,
  },
  shadow: { on: false, alpha: .28, soft: .16, offset: .05, color: '#000000' },
  shade: { on: false, amount: .3, glare: 1, sweep: false },
  blur: { on: false, depth: .25, focus: 0, edge: 0 },
  cardGlass: { on: false, width: .22, refraction: .6, dispersion: .5 },
  glass: { on: false, mode: 'per', amount: 1, top: 0, bottom: 0, left: 1, right: 1, width: .27, refraction: .55, curve: 'panel', dispersion: .6, soften: .45, feather: 0, highlight: .3, bulge: .35, stretch: 0 },
  lens: {
    on: false,
    mode: 'glass',
    shape: 'pill',
    x: .5,
    y: .5,
    w: .62,
    h: .3,
    refraction: .55,
    frost: 0,
    dispersion: .55,
    bevel: .05,
    highlight: .85,
    magnify: .03,
    shadow: .55,
    tint: '#ffffff',
    tintA: .04,
    motion: 'static',
  },
  bg: {
    mode: 'solid',
    c: ['#f4f4f4', '#e6e8ee', '#dfe4ff', '#ffe3ee'],
    cycles: 1,
    scale: 1,
    angle: 34,
    amt: 1,
    transparent: false,
    image: '',
  },
  fx: {
    grainOn: false,
    grain: 0.15,
    grainSize: 1,
    grainAnimated: true,
    vignetteOn: false,
    vignette: 0.35,
    vignetteSoftness: 0.75,
    vignetteRadius: 0.3,
    bloomOn: false,
    bloom: 0.35,
    bloomThreshold: 0.5,
    bloomSpread: 4,
    chromaOn: false,
    chroma: 0.3,
    chromaAngle: 0,
    contrastOn: false,
    contrast: 1,
    contrastPivot: 0.5,
    saturationOn: false,
    saturation: 1,
    vibrance: 0,
    exposureOn: false,
    exposure: 1,
    gamma: 1,
    halftoneOn: false,
    halftone: 0.6,
    halftoneSize: 8,
    scanlinesOn: false,
    scanlines: 0.45,
    scanlinesDensity: 180,
    posterizeOn: false,
    posterize: 6,
    pixelateOn: false,
    pixelate: 8,
    halationOn: false,
    halation: 0.5,
    halationThresh: 0.65,
    gradientMapOn: false,
    gradientMapA: '#0b1026',
    gradientMapB: '#ffd4a3',
    gradientMapMix: 0.75,
  },
  camera: { fov: 30, zoom: 1, orbit: 0, tilt: 0, drift: 0 },
  title: {
    on: false,
    text: 'Collection',
    color: '#121214',
    size: 1,
    weight: 400,
    font: 'Inter',
    y: .5,
  },
  labels: {
    on: false,
    tl: 'AlignCanvas',
    tr: 'Selected work',
    bl: '2026',
    br: 'Made with AlignCanvas',
    size: 1,
    color: 'auto',
    mark: true,
    font: '',
  },
  logo: { on: false, id: '', pos: 'br', size: .14, opacity: 1 },
  anim: {
    on: false,
    kind: 'rise',
    speed: 1,
    at: 0,
    dur: 1,
    splitMode: 'none',
    splitOrder: 'forward',
    stagger: 0.04,
    waveAmp: 0,
    skew: 0,
  },
  overlays: [],
};

export const DEFAULT_FRAME: FrameState = {
  aspect: '5:4',
  preview: 'auto',
  zone: '',
  zoneShow: false,
  social: '',
};

export const DEFAULT_EXPORT: ExportSettings = {
  kind: 'video',
  format: 'mp4',
  res: 1080,
  fps: 60,
  quality: 'high',
  duration: 0,
  seamless: true,
  img: 'png',
  scale: 2160,
  transparent: false,
  gifWidth: 640,
  gifFps: 25,
  gifColors: 256,
  seqFps: 30,
};

export const DEFAULT_MEDIA: MediaState = {
  order: 'in',
  seed: 1,
  images: [],
};

export const DEFAULT_ANIMATION = {
  duration: 0,
  alternate: false,
  movement: 'auto',
  direction: 'forward',
  speed: 1,
  window: 0,
  tilt: false,
  easingIntensity: 0.5,
  easingCurve: 'default',
  inOut: false,
  previewFps: 60,
  entrancePreset: 'none',
  entranceDuration: 0.8,
  entranceStagger: 0.05,
  entranceOrder: 'forward',
  exitPreset: 'none',
  exitDuration: 0.8,
  exitStagger: 0.05,
  exitOrder: 'forward',
} as const;

export const DEFAULT_COMPOSITION = {
  padding: 0,
  displacement: 'normal',
  distribution: {
    enabled: false,
    axis: 'vertical',
    fill: true,
    gap: 0.08,
    columns: 3,
    symmetry: 1,
    fade: 0,
    x: 0,
    y: 0,
    z: 0,
  },
} as const;

export const DEFAULT_SHOT_TIMING: ShotTiming = {
  trimIn: 0,
  trimOut: 0,
};

export const DEFAULT_TRANSITION: ShotTransition = {
  kind: 'cut',
  duration: 0,
  easing: 'power2.inOut',
};

let shotSeq = 0;

/** Generate a unique shot id. */
export function nextShotId(): string {
  shotSeq += 1;
  return `shot-${Date.now().toString(36)}-${shotSeq}`;
}

/** Create a fresh shot with safe defaults. */
export function createShot(overrides: Partial<ShotState> = {}): ShotState {
  return {
    id: overrides.id ?? nextShotId(),
    name: overrides.name ?? 'Shot 1',
    templateId: overrides.templateId ?? 'flare-duo',
    params: overrides.params ? { ...overrides.params } : {},
    style: overrides.style ? structuredClone(overrides.style) : structuredClone(BASE_STYLE),
    animation: overrides.animation ? { ...DEFAULT_ANIMATION, ...overrides.animation } : { ...DEFAULT_ANIMATION },
    composition: overrides.composition
      ? {
          ...DEFAULT_COMPOSITION,
          ...overrides.composition,
          distribution: { ...DEFAULT_COMPOSITION.distribution, ...(overrides.composition.distribution ?? {}) },
        }
      : structuredClone(DEFAULT_COMPOSITION),
    media: overrides.media ? { ...DEFAULT_MEDIA, ...overrides.media, images: [...(overrides.media.images ?? [])], pins: overrides.media.pins ? { ...overrides.media.pins } : undefined } : structuredClone(DEFAULT_MEDIA),
    timing: overrides.timing ? { ...DEFAULT_SHOT_TIMING, ...overrides.timing } : { ...DEFAULT_SHOT_TIMING },
    transitionIn: overrides.transitionIn ? { ...DEFAULT_TRANSITION, ...overrides.transitionIn } : { ...DEFAULT_TRANSITION },
    keyframes: overrides.keyframes ? structuredClone(overrides.keyframes) : undefined,
    easingCurve: overrides.easingCurve ? [...overrides.easingCurve] : undefined,
  };
}

/** A brand-new, empty project. */
export function newProject(): ProjectState {
  const firstShot = createShot({ id: 'shot-1', name: 'Shot 1' });
  return {
    v: SCHEMA_VERSION,
    name: 'Untitled project',
    shots: [firstShot],
    activeShotId: firstShot.id,
    templateId: firstShot.templateId,
    params: { ...firstShot.params },
    style: structuredClone(firstShot.style),
    animation: { ...firstShot.animation },
    composition: structuredClone(firstShot.composition),
    keepStyle: false,
    media: structuredClone(firstShot.media),
    frame: { ...DEFAULT_FRAME },
    export: { ...DEFAULT_EXPORT },
    theme: 'dark',
  };
}
