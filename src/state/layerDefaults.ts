import type { LayerAnimator, ShotLayer, SfxSettings } from './types';

let layerSeq = 0;
export function nextLayerId(prefix = 'layer'): string {
  layerSeq += 1;
  return `${prefix}-${Date.now().toString(36)}-${layerSeq}`;
}

export const DEFAULT_SFX: SfxSettings = {
  enabled: false,
  preset: 'auto',
  volume: 0.65,
  pitch: 1,
  duckingDb: -6,
};

export function createDefaultAnimator(
  overrides: Partial<LayerAnimator> = {},
): LayerAnimator {
  return {
    id: overrides.id ?? nextLayerId('anim'),
    on: overrides.on ?? true,
    category: overrides.category ?? 'transform',
    type: overrides.type ?? 'move',
    selector: overrides.selector ?? 'wave',
    split: overrides.split ?? 'letters',
    easing: overrides.easing ?? 'cubic-out',
    amount: overrides.amount ?? 0.4,
    amountY: overrides.amountY ?? 0,
    period: overrides.period ?? 1.2,
    speed: overrides.speed ?? 1,
    phase: overrides.phase ?? 0,
    blendIn: overrides.blendIn ?? 0.15,
    blendOut: overrides.blendOut ?? 0.15,
    invert: overrides.invert ?? false,
    stopMotionFps: overrides.stopMotionFps ?? 0,
    axisTag: overrides.axisTag,
  };
}

export function createTextLayer(content = 'Kinetic Type'): ShotLayer {
  return {
    id: nextLayerId('txt'),
    name: content.slice(0, 22) || 'Text Layer',
    kind: 'text',
    visible: true,
    opacity: 1,
    blendMode: 'normal',
    start: 0,
    end: 1,
    x: 0,
    y: 0,
    scale: 1,
    rotation: 0,
    material: 'none',
    animators: [],
    text: {
      content,
      font: 'Inter, system-ui, sans-serif',
      size: 0.09,
      weight: 700,
      lineHeight: 1.08,
      letterSpacing: -0.02,
      align: 'center',
      color: '#ffffff',
      colorEnd: '#eac1ff',
      gradient: false,
      gradientAngle: 135,
      axes: { wght: 700, opsz: 32 },
      cycler: { on: false, preset: 'word-cycler', words: ['Create', 'Animate', 'Align'], hold: 0.8, transition: 0.35 },
      path: { type: 'none', amplitude: 0.08, frequency: 1.5, offset: 0 },
      deform: { type: 'none', amount: 0.4, speed: 1 },
      shape3d: { type: 'none', tiltX: 18, tiltY: 0, speed: 0.8, depthTint: 0.45 },
      selection: { type: 'none', color: '#3b82f6', thickness: 2.5, progress: 1 },
      marquee: 'none',
    },
  };
}

export function createShapeLayer(kind: NonNullable<ShotLayer['shape']>['kind'] = 'capsule'): ShotLayer {
  return {
    id: nextLayerId('shp'),
    name: `${kind[0].toUpperCase()}${kind.slice(1)} Shape`,
    kind: 'shape',
    visible: true,
    opacity: 1,
    blendMode: 'normal',
    start: 0,
    end: 1,
    x: 0,
    y: 0,
    scale: 1,
    rotation: 0,
    material: 'none',
    animators: [],
    shape: {
      kind,
      width: 0.36,
      height: 0.16,
      cornerRadius: 0.25,
      color: '#eac1ff',
      colorEnd: '#3b82f6',
      gradient: false,
    },
  };
}

export function createStyleLayer(
  id = 'halftone',
  isRecipe = false,
  label?: string,
  isLookSection = false,
): ShotLayer {
  return {
    id: nextLayerId('sty'),
    name: label ?? (isRecipe ? `Recipe: ${id}` : `Style: ${id}`),
    kind: 'style',
    visible: true,
    opacity: 1,
    blendMode: 'normal',
    start: 0,
    end: 1,
    x: 0,
    y: 0,
    scale: 1,
    rotation: 0,
    animators: [],
    shader: {
      id,
      isRecipe,
      intensity: 0.75,
      speed: 1,
      params: {},
      region: { x: 0.5, y: 0.5, w: 1, h: 1, radius: 0, softEdge: 0 },
    },
    styles: [{ id, isRecipe, isLookSection, intensity: 0.75, speed: 1, params: {} }],
  };
}

export const createShaderLayer = createStyleLayer;

export function createMediaLayer(mediaId: string, name = 'Media Layer'): ShotLayer {
  return {
    id: nextLayerId('med'),
    name,
    kind: 'media',
    visible: true,
    opacity: 1,
    blendMode: 'normal',
    start: 0,
    end: 1,
    x: 0,
    y: 0,
    scale: 0.45,
    rotation: 0,
    material: 'none',
    animators: [],
    media: {
      mediaId,
      fit: 'cover',
      cornerRadius: 0.08,
    },
  };
}

export function createVectorLayer(
  preset: NonNullable<ShotLayer['vector']>['preset'] = 'sparkle',
  name = 'Vector Sticker',
): ShotLayer {
  return {
    id: nextLayerId('vec'),
    name,
    kind: 'vector',
    visible: true,
    opacity: 1,
    blendMode: 'normal',
    start: 0,
    end: 1,
    x: 0,
    y: 0,
    scale: 0.35,
    rotation: 0,
    material: 'none',
    animators: [],
    vector: {
      preset,
      label: preset === 'badge-new' ? 'NEW' : preset === 'star-seal' ? '2026' : '',
      color: '#ffffff',
      accentColor: '#0055ff',
      spin: preset === 'vinyl' || preset === 'star-seal' ? 28 : 0,
      pulse: preset === 'sparkle' ? 0.12 : 0.05,
    },
  };
}
