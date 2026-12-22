import type {
  AnimatorEasing,
  AnimatorSelector,
  AnimatorSplit,
  LayerAnimator,
  MovementConfig,
  ParamValue,
  RepeaterConfig,
  ShotLayer,
} from '../state/types';

export type TextPresetCategoryId =
  | 'change-font'
  | 'variable-axes'
  | 'motion'
  | 'scale'
  | 'rotate'
  | 'color'
  | 'fade'
  | 'music'
  | 'enter'
  | 'exit'
  | 'selection'
  | '3d'
  | 'path'
  | 'deform'
  | 'pixel-assemble'
  | 'transitions'
  | 'repeater'
  | 'movement'
  | 'cycler'
  | 'marquee';

export interface TextPresetParamDef {
  key: string;
  label: string;
  type: 'range' | 'select' | 'toggle' | 'color' | 'text';
  min?: number;
  max?: number;
  step?: number;
  options?: Array<{ value: string; label: string }>;
  def: ParamValue;
  placeholder?: string;
  when?: (params: Record<string, ParamValue>) => boolean;
}

export interface TextPresetDef {
  id: string;
  name: string;
  category: TextPresetCategoryId;
  animators?: Array<Partial<LayerAnimator>>;
  textPatch?: Partial<NonNullable<ShotLayer['text']>>;
  repeater?: Partial<RepeaterConfig>;
  movement?: Partial<MovementConfig>;
  params: TextPresetParamDef[];
}

export const TEXT_PRESET_CATEGORIES: Array<{ id: TextPresetCategoryId; label: string }> = [
  { id: 'change-font', label: 'Change font' },
  { id: 'variable-axes', label: 'Variable axes' },
  { id: 'motion', label: 'Motion' },
  { id: 'scale', label: 'Scale' },
  { id: 'rotate', label: 'Rotate' },
  { id: 'color', label: 'Color' },
  { id: 'fade', label: 'Fade' },
  { id: 'music', label: 'Music' },
  { id: 'enter', label: 'Enter' },
  { id: 'exit', label: 'Exit' },
  { id: 'selection', label: 'Selection' },
  { id: '3d', label: '3D' },
  { id: 'path', label: 'Path' },
  { id: 'deform', label: 'Deform' },
  { id: 'pixel-assemble', label: 'Pixel assemble' },
  { id: 'transitions', label: 'Transitions' },
  { id: 'repeater', label: 'Repeater' },
  { id: 'cycler', label: 'Word cycler' },
  { id: 'movement', label: 'Movement' },
  { id: 'marquee', label: 'Marquee' },
];

const SELECTOR_PARAM: TextPresetParamDef = {
  key: 'selector',
  label: 'Selector',
  type: 'select',
  def: 'wave',
  options: [
    { value: 'wave', label: 'Wave' },
    { value: 'pulse', label: 'Pulse' },
    { value: 'once', label: 'Once' },
    { value: 'random', label: 'Random' },
    { value: 'wiggle', label: 'Wiggle' },
    { value: 'music', label: 'Music' },
    { value: 'constant', label: 'Constant' },
  ],
};

const BY_PARAM: TextPresetParamDef = {
  key: 'by',
  label: 'By',
  type: 'select',
  def: 'letters',
  options: [
    { value: 'letters', label: 'Letters' },
    { value: 'words', label: 'Words' },
    { value: 'lines', label: 'Lines' },
    { value: 'whole', label: 'Whole text' },
  ],
};

const ORDER_PARAM: TextPresetParamDef = {
  key: 'unitOrder',
  label: 'Unit order',
  type: 'select',
  def: 'forward',
  options: [
    { value: 'forward', label: 'Forward' },
    { value: 'reverse', label: 'Reverse' },
    { value: 'center', label: 'From center' },
    { value: 'random', label: 'Random' },
  ],
};

const EASING_PARAM: TextPresetParamDef = {
  key: 'easing',
  label: 'Easing',
  type: 'select',
  def: 'ease-out',
  options: [
    { value: 'linear', label: 'Linear' },
    { value: 'ease-in', label: 'Ease in' },
    { value: 'ease-out', label: 'Ease out' },
    { value: 'ease-in-out', label: 'Ease in-out' },
    { value: 'sine-in-out', label: 'Sine in-out' },
    { value: 'cubic-out', label: 'Cubic out' },
    { value: 'quart-out', label: 'Quart out' },
    { value: 'expo-out', label: 'Expo out' },
    { value: 'back-out', label: 'Back out' },
    { value: 'bounce-out', label: 'Bounce out' },
    { value: 'elastic-out', label: 'Elastic out' },
  ],
};

function makeAnim(
  id: string,
  name: string,
  category: TextPresetCategoryId,
  type: string,
  opts: {
    selector?: AnimatorSelector;
    split?: AnimatorSplit;
    easing?: AnimatorEasing;
    amount?: number;
    amountY?: number;
    period?: number;
    speed?: number;
    phase?: number;
    invert?: boolean;
    axisTag?: string;
    extraParams?: TextPresetParamDef[];
    extraAnimators?: Array<Partial<LayerAnimator>>;
  } = {},
): TextPresetDef {
  const sel = opts.selector ?? 'wave';
  const baseParams: TextPresetParamDef[] = [
    { ...SELECTOR_PARAM, def: sel },
    { ...BY_PARAM, def: opts.split ?? 'letters' },
    { ...EASING_PARAM, def: opts.easing ?? 'ease-out' },
  ];
  if (sel === 'once') {
    baseParams.push(
      { key: 'stagger', label: 'Stagger, s', type: 'range', min: 0, max: 0.5, step: 0.01, def: 0.08 },
      ORDER_PARAM,
      { key: 'invert', label: 'Invert', type: 'toggle', def: Boolean(opts.invert) },
    );
  } else if (sel === 'wave') {
    baseParams.push(
      { key: 'period', label: 'Period', type: 'range', min: 1, max: 40, step: 0.5, def: opts.period ?? 6 },
      { key: 'speed', label: 'Speed', type: 'range', min: 0.05, max: 4, step: 0.05, def: opts.speed ?? 0.5 },
      { key: 'phase', label: 'Phase', type: 'range', min: 0, max: 1, step: 0.05, def: opts.phase ?? 0 },
    );
  } else if (sel === 'pulse') {
    baseParams.push(
      { key: 'speed', label: 'Frequency', type: 'range', min: 0.1, max: 8, step: 0.1, def: opts.speed ?? 0.4 },
      { key: 'pulseShape', label: 'Pulse shape', type: 'select', def: 'sine', options: [{ value: 'sine', label: 'Sine' }, { value: 'square', label: 'Square' }] },
    );
  } else if (sel === 'random' || sel === 'wiggle') {
    baseParams.push(
      { key: 'speed', label: sel === 'random' ? 'Jitter, Hz' : 'Wiggle, Hz', type: 'range', min: 0.1, max: 15, step: 0.1, def: opts.speed ?? 2 },
    );
  } else if (sel === 'music') {
    baseParams.push(
      { key: 'band', label: 'Band', type: 'select', def: 'bass', options: [{ value: 'bass', label: 'Bass' }, { value: 'all', label: 'All' }, { value: 'high', label: 'High' }] },
      { key: 'decay', label: 'Decay, s', type: 'range', min: 0.05, max: 1, step: 0.05, def: 0.25 },
    );
  }
  baseParams.push({ key: 'amount', label: 'Amount', type: 'range', min: 0, max: 3, step: 0.05, def: opts.amount ?? 0.5 });

  const mergedParams: TextPresetParamDef[] = [...baseParams];
  for (const ep of opts.extraParams ?? []) {
    const existingIdx = mergedParams.findIndex(p => p.key === ep.key);
    if (existingIdx >= 0) mergedParams[existingIdx] = ep;
    else mergedParams.push(ep);
  }

  return {
    id,
    name,
    category,
    animators: [
      {
        type,
        selector: sel,
        split: opts.split ?? 'letters',
        easing: opts.easing ?? 'ease-out',
        amount: opts.amount ?? 0.5,
        amountY: opts.amountY ?? 0,
        period: opts.period ?? 6,
        speed: opts.speed ?? 0.6,
        phase: opts.phase ?? 0,
        invert: opts.invert ?? false,
        axisTag: opts.axisTag,
      },
      ...(opts.extraAnimators ?? []),
    ],
    params: mergedParams,
  };
}

export const TEXT_PRESETS: TextPresetDef[] = [
  // 1. Change font (2)
  makeAnim('change-font', 'Change Font', 'change-font', 'change-font', {
    selector: 'once', split: 'words', easing: 'expo-out', amount: 1, speed: 0.17,
    extraParams: [
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 6, step: 0.1, def: 3 },
      {
        key: 'toFont',
        label: 'Change font to',
        type: 'select',
        def: 'Fraunces, Georgia, serif',
        options: [
          { value: 'Fraunces, Georgia, serif', label: 'Fraunces (Serif)' },
          { value: '"Playfair Display", Georgia, serif', label: 'Playfair Display' },
          { value: 'Inter, system-ui, sans-serif', label: 'Inter (Sans)' },
          { value: '"Space Grotesk", system-ui, sans-serif', label: 'Space Grotesk' },
          { value: '"JetBrains Mono", monospace', label: 'JetBrains Mono' },
          { value: 'Oswald, Impact, sans-serif', label: 'Oswald (Condensed)' },
          { value: 'Syne, system-ui, sans-serif', label: 'Syne (Display)' },
        ],
      },
      {
        key: 'kind',
        label: 'Kind',
        type: 'select',
        def: 'shape',
        options: [
          { value: 'shape', label: 'Shape' },
          { value: 'dissolve', label: 'Dissolve' },
          { value: 'instant', label: 'Instant' },
        ],
      },
      { key: 'from', label: 'From', type: 'range', min: 0, max: 1, step: 0.01, def: 0 },
      { key: 'to', label: 'To', type: 'range', min: 0, max: 1, step: 0.01, def: 1 },
      { key: 'gooey', label: 'Gooey', type: 'toggle', def: true, when: p => p.kind === 'shape' },
      { key: 'softness', label: 'Softness', type: 'range', min: 0.015, max: 0.05, step: 0.001, def: 0.05, when: p => p.kind !== 'instant' },
      { key: 'plumpness', label: 'Plumpness', type: 'range', min: 0.2, max: 0.4, step: 0.01, def: 0.25, when: p => p.kind !== 'instant' },
      { key: 'flow', label: 'Flow', type: 'range', min: 1, max: 1.6, step: 0.1, def: 1.4, when: p => p.kind === 'shape' },
      { key: 'overlap', label: 'Overlap', type: 'range', min: 0, max: 0.5, step: 0.01, def: 0.35, when: p => p.kind === 'dissolve' },
    ],
  }),
  makeAnim('anagram', 'Anagram', 'change-font', 'anagram', {
    selector: 'once', split: 'letters', easing: 'ease-in-out', amount: 1, speed: 0.04,
    extraParams: [
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 5, step: 0.1, def: 1.2 },
      { key: 'toText', label: 'To text', type: 'text', def: '', placeholder: 'Shuffled letters' },
      {
        key: 'anagramPath',
        label: 'Path',
        type: 'select',
        def: 'arc',
        options: [
          { value: 'straight', label: 'Straight' },
          { value: 'arc', label: 'Arc' },
          { value: 'arc-tilt', label: 'Arc + tilt' },
        ],
      },
      { key: 'arcHeight', label: 'Arc height', type: 'range', min: 0, max: 3, step: 0.05, def: 1, when: p => p.anagramPath !== 'straight' },
      { key: 'tilt', label: 'Tilt', type: 'range', min: 0, max: 45, step: 1, def: 14, when: p => p.anagramPath === 'arc-tilt' },
      { key: 'fade', label: 'Fade', type: 'range', min: 0, max: 1, step: 0.01, def: 0.6 },
      { key: 'blur', label: 'Blur', type: 'range', min: 0, max: 2, step: 0.05, def: 0 },
      { key: 'from', label: 'From', type: 'range', min: 0, max: 1, step: 0.01, def: 0 },
      { key: 'to', label: 'To', type: 'range', min: 0, max: 1, step: 0.01, def: 1 },
    ],
  }),

  // 2. Variable axes (4)
  makeAnim('axes-wave', 'Axes wave', 'variable-axes', 'axis', {
    selector: 'wave', split: 'letters', easing: 'linear', amount: 0.8, period: 6, speed: 0.5, axisTag: 'wght',
    extraParams: [
      { key: 'peak', label: 'Peak', type: 'range', min: 0, max: 1, step: 0.05, def: 0 },
      {
        key: 'axisTag',
        label: 'Axis',
        type: 'select',
        def: 'wght',
        options: [
          { value: 'wght', label: 'Weight (wght)' },
          { value: 'wdth', label: 'Width (wdth)' },
          { value: 'slnt', label: 'Slant (slnt)' },
          { value: 'opsz', label: 'Optical Size (opsz)' },
        ],
      },
      { key: 'fromStatic', label: 'From static value', type: 'toggle', def: false },
      { key: 'from', label: 'From', type: 'range', min: 100, max: 900, step: 10, def: 200, when: p => !p.fromStatic },
      { key: 'to', label: 'To', type: 'range', min: 100, max: 900, step: 10, def: 900 },
    ],
  }),
  makeAnim('axes-pulse', 'Axes pulse', 'variable-axes', 'axis', {
    selector: 'pulse', split: 'whole', easing: 'linear', amount: 0.8, speed: 0.4, axisTag: 'wght',
    extraParams: [
      { key: 'duty', label: 'Duty', type: 'range', min: 0.05, max: 0.95, step: 0.05, def: 0.5, when: p => p.pulseShape === 'square' },
      { key: 'stepsOn', label: 'Steps', type: 'toggle', def: false },
      { key: 'levels', label: 'Levels', type: 'range', min: 2, max: 8, step: 1, def: 4, when: p => Boolean(p.stepsOn) },
      {
        key: 'axisTag',
        label: 'Axis',
        type: 'select',
        def: 'wght',
        options: [
          { value: 'wght', label: 'Weight (wght)' },
          { value: 'wdth', label: 'Width (wdth)' },
          { value: 'slnt', label: 'Slant (slnt)' },
          { value: 'opsz', label: 'Optical Size (opsz)' },
        ],
      },
      { key: 'fromStatic', label: 'From static value', type: 'toggle', def: false },
      { key: 'from', label: 'From', type: 'range', min: 100, max: 900, step: 10, def: 200, when: p => !p.fromStatic },
      { key: 'to', label: 'To', type: 'range', min: 100, max: 900, step: 10, def: 900 },
    ],
  }),
  makeAnim('axes-random', 'Axes random', 'variable-axes', 'axis', {
    selector: 'random', split: 'letters', easing: 'linear', amount: 0.8, speed: 2, axisTag: 'wght',
    extraAnimators: [{ type: 'rotate', selector: 'random', split: 'letters', amount: 0.25, speed: 2 }],
    extraParams: [
      {
        key: 'axisTag',
        label: 'Axis',
        type: 'select',
        def: 'wght',
        options: [
          { value: 'wght', label: 'Weight (wght)' },
          { value: 'wdth', label: 'Width (wdth)' },
          { value: 'slnt', label: 'Slant (slnt)' },
          { value: 'opsz', label: 'Optical Size (opsz)' },
        ],
      },
      { key: 'fromStatic', label: 'From static value', type: 'toggle', def: false },
      { key: 'from', label: 'From', type: 'range', min: 100, max: 900, step: 10, def: 200, when: p => !p.fromStatic },
      { key: 'to', label: 'To', type: 'range', min: 100, max: 900, step: 10, def: 900 },
      { key: 'rotFrom', label: 'From, °', type: 'range', min: -45, max: 45, step: 1, def: -5 },
      { key: 'rotTo', label: 'Rotate, °', type: 'range', min: -45, max: 45, step: 1, def: 10 },
    ],
  }),
  makeAnim('axes-build', 'Axes build', 'variable-axes', 'axis', {
    selector: 'once', split: 'letters', easing: 'linear', amount: 0.8, speed: 0.08, axisTag: 'wght',
    extraParams: [
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 6, step: 0.1, def: 2 },
      { key: 'pingPong', label: 'Ping-pong', type: 'toggle', def: false },
      { key: 'hold', label: 'Hold', type: 'range', min: 0, max: 0.9, step: 0.05, def: 0, when: p => Boolean(p.pingPong) },
      {
        key: 'axisTag',
        label: 'Axis',
        type: 'select',
        def: 'wght',
        options: [
          { value: 'wght', label: 'Weight (wght)' },
          { value: 'wdth', label: 'Width (wdth)' },
          { value: 'slnt', label: 'Slant (slnt)' },
          { value: 'opsz', label: 'Optical Size (opsz)' },
        ],
      },
      { key: 'fromStatic', label: 'From static value', type: 'toggle', def: false },
      { key: 'from', label: 'From', type: 'range', min: 100, max: 900, step: 10, def: 200, when: p => !p.fromStatic },
      { key: 'to', label: 'To', type: 'range', min: 100, max: 900, step: 10, def: 900 },
    ],
  }),

  // 3. Motion (9)
  makeAnim('motion-bounce', 'Bounce', 'motion', 'move', {
    selector: 'wave', split: 'letters', easing: 'linear', amount: 0.12, period: 5, speed: 1,
    extraParams: [
      { key: 'variant', label: 'Variant', type: 'select', def: 'bounce', options: [{ value: 'bounce', label: 'Bounce' }, { value: 'jelly-jump', label: 'Jelly jump' }] },
      { key: 'peak', label: 'Peak', type: 'range', min: 0, max: 1, step: 0.05, def: 0 },
      { key: 'xEm', label: 'X, em', type: 'range', min: -1, max: 1, step: 0.02, def: 0 },
      { key: 'yEm', label: 'Y, em', type: 'range', min: -1, max: 1, step: 0.02, def: 0.12 },
      { key: 'rotDeg', label: 'Rotate, °', type: 'range', min: -45, max: 45, step: 1, def: 6, when: p => p.variant === 'jelly-jump' },
      { key: 'scaleAdd', label: 'Scale +', type: 'range', min: -0.5, max: 1, step: 0.02, def: 0.12, when: p => p.variant === 'jelly-jump' },
    ],
  }),
  makeAnim('motion-shake', 'Shake', 'motion', 'move', {
    selector: 'random', split: 'letters', easing: 'linear', amount: 0.04, amountY: 0.03, speed: 10,
    extraParams: [
      { key: 'xEm', label: 'X, em', type: 'range', min: -1, max: 1, step: 0.01, def: 0.03 },
      { key: 'yEm', label: 'Y, em', type: 'range', min: -1, max: 1, step: 0.01, def: 0.04 },
    ],
  }),
  makeAnim('motion-spacing-wave', 'Spacing wave', 'motion', 'move', {
    selector: 'wave', split: 'letters', easing: 'linear', amount: 0.1, period: 4, speed: 0.6,
    extraParams: [
      { key: 'peak', label: 'Peak', type: 'range', min: 0, max: 1, step: 0.05, def: 0 },
      { key: 'xEm', label: 'X, em', type: 'range', min: -1, max: 1, step: 0.02, def: 0.1 },
      { key: 'yEm', label: 'Y, em', type: 'range', min: -1, max: 1, step: 0.02, def: 0 },
    ],
  }),
  makeAnim('motion-orbit', 'Orbit', 'motion', 'move', {
    selector: 'wave', split: 'letters', easing: 'linear', amount: 0.25, period: 6, speed: 0.5,
    extraAnimators: [{ type: 'move', selector: 'wave', split: 'letters', easing: 'linear', amount: 0, amountY: 0.25, period: 6, speed: 0.5, phase: 0.25 }],
    extraParams: [
      { key: 'peak', label: 'Peak', type: 'range', min: 0, max: 1, step: 0.05, def: 0 },
      { key: 'xEm', label: 'X, em', type: 'range', min: -1, max: 1, step: 0.02, def: 0.25 },
      { key: 'yEm', label: 'Y, em', type: 'range', min: -1, max: 1, step: 0.02, def: 0.25 },
    ],
  }),
  makeAnim('motion-shake-2d', 'Shake 2D', 'motion', 'scatter', {
    selector: 'pulse', split: 'letters', easing: 'linear', amount: 0.12, speed: 4,
    extraParams: [
      { key: 'pulseShape', label: 'Pulse shape', type: 'select', def: 'square', options: [{ value: 'sine', label: 'Sine' }, { value: 'square', label: 'Square' }] },
      { key: 'duty', label: 'Duty', type: 'range', min: 0.05, max: 0.95, step: 0.05, def: 0.5, when: p => p.pulseShape === 'square' },
      { key: 'scatterEm', label: 'Scatter, em', type: 'range', min: 0, max: 4, step: 0.02, def: 0.12 },
      { key: 'seed', label: 'Seed', type: 'range', min: 0, max: 999, step: 1, def: 0 },
    ],
  }),
  makeAnim('motion-strobe-steps', 'Strobe steps', 'motion', 'rotate', {
    selector: 'pulse', split: 'letters', easing: 'linear', amount: 0.2, speed: 3,
    extraParams: [
      { key: 'pulseShape', label: 'Pulse shape', type: 'select', def: 'square', options: [{ value: 'sine', label: 'Sine' }, { value: 'square', label: 'Square' }] },
      { key: 'duty', label: 'Duty', type: 'range', min: 0.05, max: 0.95, step: 0.05, def: 0.5, when: p => p.pulseShape === 'square' },
      { key: 'stepsOn', label: 'Steps', type: 'toggle', def: true },
      { key: 'levels', label: 'Levels', type: 'range', min: 2, max: 8, step: 1, def: 3, when: p => Boolean(p.stepsOn) },
      { key: 'rotFrom', label: 'From, °', type: 'range', min: -90, max: 90, step: 1, def: 0 },
      { key: 'rotDeg', label: 'Rotate, °', type: 'range', min: -90, max: 90, step: 1, def: 8 },
    ],
  }),
  makeAnim('motion-float', 'Float', 'motion', 'wiggle', {
    selector: 'constant', split: 'words', easing: 'linear', amount: 0.16, amountY: 0.12, speed: 0.4,
    extraParams: [
      { key: 'wiggleX', label: 'Wiggle X, em', type: 'range', min: -4, max: 4, step: 0.01, def: 0.12 },
      { key: 'wiggleY', label: 'Wiggle Y, em', type: 'range', min: -4, max: 4, step: 0.01, def: 0.16 },
      { key: 'wiggleRot', label: 'Wiggle, °', type: 'range', min: -180, max: 180, step: 0.5, def: 0 },
      { key: 'wiggleHz', label: 'Speed, Hz', type: 'range', min: 0, max: 20, step: 0.1, def: 0.4 },
    ],
  }),
  makeAnim('motion-smear', 'Smear', 'motion', 'smear', {
    selector: 'constant', split: 'letters', easing: 'linear', amount: 0.3, speed: 0.7,
    extraParams: [
      { key: 'stretch', label: 'Stretch', type: 'range', min: 0, max: 2, step: 0.05, def: 0.3 },
      { key: 'squash', label: 'Squash', type: 'range', min: 0, max: 2, step: 0.05, def: 0.3 },
      { key: 'cross', label: 'Cross', type: 'range', min: 0, max: 1, step: 0.05, def: 0.7 },
      { key: 'spring', label: 'Spring', type: 'range', min: 0, max: 1, step: 0.05, def: 0.5 },
      { key: 'maxDeform', label: 'Max', type: 'range', min: 0, max: 1.5, step: 0.05, def: 0.6 },
      { key: 'upright', label: 'Upright', type: 'toggle', def: false },
    ],
  }),
  makeAnim('motion-boil', 'Boil', 'motion', 'boil', {
    selector: 'constant', split: 'letters', easing: 'linear', amount: 0.02, speed: 10,
    extraParams: [
      { key: 'boilAmount', label: 'Amount, em', type: 'range', min: 0, max: 0.3, step: 0.005, def: 0.02 },
      { key: 'boilSize', label: 'Size, em', type: 'range', min: 0.02, max: 1, step: 0.01, def: 0.12 },
      { key: 'boilRate', label: 'Rate, /s', type: 'range', min: 1, max: 30, step: 1, def: 10 },
      { key: 'boilSmooth', label: 'Smooth', type: 'range', min: 0, max: 1, step: 0.05, def: 0.5 },
    ],
  }),

  // 4. Scale (7)
  makeAnim('scale-wave', 'Scale wave', 'scale', 'scale', {
    selector: 'wave', split: 'letters', easing: 'linear', amount: 0.35, period: 8, speed: 0.5,
    extraParams: [
      { key: 'variant', label: 'Variant', type: 'select', def: 'wave', options: [{ value: 'wave', label: 'Wave' }, { value: 'spotlight', label: 'Spotlight' }] },
      { key: 'peak', label: 'Peak', type: 'range', min: 0, max: 1, step: 0.05, def: 0.35 },
      { key: 'scaleAdd', label: 'Scale +', type: 'range', min: -0.9, max: 2.5, step: 0.05, def: 0.35 },
      { key: 'neighbours', label: 'Neighbours', type: 'select', def: 'overlap', options: [{ value: 'overlap', label: 'Overlap' }, { value: 'push', label: 'Push' }, { value: 'fit', label: 'Fit' }] },
      { key: 'squeeze', label: 'Squeeze', type: 'select', def: 'auto', options: [{ value: 'auto', label: 'Auto' }, { value: 'axis', label: 'Width axis' }, { value: 'scale', label: 'Scale' }], when: p => p.neighbours === 'fit' },
      { key: 'scaleAround', label: 'Scale around', type: 'select', def: 'letters', options: [{ value: 'letters', label: 'Letters' }, { value: 'unit', label: 'By unit' }, { value: 'object', label: 'Whole text' }] },
    ],
  }),
  makeAnim('scale-breathe', 'Breathe', 'scale', 'scale', {
    selector: 'pulse', split: 'whole', easing: 'linear', amount: 0.13, speed: 0.3,
    extraParams: [
      { key: 'duty', label: 'Duty', type: 'range', min: 0.05, max: 0.95, step: 0.05, def: 0.5, when: p => p.pulseShape === 'square' },
      { key: 'stepsOn', label: 'Steps', type: 'toggle', def: false },
      { key: 'levels', label: 'Levels', type: 'range', min: 2, max: 8, step: 1, def: 4, when: p => Boolean(p.stepsOn) },
      { key: 'scaleAdd', label: 'Scale +', type: 'range', min: -0.9, max: 2.5, step: 0.05, def: 0.13 },
      { key: 'neighbours', label: 'Neighbours', type: 'select', def: 'overlap', options: [{ value: 'overlap', label: 'Overlap' }, { value: 'push', label: 'Push' }, { value: 'fit', label: 'Fit' }] },
      { key: 'squeeze', label: 'Squeeze', type: 'select', def: 'auto', options: [{ value: 'auto', label: 'Auto' }, { value: 'axis', label: 'Width axis' }, { value: 'scale', label: 'Scale' }], when: p => p.neighbours === 'fit' },
      { key: 'scaleAround', label: 'Scale around', type: 'select', def: 'object', options: [{ value: 'letters', label: 'Letters' }, { value: 'unit', label: 'By unit' }, { value: 'object', label: 'Whole text' }] },
    ],
  }),
  makeAnim('scale-squeeze-wave', 'Squeeze wave', 'scale', 'proportions', {
    selector: 'wave', split: 'letters', easing: 'linear', amount: 0.6, period: 8, speed: 0.5,
    extraParams: [
      { key: 'peak', label: 'Peak', type: 'range', min: 0, max: 1, step: 0.05, def: 0.5 },
      { key: 'scaleXAdd', label: 'Scale X +', type: 'range', min: -0.9, max: 2.5, step: 0.05, def: -0.6 },
      { key: 'scaleYAdd', label: 'Scale Y +', type: 'range', min: -0.9, max: 2.5, step: 0.05, def: 0 },
      { key: 'neighbours', label: 'Neighbours', type: 'select', def: 'overlap', options: [{ value: 'overlap', label: 'Overlap' }, { value: 'push', label: 'Push' }, { value: 'fit', label: 'Fit' }] },
      { key: 'squeeze', label: 'Squeeze', type: 'select', def: 'auto', options: [{ value: 'auto', label: 'Auto' }, { value: 'axis', label: 'Width axis' }, { value: 'scale', label: 'Scale' }], when: p => p.neighbours === 'fit' },
      { key: 'scaleAround', label: 'Scale around', type: 'select', def: 'unit', options: [{ value: 'letters', label: 'Letters' }, { value: 'unit', label: 'By unit' }, { value: 'object', label: 'Whole text' }] },
    ],
  }),
  makeAnim('scale-stretch-snap', 'Stretch snap', 'scale', 'proportions', {
    selector: 'wave', split: 'letters', easing: 'back-out', amount: 0.7, period: 10, speed: 0.6, invert: true,
    extraParams: [
      { key: 'peak', label: 'Peak', type: 'range', min: 0, max: 1, step: 0.05, def: 0 },
      { key: 'scaleXAdd', label: 'Scale X +', type: 'range', min: -0.9, max: 2.5, step: 0.05, def: 0 },
      { key: 'scaleYAdd', label: 'Scale Y +', type: 'range', min: -0.9, max: 2.5, step: 0.05, def: 0.7 },
      { key: 'neighbours', label: 'Neighbours', type: 'select', def: 'overlap', options: [{ value: 'overlap', label: 'Overlap' }, { value: 'push', label: 'Push' }, { value: 'fit', label: 'Fit' }] },
      { key: 'squeeze', label: 'Squeeze', type: 'select', def: 'auto', options: [{ value: 'auto', label: 'Auto' }, { value: 'axis', label: 'Width axis' }, { value: 'scale', label: 'Scale' }], when: p => p.neighbours === 'fit' },
      { key: 'scaleAround', label: 'Scale around', type: 'select', def: 'unit', options: [{ value: 'letters', label: 'Letters' }, { value: 'unit', label: 'By unit' }, { value: 'object', label: 'Whole text' }] },
    ],
  }),
  makeAnim('scale-size-stairs', 'Size stairs', 'scale', 'scale', {
    selector: 'constant', split: 'letters', easing: 'linear', amount: 0.7,
    extraParams: [
      { key: 'scaleAdd', label: 'Scale +', type: 'range', min: -0.9, max: 2.5, step: 0.05, def: 0.7 },
      { key: 'neighbours', label: 'Neighbours', type: 'select', def: 'overlap', options: [{ value: 'overlap', label: 'Overlap' }, { value: 'push', label: 'Push' }, { value: 'fit', label: 'Fit' }] },
      { key: 'squeeze', label: 'Squeeze', type: 'select', def: 'auto', options: [{ value: 'auto', label: 'Auto' }, { value: 'axis', label: 'Width axis' }, { value: 'scale', label: 'Scale' }], when: p => p.neighbours === 'fit' },
      { key: 'scaleAround', label: 'Scale around', type: 'select', def: 'letters', options: [{ value: 'letters', label: 'Letters' }, { value: 'unit', label: 'By unit' }, { value: 'object', label: 'Whole text' }] },
    ],
  }),
  makeAnim('scale-breathe-uneven', 'Breathe uneven', 'scale', 'scale', {
    selector: 'wiggle', split: 'letters', easing: 'linear', amount: 0.25, speed: 0.8,
    extraParams: [
      { key: 'scaleAdd', label: 'Scale +', type: 'range', min: -0.9, max: 2.5, step: 0.05, def: 0.25 },
      { key: 'neighbours', label: 'Neighbours', type: 'select', def: 'overlap', options: [{ value: 'overlap', label: 'Overlap' }, { value: 'push', label: 'Push' }, { value: 'fit', label: 'Fit' }] },
      { key: 'squeeze', label: 'Squeeze', type: 'select', def: 'auto', options: [{ value: 'auto', label: 'Auto' }, { value: 'axis', label: 'Width axis' }, { value: 'scale', label: 'Scale' }], when: p => p.neighbours === 'fit' },
      { key: 'scaleAround', label: 'Scale around', type: 'select', def: 'letters', options: [{ value: 'letters', label: 'Letters' }, { value: 'unit', label: 'By unit' }, { value: 'object', label: 'Whole text' }] },
    ],
  }),
  makeAnim('scale-flex', 'Flex', 'scale', 'proportions', {
    selector: 'wave', split: 'letters', easing: 'linear', amount: 1.5, period: 5, speed: 0.3,
    extraParams: [
      { key: 'peak', label: 'Peak', type: 'range', min: 0, max: 1, step: 0.05, def: 0.5 },
      { key: 'scaleXAdd', label: 'Scale X +', type: 'range', min: -0.9, max: 2.5, step: 0.05, def: 1.5 },
      { key: 'scaleYAdd', label: 'Scale Y +', type: 'range', min: -0.9, max: 2.5, step: 0.05, def: 1.5 },
      { key: 'neighbours', label: 'Neighbours', type: 'select', def: 'fit', options: [{ value: 'overlap', label: 'Overlap' }, { value: 'push', label: 'Push' }, { value: 'fit', label: 'Fit' }] },
      { key: 'squeeze', label: 'Squeeze', type: 'select', def: 'scale', options: [{ value: 'auto', label: 'Auto' }, { value: 'axis', label: 'Width axis' }, { value: 'scale', label: 'Scale' }], when: p => p.neighbours === 'fit' },
      { key: 'scaleAround', label: 'Scale around', type: 'select', def: 'letters', options: [{ value: 'letters', label: 'Letters' }, { value: 'unit', label: 'By unit' }, { value: 'object', label: 'Whole text' }] },
    ],
  }),

  // 5. Rotate (3)
  makeAnim('rotate-wave', 'Rotate', 'rotate', 'rotate', {
    selector: 'wave', split: 'letters', easing: 'linear', amount: 0.35, period: 6, speed: 0.6,
    extraParams: [
      { key: 'peak', label: 'Peak', type: 'range', min: 0, max: 1, step: 0.05, def: 0 },
      { key: 'rotFrom', label: 'From, °', type: 'range', min: -180, max: 180, step: 1, def: -14 },
      { key: 'rotDeg', label: 'Rotate, °', type: 'range', min: -180, max: 180, step: 1, def: 14 },
      { key: 'turnAround', label: 'Turn around', type: 'select', def: 'letters', options: [{ value: 'letters', label: 'Letters' }, { value: 'unit', label: 'By unit' }, { value: 'object', label: 'Whole text' }] },
    ],
  }),
  makeAnim('rotate-flip', 'Flip', 'rotate', 'flip-x', {
    selector: 'wave', split: 'letters', easing: 'linear', amount: 1, period: 4, speed: 0.6,
    extraParams: [
      { key: 'axis', label: 'Axis', type: 'select', def: 'x', options: [{ value: 'x', label: 'X' }, { value: 'y', label: 'Y' }] },
      { key: 'peak', label: 'Peak', type: 'range', min: 0, max: 1, step: 0.05, def: 0.6 },
      { key: 'flipDeg', label: 'Flip, °', type: 'range', min: 0, max: 360, step: 5, def: 180 },
      { key: 'flip3d', label: '3D', type: 'toggle', def: true },
      { key: 'depth', label: 'Depth', type: 'range', min: 0.05, max: 1, step: 0.05, def: 0.55, when: p => Boolean(p.flip3d) },
      { key: 'fullTurn', label: 'Full turn', type: 'toggle', def: false },
    ],
  }),
  makeAnim('rotate-skew', 'Skew', 'rotate', 'skew', {
    selector: 'constant', split: 'letters', easing: 'linear', amount: 0.35,
    extraParams: [
      { key: 'skewFrom', label: 'From, °', type: 'range', min: -60, max: 60, step: 1, def: 0 },
      { key: 'skewDeg', label: 'Skew, °', type: 'range', min: -60, max: 60, step: 1, def: 10 },
    ],
  }),

  // 6. Color (7)
  makeAnim('color-wave', 'Color wave', 'color', 'color', {
    selector: 'wave', split: 'letters', easing: 'linear', amount: 1, period: 8, speed: 0.6,
    extraParams: [
      { key: 'variant', label: 'Variant', type: 'select', def: 'wave', options: [{ value: 'wave', label: 'Wave' }, { value: 'scan', label: 'Scan' }] },
      { key: 'peak', label: 'Peak', type: 'range', min: 0, max: 1, step: 0.05, def: 0 },
      { key: 'color', label: 'Color', type: 'color', def: '#ff3b3b' },
    ],
  }),
  makeAnim('color-flicker', 'Color flicker', 'color', 'color', {
    selector: 'random', split: 'letters', easing: 'linear', amount: 1, speed: 5,
    extraParams: [{ key: 'color', label: 'Color', type: 'color', def: '#ff3bd4' }],
  }),
  makeAnim('color-shift', 'Color shift', 'color', 'color', {
    selector: 'once', split: 'whole', easing: 'ease-in-out', amount: 1, speed: 0.06,
    extraParams: [
      { key: 'variant', label: 'Variant', type: 'select', def: 'all', options: [{ value: 'all', label: 'All at once' }, { value: 'letters', label: 'By letters' }] },
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 5, step: 0.1, def: 1.2 },
      { key: 'color', label: 'Color', type: 'color', def: '#3bd4ff' },
    ],
  }),
  makeAnim('color-glow-trail', 'Glow trail', 'color', 'glow', {
    selector: 'once', split: 'letters', easing: 'ease-out', amount: 0.9, speed: 0.08, invert: true,
    extraParams: [
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 5, step: 0.1, def: 1.2 },
      { key: 'radius', label: 'Radius, px', type: 'range', min: 0, max: 100, step: 1, def: 24 },
      { key: 'strength', label: 'Strength', type: 'range', min: 0, max: 4, step: 0.05, def: 0.9 },
      { key: 'glowMode', label: 'Mode', type: 'select', def: 'light', options: [{ value: 'light', label: 'Light' }, { value: 'soft', label: 'Soft' }] },
      { key: 'useTextColor', label: 'Text colour', type: 'toggle', def: true },
      { key: 'glowColor', label: 'Color', type: 'color', def: '#ffffff', when: p => !p.useTextColor },
    ],
  }),
  makeAnim('color-echo-blur', 'Echo blur', 'color', 'echo', {
    selector: 'wave', split: 'letters', easing: 'ease-in-out', amount: 0.3, period: 40, speed: 0.6,
    extraParams: [
      { key: 'length', label: 'Length', type: 'range', min: 1, max: 12, step: 1, def: 6 },
      { key: 'spacing', label: 'Spacing, s', type: 'range', min: 0.01, max: 0.5, step: 0.01, def: 0.05 },
      { key: 'fade', label: 'Fade', type: 'range', min: 0.1, max: 1, step: 0.05, def: 0.75 },
      { key: 'strength', label: 'Strength', type: 'range', min: 0, max: 1, step: 0.05, def: 1 },
      { key: 'blurPx', label: 'Blur, px', type: 'range', min: 0, max: 40, step: 0.5, def: 2 },
      { key: 'tintOn', label: 'Echo tint', type: 'toggle', def: false },
      { key: 'tint', label: 'Tint color', type: 'color', def: '#00e5ff', when: p => Boolean(p.tintOn) },
      { key: 'tintAmount', label: 'Tint amount', type: 'range', min: 0.05, max: 1, step: 0.05, def: 1, when: p => Boolean(p.tintOn) },
      { key: 'blend', label: 'Blend', type: 'select', def: 'normal', options: [{ value: 'normal', label: 'Normal' }, { value: 'add', label: 'Add' }, { value: 'screen', label: 'Screen' }, { value: 'multiply', label: 'Multiply' }] },
      { key: 'order', label: 'Order', type: 'select', def: 'under', options: [{ value: 'under', label: 'Under' }, { value: 'over', label: 'Over' }] },
    ],
  }),
  makeAnim('color-neon-echo', 'Neon echo', 'color', 'echo', {
    selector: 'wave', split: 'letters', easing: 'ease-in-out', amount: 0.3, period: 40, speed: 0.6,
    extraParams: [
      { key: 'length', label: 'Length', type: 'range', min: 1, max: 12, step: 1, def: 6 },
      { key: 'spacing', label: 'Spacing, s', type: 'range', min: 0.01, max: 0.5, step: 0.01, def: 0.05 },
      { key: 'fade', label: 'Fade', type: 'range', min: 0.1, max: 1, step: 0.05, def: 0.8 },
      { key: 'strength', label: 'Strength', type: 'range', min: 0, max: 1, step: 0.05, def: 1 },
      { key: 'blurPx', label: 'Blur, px', type: 'range', min: 0, max: 40, step: 0.5, def: 1.5 },
      { key: 'tintOn', label: 'Echo tint', type: 'toggle', def: true },
      { key: 'tint', label: 'Tint color', type: 'color', def: '#00e5ff', when: p => Boolean(p.tintOn) },
      { key: 'tintAmount', label: 'Tint amount', type: 'range', min: 0.05, max: 1, step: 0.05, def: 1, when: p => Boolean(p.tintOn) },
      { key: 'blend', label: 'Blend', type: 'select', def: 'add', options: [{ value: 'normal', label: 'Normal' }, { value: 'add', label: 'Add' }, { value: 'screen', label: 'Screen' }, { value: 'multiply', label: 'Multiply' }] },
      { key: 'order', label: 'Order', type: 'select', def: 'under', options: [{ value: 'under', label: 'Under' }, { value: 'over', label: 'Over' }] },
    ],
  }),
  makeAnim('color-shine', 'Shine', 'color', 'shine', {
    selector: 'constant', split: 'whole', easing: 'sine-in-out', amount: 1, speed: 2,
    extraParams: [
      { key: 'shineMode', label: 'Mode', type: 'select', def: 'loop', options: [{ value: 'loop', label: 'Loop' }, { value: 'once', label: 'Once' }] },
      { key: 'color', label: 'Color', type: 'color', def: '#ffffff' },
      { key: 'dim', label: 'Dim base', type: 'range', min: 0, max: 1, step: 0.05, def: 1 },
      { key: 'width', label: 'Width', type: 'range', min: 0.02, max: 2, step: 0.05, def: 0.4 },
      { key: 'softness', label: 'Softness', type: 'range', min: 0, max: 1, step: 0.05, def: 0.8 },
      { key: 'bands', label: 'Bands', type: 'select', def: '1', options: [{ value: '1', label: '1' }, { value: '2', label: '2' }, { value: '3', label: '3' }] },
      { key: 'angle', label: 'Angle', type: 'range', min: 0, max: 359, step: 1, def: 120 },
      { key: 'direction', label: 'Direction', type: 'select', def: 'forward', options: [{ value: 'forward', label: 'Forward' }, { value: 'reverse', label: 'Reverse' }] },
      { key: 'shineSpeed', label: 'Speed', type: 'range', min: 0.1, max: 10, step: 0.1, def: 2, when: p => p.shineMode === 'loop' },
      { key: 'delay', label: 'Delay', type: 'range', min: 0, max: 10, step: 0.1, def: 0.8, when: p => p.shineMode === 'loop' },
      { key: 'yoyo', label: 'Yoyo', type: 'toggle', def: false, when: p => p.shineMode === 'loop' },
      { key: 'shineGlow', label: 'Glow', type: 'range', min: 0, max: 4, step: 0.05, def: 0 },
      { key: 'glowRadius', label: 'Glow radius', type: 'range', min: 0, max: 100, step: 1, def: 24, when: p => Number(p.shineGlow ?? 0) > 0 },
    ],
  }),

  // 7. Fade (4)
  makeAnim('fade-beat-flash', 'Beat flash', 'fade', 'fade', {
    selector: 'pulse', split: 'whole', easing: 'linear', amount: 0.8, speed: 2,
    extraParams: [
      { key: 'pulseShape', label: 'Pulse shape', type: 'select', def: 'square', options: [{ value: 'sine', label: 'Sine' }, { value: 'square', label: 'Square' }] },
      { key: 'duty', label: 'Duty', type: 'range', min: 0.05, max: 0.95, step: 0.05, def: 0.15, when: p => p.pulseShape === 'square' },
      { key: 'stepsOn', label: 'Steps', type: 'toggle', def: false },
      { key: 'levels', label: 'Levels', type: 'range', min: 2, max: 8, step: 1, def: 4, when: p => Boolean(p.stepsOn) },
      { key: 'opacityFrom', label: 'Opacity from', type: 'range', min: 0, max: 1, step: 0.05, def: 0.2 },
      { key: 'opacityMode', label: 'Opacity behavior', type: 'select', def: 'follow', options: [{ value: 'follow', label: 'Follow animator' }, { value: 'in', label: 'Fade in' }, { value: 'out', label: 'Fade out' }] },
    ],
  }),
  makeAnim('fade-flicker', 'Flicker', 'fade', 'fade', {
    selector: 'random', split: 'letters', easing: 'ease-out', amount: 0.85, speed: 8,
    extraParams: [
      { key: 'opacityFrom', label: 'Opacity from', type: 'range', min: 0, max: 1, step: 0.05, def: 0.15 },
      { key: 'opacityMode', label: 'Opacity behavior', type: 'select', def: 'follow', options: [{ value: 'follow', label: 'Follow animator' }, { value: 'in', label: 'Fade in' }, { value: 'out', label: 'Fade out' }] },
    ],
  }),
  makeAnim('fade-pulse', 'Fade pulse', 'fade', 'fade', {
    selector: 'pulse', split: 'whole', easing: 'linear', amount: 0.7, speed: 0.4,
    extraParams: [
      { key: 'duty', label: 'Duty', type: 'range', min: 0.05, max: 0.95, step: 0.05, def: 0.5, when: p => p.pulseShape === 'square' },
      { key: 'stepsOn', label: 'Steps', type: 'toggle', def: false },
      { key: 'levels', label: 'Levels', type: 'range', min: 2, max: 8, step: 1, def: 4, when: p => Boolean(p.stepsOn) },
      { key: 'opacityFrom', label: 'Opacity from', type: 'range', min: 0, max: 1, step: 0.05, def: 0.3 },
      { key: 'opacityMode', label: 'Opacity behavior', type: 'select', def: 'follow', options: [{ value: 'follow', label: 'Follow animator' }, { value: 'in', label: 'Fade in' }, { value: 'out', label: 'Fade out' }] },
    ],
  }),
  makeAnim('fade-outline-sweep', 'Outline sweep', 'fade', 'fill', {
    selector: 'wave', split: 'letters', easing: 'linear', amount: 1, period: 6, speed: 0.5,
    extraParams: [
      { key: 'variant', label: 'Variant', type: 'select', def: 'sweep', options: [{ value: 'sweep', label: 'Sweep' }, { value: 'single', label: 'Single letter' }] },
      { key: 'peak', label: 'Peak', type: 'range', min: 0, max: 1, step: 0.05, def: 0.6 },
      { key: 'fillOpacity', label: 'Fill opacity', type: 'range', min: 0, max: 1, step: 0.05, def: 0 },
    ],
  }),

  // 8. Music (6)
  ...(([
    ['music-pump', 'Music pump', 'scale', 'whole', 'hits', 'together', 0.25, 0.12, [
      { key: 'scaleAdd', label: 'Scale +', type: 'range' as const, min: -0.9, max: 2, step: 0.05, def: 0.15 },
    ]],
    ['music-flash', 'Music flash', 'fade', 'whole', 'hits', 'together', 0.15, 0.12, [
      { key: 'opacityFrom', label: 'Opacity from', type: 'range' as const, min: 0, max: 1, step: 0.05, def: 0.25 },
      { key: 'opacityMode', label: 'Opacity behavior', type: 'select' as const, def: 'follow', options: [{ value: 'follow', label: 'Follow animator' }, { value: 'in', label: 'Fade in' }, { value: 'out', label: 'Fade out' }] },
    ]],
    ['music-step', 'Music step', 'move', 'letters', 'hits', 'step', 0.25, 0.12, [
      { key: 'xEm', label: 'X, em', type: 'range' as const, min: -1, max: 1, step: 0.02, def: 0 },
      { key: 'yEm', label: 'Y, em', type: 'range' as const, min: -1, max: 1, step: 0.02, def: -0.25 },
      { key: 'scaleAdd', label: 'Scale +', type: 'range' as const, min: -0.9, max: 2, step: 0.05, def: 0.1 },
    ]],
    ['music-scatter', 'Music scatter', 'move', 'letters', 'hits', 'random', 0.25, 0.12, [
      { key: 'xEm', label: 'X, em', type: 'range' as const, min: -1, max: 1, step: 0.02, def: 0 },
      { key: 'yEm', label: 'Y, em', type: 'range' as const, min: -1, max: 1, step: 0.02, def: -0.3 },
      { key: 'rotDeg', label: 'Rotate, °', type: 'range' as const, min: -90, max: 90, step: 1, def: 8 },
    ]],
    ['music-wave', 'Music wave', 'scale', 'letters', 'hits', 'wave', 0.25, 0.15, [
      { key: 'scaleAdd', label: 'Scale +', type: 'range' as const, min: -0.9, max: 2, step: 0.05, def: 0.2 },
    ]],
    ['music-breathe', 'Music breathe', 'scale', 'whole', 'level', 'together', 0.4, 0.12, [
      { key: 'scaleAdd', label: 'Scale +', type: 'range' as const, min: -0.9, max: 2, step: 0.05, def: 0.08 },
    ]],
  ] as Array<[string, string, string, AnimatorSplit, string, string, number, number, TextPresetParamDef[]]>).map(([id, name, animType, split, mode, pattern, decay, spread, propParams]) =>
    makeAnim(id, name, 'music', animType, {
      selector: 'music',
      split,
      easing: 'linear',
      amount: 0.2,
      extraParams: [
        { key: 'musicMode', label: 'Mode', type: 'select', def: mode, options: [{ value: 'hits', label: 'Hits' }, { value: 'level', label: 'Level' }] },
        { key: 'band', label: 'Band', type: 'select', def: 'bass', options: [{ value: 'bass', label: 'Bass' }, { value: 'all', label: 'All' }, { value: 'high', label: 'High' }] },
        { key: 'sensitivity', label: 'Sensitivity', type: 'range', min: 0, max: 1, step: 0.05, def: 0.5 },
        { key: 'every', label: 'Every', type: 'select', def: '1', options: [{ value: '1', label: '1' }, { value: '2', label: '2' }, { value: '4', label: '4' }], when: p => p.musicMode === 'hits' },
        { key: 'pattern', label: 'Pattern', type: 'select', def: pattern, options: [{ value: 'together', label: 'Together' }, { value: 'step', label: 'Step' }, { value: 'random', label: 'Random' }, { value: 'wave', label: 'Wave' }] },
        { key: 'spread', label: 'Spread, s', type: 'range', min: 0, max: 1, step: 0.01, def: spread, when: p => p.pattern === 'wave' },
        { key: 'attack', label: 'Attack, s', type: 'range', min: 0, max: 0.2, step: 0.01, def: 0.01 },
        { key: 'decay', label: 'Decay, s', type: 'range', min: 0.03, max: 2, step: 0.01, def: decay },
        { key: 'dynamics', label: 'Dynamics', type: 'range', min: 0, max: 1, step: 0.05, def: 0.5 },
        ...propParams,
      ],
    }),
  )),

  // 9. Enter (37 exact Swash presets)
  makeAnim('enter-slide-in', 'Slide in', 'enter', 'move', {
    selector: 'once', split: 'letters', easing: 'ease-out', amount: 0.55, speed: 0.12, invert: true,
    extraAnimators: [{ type: 'fade', selector: 'once', split: 'letters', easing: 'ease-out', amount: 1, invert: true }],
    extraParams: [
      { key: 'direction', label: 'Direction', type: 'select', def: 'up', options: [{ value: 'up', label: 'Up' }, { value: 'down', label: 'Down' }, { value: 'left', label: 'Left' }, { value: 'right', label: 'Right' }] },
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.1, def: 1.3 },
      { key: 'stagger', label: 'Stagger, s', type: 'range', min: 0, max: 0.5, step: 0.01, def: 0.12 },
    ],
  }),
  makeAnim('enter-spin-in', 'Spin in', 'enter', 'rotate', {
    selector: 'once', split: 'letters', easing: 'ease-out', amount: 0.65, speed: 0.12, invert: true,
    extraAnimators: [{ type: 'scale', selector: 'once', split: 'letters', amount: -0.65 }, { type: 'fade', selector: 'once', split: 'letters', amount: 1, invert: true }],
    extraParams: [
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.1, def: 1.6 },
      { key: 'stagger', label: 'Stagger, s', type: 'range', min: 0, max: 0.5, step: 0.01, def: 0.12 },
      { key: 'rotDeg', label: 'Rotate, °', type: 'range', min: -180, max: 180, step: 1, def: 15 },
      { key: 'scaleAdd', label: 'Scale +', type: 'range', min: -0.95, max: 2, step: 0.05, def: -0.65 },
    ],
  }),
  makeAnim('enter-wipe-in', 'Wipe in', 'enter', 'mask', {
    selector: 'once', split: 'whole', easing: 'ease-in', amount: 1,
    extraParams: [
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.1, def: 1.5 },
      { key: 'maskShape', label: 'Shape', type: 'select', def: 'rect', options: [{ value: 'rect', label: 'Rect' }, { value: 'circle', label: 'Circle' }, { value: 'blinds', label: 'Blinds' }] },
      { key: 'direction', label: 'Direction', type: 'select', def: 'left', options: [{ value: 'left', label: 'Left' }, { value: 'right', label: 'Right' }, { value: 'up', label: 'Up' }, { value: 'down', label: 'Down' }], when: p => p.maskShape !== 'circle' },
      { key: 'stripes', label: 'Stripes', type: 'range', min: 2, max: 12, step: 1, def: 5, when: p => p.maskShape === 'blinds' },
    ],
  }),
  makeAnim('enter-circle-reveal', 'Circle reveal', 'enter', 'mask', {
    selector: 'once', split: 'whole', easing: 'linear', amount: 1,
    extraParams: [
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.1, def: 1.5 },
      { key: 'maskShape', label: 'Shape', type: 'select', def: 'circle', options: [{ value: 'rect', label: 'Rect' }, { value: 'circle', label: 'Circle' }, { value: 'blinds', label: 'Blinds' }] },
    ],
  }),
  makeAnim('enter-elastic-pop', 'Elastic pop', 'enter', 'proportions', {
    selector: 'once', split: 'letters', easing: 'back-out', amount: 1, speed: 0.08, invert: true,
    extraAnimators: [{ type: 'fade', selector: 'once', split: 'letters', amount: 1, invert: true }],
    extraParams: [
      { key: 'variant', label: 'Variant', type: 'select', def: 'center', options: [{ value: 'center', label: 'Center' }, { value: 'baseline', label: 'Baseline' }] },
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.1, def: 1.5 },
      { key: 'stagger', label: 'Stagger, s', type: 'range', min: 0, max: 0.5, step: 0.01, def: 0.08 },
    ],
  }),
  makeAnim('enter-scatter-resolve', 'Scatter resolve', 'enter', 'scatter', {
    selector: 'once', split: 'letters', easing: 'ease-out', amount: 0.42, speed: 0.08, invert: true,
    extraParams: [
      { key: 'variant', label: 'Variant', type: 'select', def: 'tight', options: [{ value: 'tight', label: 'Tight' }, { value: 'wide', label: 'Wide' }] },
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.1, def: 1.7 },
      { key: 'stagger', label: 'Stagger, s', type: 'range', min: 0, max: 0.5, step: 0.01, def: 0.08 },
      { key: 'scatterEm', label: 'Scatter, em', type: 'range', min: 0, max: 4, step: 0.02, def: 0.42 },
    ],
  }),
  makeAnim('enter-masked-reveal', 'Masked reveal', 'enter', 'move', {
    selector: 'once', split: 'words', easing: 'ease-out', amount: 1.1, speed: 0.13, invert: true,
    extraParams: [
      { key: 'variant', label: 'Variant', type: 'select', def: 'words', options: [{ value: 'words', label: 'Words' }, { value: 'letters', label: 'Letters' }] },
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.1, def: 1.1 },
      { key: 'stagger', label: 'Stagger, s', type: 'range', min: 0, max: 0.5, step: 0.01, def: 0.13 },
      { key: 'maskPad', label: 'Mask padding, em', type: 'range', min: 0, max: 0.5, step: 0.01, def: 0.04 },
    ],
  }),
  makeAnim('enter-blur-in', 'Blur in', 'enter', 'blur', {
    selector: 'once', split: 'letters', easing: 'ease-out', amount: 1, speed: 0.08, invert: true,
    extraParams: [
      { key: 'variant', label: 'Variant', type: 'select', def: 'soft', options: [{ value: 'soft', label: 'Soft' }, { value: 'strong', label: 'Strong' }] },
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.1, def: 1.5 },
      { key: 'stagger', label: 'Stagger, s', type: 'range', min: 0, max: 0.5, step: 0.01, def: 0.08 },
      { key: 'blurPx', label: 'Blur, px', type: 'range', min: 0, max: 100, step: 1, def: 30 },
    ],
  }),
  makeAnim('enter-3d-flip-in', '3D flip in', 'enter', 'flip-x', {
    selector: 'once', split: 'letters', easing: 'ease-out', amount: 1, speed: 0.08, invert: true,
    extraParams: [
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.1, def: 1.6 },
      { key: 'stagger', label: 'Stagger, s', type: 'range', min: 0, max: 0.5, step: 0.01, def: 0.08 },
      { key: 'flipDeg', label: 'Flip X, °', type: 'range', min: 0, max: 180, step: 5, def: 90 },
    ],
  }),
  makeAnim('enter-typewriter', 'Typewriter', 'enter', 'typewriter', {
    selector: 'once', split: 'letters', easing: 'linear', amount: 1, speed: 0.08,
    extraParams: [
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.1, max: 4, step: 0.05, def: 0.9 },
      { key: 'stagger', label: 'Stagger, s', type: 'range', min: 0, max: 0.5, step: 0.01, def: 0.08 },
      { key: 'cursor', label: 'Cursor', type: 'select', def: 'bar', options: [{ value: 'none', label: 'None' }, { value: 'underscore', label: '_' }, { value: 'bar', label: '|' }, { value: 'block', label: '█' }] },
    ],
  }),
  makeAnim('enter-decode', 'Decode', 'enter', 'scramble', {
    selector: 'once', split: 'letters', easing: 'linear', amount: 1, speed: 0.08,
    extraParams: [
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.1, def: 1.2 },
      { key: 'stagger', label: 'Stagger, s', type: 'range', min: 0, max: 0.5, step: 0.01, def: 0.08 },
      { key: 'charsetPool', label: 'Charset', type: 'select', def: 'case', options: [{ value: 'case', label: 'Like original' }, { value: 'alnum', label: 'Letters+digits' }, { value: 'digits', label: 'Digits' }, { value: 'symbols', label: 'Symbols' }] },
      { key: 'revealMode', label: 'Reveal', type: 'select', def: 'decode', options: [{ value: 'decode', label: 'Decode' }, { value: 'appear', label: 'Appear' }] },
      { key: 'changeRate', label: 'Change rate, Hz', type: 'range', min: 1, max: 60, step: 1, def: 20 },
      { key: 'settleOrder', label: 'Settle order', type: 'select', def: 'sequential', options: [{ value: 'sequential', label: 'Sequential' }, { value: 'random', label: 'Random' }] },
    ],
  }),
  makeAnim('enter-fade-in', 'Fade in', 'enter', 'fade', {
    selector: 'once', split: 'letters', easing: 'ease-out', amount: 1, speed: 0.08, invert: true,
    extraParams: [
      { key: 'variant', label: 'Variant', type: 'select', def: 'letters', options: [{ value: 'letters', label: 'Letters' }, { value: 'words', label: 'Words' }, { value: 'lines', label: 'Lines' }, { value: 'all', label: 'All' }] },
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.1, def: 1.5 },
      { key: 'stagger', label: 'Stagger, s', type: 'range', min: 0, max: 0.5, step: 0.01, def: 0.08 },
    ],
  }),
  makeAnim('enter-tracking-spread', 'Tracking spread', 'enter', 'tracking', {
    selector: 'once', split: 'words', easing: 'ease-out', amount: 0.28, speed: 0.08, invert: true,
    extraParams: [
      { key: 'variant', label: 'Variant', type: 'select', def: 'words', options: [{ value: 'words', label: 'Words' }, { value: 'letters', label: 'Letters' }, { value: 'lines', label: 'Lines' }, { value: 'all', label: 'All' }] },
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.1, def: 1.5 },
      { key: 'trackingEm', label: 'Tracking, em', type: 'range', min: -2, max: 2, step: 0.02, def: -0.28 },
    ],
  }),
  makeAnim('enter-zoom-in', 'Zoom in', 'enter', 'proportions', {
    selector: 'once', split: 'words', easing: 'ease-in-out', amount: 3, speed: 0.08, invert: true,
    extraParams: [
      { key: 'variant', label: 'Variant', type: 'select', def: 'front', options: [{ value: 'front', label: 'Front' }, { value: 'back', label: 'Back' }] },
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.1, def: 0.9 },
    ],
  }),
  makeAnim('enter-focus-in', 'Focus in', 'enter', 'blur', {
    selector: 'once', split: 'whole', easing: 'ease-out', amount: 1, speed: 0, invert: true,
    extraParams: [
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.1, def: 1.5 },
      { key: 'blurPx', label: 'Blur, px', type: 'range', min: 0, max: 100, step: 1, def: 59 },
    ],
  }),
  makeAnim('enter-roll', 'Roll', 'enter', 'roll', {
    selector: 'once', split: 'letters', easing: 'ease-out', amount: 1, speed: 0.1,
    extraParams: [
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.1, def: 1 },
      { key: 'stagger', label: 'Stagger, s', type: 'range', min: 0, max: 0.5, step: 0.01, def: 0.1 },
      { key: 'turns', label: 'Turns', type: 'range', min: 1, max: 12, step: 1, def: 3 },
    ],
  }),
  makeAnim('enter-bar-reveal', 'Bar reveal', 'enter', 'bar', {
    selector: 'once', split: 'whole', easing: 'ease-in-out', amount: 1,
    extraParams: [
      { key: 'variant', label: 'Variant', type: 'select', def: 'block', options: [{ value: 'block', label: 'Block' }, { value: 'lines', label: 'Lines' }] },
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.1, def: 1.4 },
      { key: 'widestAt', label: 'Widest at', type: 'range', min: 0.05, max: 0.95, step: 0.01, def: 0.34 },
      { key: 'padX', label: 'Padding X, em', type: 'range', min: 0.02, max: 1, step: 0.01, def: 0.16 },
      { key: 'padY', label: 'Padding Y, em', type: 'range', min: 0.02, max: 1, step: 0.01, def: 0.16 },
    ],
  }),
  makeAnim('enter-decode-appear', 'Decode appear', 'enter', 'scramble', {
    selector: 'once', split: 'letters', easing: 'linear', amount: 1, speed: 0.08,
    extraParams: [
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.1, def: 1.2 },
      { key: 'stagger', label: 'Stagger, s', type: 'range', min: 0, max: 0.5, step: 0.01, def: 0.08 },
      { key: 'charsetPool', label: 'Charset', type: 'select', def: 'case', options: [{ value: 'case', label: 'Like original' }, { value: 'alnum', label: 'Letters+digits' }, { value: 'digits', label: 'Digits' }, { value: 'symbols', label: 'Symbols' }] },
      { key: 'revealMode', label: 'Reveal', type: 'select', def: 'appear', options: [{ value: 'decode', label: 'Decode' }, { value: 'appear', label: 'Appear' }] },
      { key: 'changeRate', label: 'Change rate, Hz', type: 'range', min: 1, max: 60, step: 1, def: 20 },
      { key: 'settleOrder', label: 'Settle order', type: 'select', def: 'sequential', options: [{ value: 'sequential', label: 'Sequential' }, { value: 'random', label: 'Random' }] },
    ],
  }),
  makeAnim('enter-symbols-decode', 'Symbols decode', 'enter', 'scramble', {
    selector: 'once', split: 'letters', easing: 'linear', amount: 1, speed: 0.08,
    extraParams: [
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.1, def: 1.2 },
      { key: 'stagger', label: 'Stagger, s', type: 'range', min: 0, max: 0.5, step: 0.01, def: 0.08 },
      { key: 'charsetPool', label: 'Charset', type: 'select', def: 'symbols', options: [{ value: 'case', label: 'Like original' }, { value: 'alnum', label: 'Letters+digits' }, { value: 'digits', label: 'Digits' }, { value: 'symbols', label: 'Symbols' }] },
      { key: 'revealMode', label: 'Reveal', type: 'select', def: 'decode', options: [{ value: 'decode', label: 'Decode' }, { value: 'appear', label: 'Appear' }] },
      { key: 'changeRate', label: 'Change rate, Hz', type: 'range', min: 1, max: 60, step: 1, def: 20 },
      { key: 'settleOrder', label: 'Settle order', type: 'select', def: 'sequential', options: [{ value: 'sequential', label: 'Sequential' }, { value: 'random', label: 'Random' }] },
    ],
  }),
  makeAnim('enter-typewriter-fill', 'Typewriter fill', 'enter', 'typewriter', {
    selector: 'once', split: 'letters', easing: 'linear', amount: 1, speed: 0.08,
    extraParams: [
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.1, max: 4, step: 0.05, def: 0.65 },
      { key: 'stagger', label: 'Stagger, s', type: 'range', min: 0, max: 0.5, step: 0.01, def: 0.08 },
      { key: 'cursor', label: 'Cursor', type: 'select', def: 'none', options: [{ value: 'none', label: 'None' }, { value: 'underscore', label: '_' }, { value: 'bar', label: '|' }, { value: 'block', label: '█' }] },
    ],
  }),
  makeAnim('enter-typewriter-glow', 'Typewriter glow', 'enter', 'glow', {
    selector: 'once', split: 'letters', easing: 'ease-in', amount: 1.5, speed: 0.38,
    extraParams: [
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.05, def: 1.15 },
      { key: 'stagger', label: 'Stagger, s', type: 'range', min: 0, max: 0.5, step: 0.01, def: 0.38 },
      { key: 'color', label: 'Color', type: 'color', def: '#6ff0a8' },
      { key: 'glowColor', label: 'Glow color', type: 'color', def: '#3dff8f' },
      { key: 'radius', label: 'Radius, px', type: 'range', min: 0, max: 100, step: 1, def: 48 },
    ],
  }),
  makeAnim('enter-slide-echo', 'Slide echo', 'enter', 'move', {
    selector: 'once', split: 'letters', easing: 'ease-out', amount: 1.2, speed: 0.06, invert: true,
    extraAnimators: [{ type: 'echo', selector: 'once', split: 'letters', amount: 0.7 }],
    extraParams: [
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.1, def: 1 },
      { key: 'stagger', label: 'Stagger, s', type: 'range', min: 0, max: 0.5, step: 0.01, def: 0.06 },
      { key: 'length', label: 'Echo length', type: 'range', min: 1, max: 12, step: 1, def: 5 },
      { key: 'fade', label: 'Echo fade', type: 'range', min: 0.1, max: 1, step: 0.05, def: 0.7 },
    ],
  }),
  makeAnim('enter-neon-slide-echo', 'Neon slide echo', 'enter', 'echo', {
    selector: 'once', split: 'letters', easing: 'ease-out', amount: 1.2, speed: 0.06, invert: true,
    extraParams: [
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.1, def: 1 },
      { key: 'stagger', label: 'Stagger, s', type: 'range', min: 0, max: 0.5, step: 0.01, def: 0.06 },
      { key: 'length', label: 'Echo length', type: 'range', min: 1, max: 12, step: 1, def: 6 },
      { key: 'tint', label: 'Tint color', type: 'color', def: '#00e5ff' },
    ],
  }),
  makeAnim('enter-draw-on', 'Draw on', 'enter', 'draw', {
    selector: 'once', split: 'letters', easing: 'ease-in-out', amount: 1, speed: 0.06,
    extraParams: [
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.1, def: 1.4 },
      { key: 'stagger', label: 'Stagger, s', type: 'range', min: 0, max: 0.5, step: 0.01, def: 0.06 },
      { key: 'cap', label: 'Cap', type: 'select', def: 'round', options: [{ value: 'round', label: 'Round' }, { value: 'flat', label: 'Flat' }] },
      { key: 'softness', label: 'Softness', type: 'range', min: 0, max: 1, step: 0.05, def: 0 },
    ],
  }),
  makeAnim('enter-draw-on-flat', 'Draw on flat', 'enter', 'draw', {
    selector: 'once', split: 'letters', easing: 'ease-in-out', amount: 1, speed: 0.06,
    extraParams: [
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.1, def: 1.4 },
      { key: 'stagger', label: 'Stagger, s', type: 'range', min: 0, max: 0.5, step: 0.01, def: 0.06 },
      { key: 'cap', label: 'Cap', type: 'select', def: 'flat', options: [{ value: 'round', label: 'Round' }, { value: 'flat', label: 'Flat' }] },
      { key: 'softness', label: 'Softness', type: 'range', min: 0, max: 1, step: 0.05, def: 0 },
    ],
  }),
  makeAnim('enter-outline-in', 'Outline in', 'enter', 'fade', {
    selector: 'once', split: 'letters', easing: 'expo-out', amount: 1, speed: 0.08,
    extraParams: [
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.1, def: 1.6 },
      { key: 'stagger', label: 'Stagger, s', type: 'range', min: 0, max: 0.5, step: 0.01, def: 0.08 },
    ],
  }),
  makeAnim('enter-tilt-blur-in', 'Tilt blur in', 'enter', 'blur', {
    selector: 'once', split: 'words', easing: 'expo-out', amount: 1, speed: 0.11, invert: true,
    extraParams: [
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 3, step: 0.05, def: 0.5 },
      { key: 'tint', label: 'Accent color', type: 'color', def: '#ff4d5e' },
      { key: 'blurPx', label: 'Blur, px', type: 'range', min: 0, max: 100, step: 1, def: 50 },
    ],
  }),
  makeAnim('enter-squash-blur-in', 'Squash blur in', 'enter', 'proportions', {
    selector: 'once', split: 'words', easing: 'expo-out', amount: 1, speed: 0.11, invert: true,
    extraParams: [
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 3, step: 0.05, def: 0.5 },
      { key: 'tint', label: 'Accent color', type: 'color', def: '#b63bff' },
      { key: 'blurPx', label: 'Blur, px', type: 'range', min: 0, max: 100, step: 1, def: 50 },
    ],
  }),
  makeAnim('enter-tumble-in', 'Tumble in', 'enter', 'rotate', {
    selector: 'once', split: 'letters', easing: 'expo-out', amount: 1, speed: 0.022, invert: true,
    extraParams: [
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 3, step: 0.05, def: 0.42 },
      { key: 'tint', label: 'Accent color', type: 'color', def: '#2fbf5a' },
      { key: 'blurPx', label: 'Blur, px', type: 'range', min: 0, max: 100, step: 1, def: 59 },
    ],
  }),
  makeAnim('enter-snap-in', 'Snap in', 'enter', 'scale', {
    selector: 'once', split: 'letters', easing: 'expo-out', amount: 0.75, speed: 0.035, invert: true,
    extraParams: [
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 3, step: 0.05, def: 0.42 },
      { key: 'tint', label: 'Accent color', type: 'color', def: '#ff3b5c' },
      { key: 'blurPx', label: 'Blur, px', type: 'range', min: 0, max: 100, step: 1, def: 40 },
    ],
  }),
  makeAnim('enter-boil-settle', 'Boil settle', 'enter', 'boil', {
    selector: 'once', split: 'letters', easing: 'ease-out', amount: 0.05, speed: 0.03, invert: true,
    extraParams: [
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.1, def: 1.2 },
      { key: 'boilAmount', label: 'Amount, em', type: 'range', min: 0, max: 0.3, step: 0.005, def: 0.05 },
      { key: 'boilSize', label: 'Size, em', type: 'range', min: 0.02, max: 1, step: 0.01, def: 0.25 },
      { key: 'boilRate', label: 'Rate, /s', type: 'range', min: 1, max: 30, step: 1, def: 12 },
    ],
  }),
  makeAnim('enter-explode-in', 'Explode in', 'enter', 'radial', {
    selector: 'once', split: 'letters', easing: 'cubic-out', amount: 2.5, speed: 0.03, invert: true,
    extraParams: [
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.1, def: 1.2 },
      { key: 'spread', label: 'Spread', type: 'select', def: 'even', options: [{ value: 'even', label: 'Even' }, { value: 'scaled', label: 'Scaled' }] },
      { key: 'distance', label: 'Distance, em', type: 'range', min: -6, max: 6, step: 0.05, def: 2.5 },
      { key: 'swirl', label: 'Swirl, °', type: 'range', min: -720, max: 720, step: 5, def: 0 },
      { key: 'twist', label: 'Twist', type: 'range', min: -1, max: 1, step: 0.05, def: 0 },
      { key: 'turnLetters', label: 'Turn letters', type: 'toggle', def: true },
    ],
  }),
  makeAnim('enter-implode-in', 'Implode in', 'enter', 'radial', {
    selector: 'once', split: 'letters', easing: 'cubic-out', amount: 1, speed: 0.03, invert: true,
    extraParams: [
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.1, def: 1.2 },
      { key: 'spread', label: 'Spread', type: 'select', def: 'scaled', options: [{ value: 'even', label: 'Even' }, { value: 'scaled', label: 'Scaled' }] },
      { key: 'distance', label: 'Scale', type: 'range', min: -1, max: 4, step: 0.05, def: -1 },
      { key: 'swirl', label: 'Swirl, °', type: 'range', min: -720, max: 720, step: 5, def: 0 },
      { key: 'twist', label: 'Twist', type: 'range', min: -1, max: 1, step: 0.05, def: 0 },
      { key: 'turnLetters', label: 'Turn letters', type: 'toggle', def: true },
    ],
  }),
  makeAnim('enter-vortex-in', 'Vortex in', 'enter', 'radial', {
    selector: 'once', split: 'letters', easing: 'quart-out', amount: 1, speed: 0.03, invert: true,
    extraParams: [
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.1, def: 1.6 },
      { key: 'spread', label: 'Spread', type: 'select', def: 'scaled', options: [{ value: 'even', label: 'Even' }, { value: 'scaled', label: 'Scaled' }] },
      { key: 'distance', label: 'Scale', type: 'range', min: -1, max: 4, step: 0.05, def: -1 },
      { key: 'swirl', label: 'Swirl, °', type: 'range', min: -720, max: 720, step: 5, def: 270 },
      { key: 'twist', label: 'Twist', type: 'range', min: -1, max: 1, step: 0.05, def: 0.5 },
      { key: 'turnLetters', label: 'Turn letters', type: 'toggle', def: true },
    ],
  }),
  makeAnim('enter-split-in', 'Split in', 'enter', 'split', {
    selector: 'once', split: 'letters', easing: 'cubic-out', amount: 1.5, speed: 0.03, invert: true,
    extraParams: [
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.1, def: 0.8 },
      { key: 'splitPattern', label: 'Pattern', type: 'select', def: 'alternate', options: [{ value: 'alternate', label: 'Alternate' }, { value: 'cascade', label: 'Cascade' }, { value: 'random', label: 'Random' }] },
      { key: 'bands', label: 'Bands', type: 'range', min: 2, max: 8, step: 1, def: 2 },
      { key: 'splitDist', label: 'Distance, em', type: 'range', min: -3, max: 3, step: 0.05, def: 1.5 },
      { key: 'angle', label: 'Angle, °', type: 'range', min: -180, max: 180, step: 5, def: 0 },
      { key: 'lag', label: 'Lag', type: 'range', min: -0.9, max: 0.9, step: 0.05, def: 0 },
    ],
  }),
  makeAnim('enter-slice-in', 'Slice in', 'enter', 'split', {
    selector: 'once', split: 'letters', easing: 'quart-out', amount: 1.2, speed: 0.03, invert: true,
    extraParams: [
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.1, def: 1 },
      { key: 'splitPattern', label: 'Pattern', type: 'select', def: 'alternate', options: [{ value: 'alternate', label: 'Alternate' }, { value: 'cascade', label: 'Cascade' }, { value: 'random', label: 'Random' }] },
      { key: 'bands', label: 'Bands', type: 'range', min: 2, max: 8, step: 1, def: 4 },
      { key: 'splitDist', label: 'Distance, em', type: 'range', min: -3, max: 3, step: 0.05, def: 1.2 },
      { key: 'angle', label: 'Angle, °', type: 'range', min: -180, max: 180, step: 5, def: 0 },
      { key: 'lag', label: 'Lag', type: 'range', min: -0.9, max: 0.9, step: 0.05, def: 0.5 },
    ],
  }),
  makeAnim('enter-drop-in', 'Drop in', 'enter', 'move', {
    selector: 'once', split: 'letters', easing: 'bounce-out', amount: 2.5, speed: 0.06, invert: true,
    extraParams: [
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.1, def: 0.9 },
      { key: 'stagger', label: 'Stagger, s', type: 'range', min: 0, max: 0.5, step: 0.01, def: 0.06 },
      { key: 'yEm', label: 'Y, em', type: 'range', min: -4, max: 4, step: 0.05, def: 2.5 },
    ],
  }),

  // 10. Exit (23 exact Swash presets)
  makeAnim('exit-spin-out', 'Spin out', 'exit', 'rotate', {
    selector: 'once', split: 'letters', easing: 'ease-in-out', amount: 0.7, speed: 0.12,
    extraParams: [
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.1, def: 0.8 },
      { key: 'stagger', label: 'Stagger, s', type: 'range', min: 0, max: 0.5, step: 0.01, def: 0.12 },
      { key: 'rotDeg', label: 'Rotate, °', type: 'range', min: -180, max: 180, step: 1, def: -20 },
      { key: 'scaleAdd', label: 'Scale +', type: 'range', min: -0.95, max: 2, step: 0.05, def: -0.7 },
    ],
  }),
  makeAnim('exit-iris-out', 'Iris out', 'exit', 'mask', {
    selector: 'once', split: 'whole', easing: 'linear', amount: 1, invert: true,
    extraParams: [
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.1, def: 1.5 },
      { key: 'maskShape', label: 'Shape', type: 'select', def: 'circle', options: [{ value: 'circle', label: 'Circle' }, { value: 'rect', label: 'Rect' }] },
    ],
  }),
  makeAnim('exit-slide-out', 'Slide out', 'exit', 'move', {
    selector: 'once', split: 'letters', easing: 'ease-in', amount: 0.45, speed: 0.12,
    extraParams: [
      { key: 'direction', label: 'Direction', type: 'select', def: 'up', options: [{ value: 'up', label: 'Up' }, { value: 'down', label: 'Down' }, { value: 'left', label: 'Left' }, { value: 'right', label: 'Right' }] },
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.1, def: 1 },
      { key: 'stagger', label: 'Stagger, s', type: 'range', min: 0, max: 0.5, step: 0.01, def: 0.12 },
    ],
  }),
  makeAnim('exit-elastic-shrink', 'Elastic shrink', 'exit', 'proportions', {
    selector: 'once', split: 'letters', easing: 'ease-in', amount: 1, speed: 0.08,
    extraParams: [
      { key: 'variant', label: 'Variant', type: 'select', def: 'center', options: [{ value: 'center', label: 'Center' }, { value: 'baseline', label: 'Baseline' }] },
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.05, def: 1.15 },
      { key: 'stagger', label: 'Stagger, s', type: 'range', min: 0, max: 0.5, step: 0.01, def: 0.08 },
    ],
  }),
  makeAnim('exit-scatter-disperse', 'Scatter disperse', 'exit', 'scatter', {
    selector: 'once', split: 'letters', easing: 'ease-in', amount: 0.5, speed: 0.08,
    extraParams: [
      { key: 'variant', label: 'Variant', type: 'select', def: 'tight', options: [{ value: 'tight', label: 'Tight' }, { value: 'wide', label: 'Wide' }] },
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.05, def: 1.25 },
      { key: 'stagger', label: 'Stagger, s', type: 'range', min: 0, max: 0.5, step: 0.01, def: 0.08 },
      { key: 'scatterEm', label: 'Scatter, em', type: 'range', min: 0, max: 4, step: 0.02, def: 0.5 },
    ],
  }),
  makeAnim('exit-masked-hide', 'Masked hide', 'exit', 'move', {
    selector: 'once', split: 'words', easing: 'ease-in', amount: 1.1, speed: 0.15,
    extraParams: [
      { key: 'variant', label: 'Variant', type: 'select', def: 'words', options: [{ value: 'words', label: 'Words' }, { value: 'letters', label: 'Letters' }] },
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.1, def: 0.8 },
      { key: 'stagger', label: 'Stagger, s', type: 'range', min: 0, max: 0.5, step: 0.01, def: 0.15 },
      { key: 'maskPad', label: 'Mask padding, em', type: 'range', min: 0, max: 0.5, step: 0.01, def: 0.04 },
    ],
  }),
  makeAnim('exit-blur-out', 'Blur out', 'exit', 'blur', {
    selector: 'once', split: 'letters', easing: 'ease-in', amount: 1, speed: 0.15,
    extraParams: [
      { key: 'variant', label: 'Variant', type: 'select', def: 'soft', options: [{ value: 'soft', label: 'Soft' }, { value: 'strong', label: 'Strong' }] },
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.05, def: 1.15 },
      { key: 'stagger', label: 'Stagger, s', type: 'range', min: 0, max: 0.5, step: 0.01, def: 0.15 },
      { key: 'blurPx', label: 'Blur, px', type: 'range', min: 0, max: 100, step: 1, def: 30 },
    ],
  }),
  makeAnim('exit-typewriter-delete', 'Typewriter delete', 'exit', 'typewriter', {
    selector: 'once', split: 'letters', easing: 'linear', amount: 1, speed: 0.08,
    extraParams: [
      { key: 'unitOrder', label: 'Unit order', type: 'select', def: 'reverse', options: [{ value: 'forward', label: 'Forward' }, { value: 'reverse', label: 'Reverse' }, { value: 'centered', label: 'From center' }, { value: 'random', label: 'Random' }] },
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.1, def: 1.6 },
      { key: 'stagger', label: 'Stagger, s', type: 'range', min: 0, max: 0.5, step: 0.01, def: 0.08 },
      { key: 'cursor', label: 'Cursor', type: 'select', def: 'bar', options: [{ value: 'none', label: 'None' }, { value: 'underscore', label: '_' }, { value: 'bar', label: '|' }, { value: 'block', label: '█' }] },
    ],
  }),
  makeAnim('exit-fade-out', 'Fade out', 'exit', 'fade', {
    selector: 'once', split: 'letters', easing: 'ease-in', amount: 1, speed: 0.12,
    extraParams: [
      { key: 'variant', label: 'Variant', type: 'select', def: 'letters', options: [{ value: 'letters', label: 'Letters' }, { value: 'words', label: 'Words' }, { value: 'lines', label: 'Lines' }, { value: 'all', label: 'All' }] },
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.1, def: 0.9 },
      { key: 'stagger', label: 'Stagger, s', type: 'range', min: 0, max: 0.5, step: 0.01, def: 0.12 },
    ],
  }),
  makeAnim('exit-tracking-collapse', 'Tracking collapse', 'exit', 'tracking', {
    selector: 'once', split: 'words', easing: 'ease-in', amount: 0.28, speed: 0.08,
    extraParams: [
      { key: 'variant', label: 'Variant', type: 'select', def: 'words', options: [{ value: 'words', label: 'Words' }, { value: 'letters', label: 'Letters' }, { value: 'lines', label: 'Lines' }, { value: 'all', label: 'All' }] },
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.05, def: 1.15 },
      { key: 'trackingEm', label: 'Tracking, em', type: 'range', min: -2, max: 2, step: 0.02, def: -0.28 },
    ],
  }),
  makeAnim('exit-zoom-out', 'Zoom out', 'exit', 'proportions', {
    selector: 'once', split: 'words', easing: 'ease-in', amount: 0.7, speed: 0.08,
    extraParams: [
      { key: 'variant', label: 'Variant', type: 'select', def: 'back', options: [{ value: 'back', label: 'Back' }, { value: 'front', label: 'Front' }] },
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.05, def: 1.15 },
    ],
  }),
  makeAnim('exit-focus-out', 'Focus out', 'exit', 'blur', {
    selector: 'once', split: 'whole', easing: 'ease-out', amount: 1, speed: 0,
    extraParams: [
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.05, def: 1.15 },
      { key: 'blurPx', label: 'Blur, px', type: 'range', min: 0, max: 100, step: 1, def: 60 },
    ],
  }),
  makeAnim('exit-roll-out', 'Roll out', 'exit', 'roll', {
    selector: 'once', split: 'letters', easing: 'back-out', amount: 1, speed: 0.12,
    extraParams: [
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.1, def: 0.9 },
      { key: 'stagger', label: 'Stagger, s', type: 'range', min: 0, max: 0.5, step: 0.01, def: 0.12 },
      { key: 'turns', label: 'Turns', type: 'range', min: 1, max: 12, step: 1, def: 4 },
    ],
  }),
  makeAnim('exit-bar-hide', 'Bar hide', 'exit', 'bar', {
    selector: 'once', split: 'whole', easing: 'ease-in-out', amount: 1,
    extraParams: [
      { key: 'variant', label: 'Variant', type: 'select', def: 'block', options: [{ value: 'block', label: 'Block' }, { value: 'lines', label: 'Lines' }] },
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.1, def: 1.4 },
      { key: 'widestAt', label: 'Widest at', type: 'range', min: 0.05, max: 0.95, step: 0.01, def: 0.34 },
      { key: 'padX', label: 'Padding X, em', type: 'range', min: 0.02, max: 1, step: 0.01, def: 0.16 },
      { key: 'padY', label: 'Padding Y, em', type: 'range', min: 0.02, max: 1, step: 0.01, def: 0.16 },
    ],
  }),
  makeAnim('exit-draw-off', 'Draw off', 'exit', 'draw', {
    selector: 'once', split: 'letters', easing: 'ease-in-out', amount: 1, speed: 0.05,
    extraParams: [
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.1, def: 1.2 },
      { key: 'stagger', label: 'Stagger, s', type: 'range', min: 0, max: 0.5, step: 0.01, def: 0.05 },
      { key: 'cap', label: 'Cap', type: 'select', def: 'round', options: [{ value: 'round', label: 'Round' }, { value: 'flat', label: 'Flat' }] },
    ],
  }),
  makeAnim('exit-outline-out', 'Outline out', 'exit', 'fade', {
    selector: 'once', split: 'letters', easing: 'expo-out', amount: 1, speed: 0.08,
    extraParams: [
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.1, def: 1.6 },
      { key: 'stagger', label: 'Stagger, s', type: 'range', min: 0, max: 0.5, step: 0.01, def: 0.08 },
    ],
  }),
  makeAnim('exit-vortex-out', 'Vortex out', 'exit', 'radial', {
    selector: 'once', split: 'letters', easing: 'ease-in', amount: 1.5, speed: 0.03,
    extraParams: [
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.1, def: 1.4 },
      { key: 'spread', label: 'Spread', type: 'select', def: 'scaled', options: [{ value: 'even', label: 'Even' }, { value: 'scaled', label: 'Scaled' }] },
      { key: 'distance', label: 'Scale', type: 'range', min: -1, max: 4, step: 0.05, def: 1.5 },
      { key: 'swirl', label: 'Swirl, °', type: 'range', min: -720, max: 720, step: 5, def: -270 },
      { key: 'twist', label: 'Twist', type: 'range', min: -1, max: 1, step: 0.05, def: 0.5 },
      { key: 'turnLetters', label: 'Turn letters', type: 'toggle', def: true },
    ],
  }),
  makeAnim('exit-split-out', 'Split out', 'exit', 'split', {
    selector: 'once', split: 'letters', easing: 'ease-in', amount: 1.5, speed: 0.03,
    extraParams: [
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.1, def: 0.8 },
      { key: 'splitPattern', label: 'Pattern', type: 'select', def: 'alternate', options: [{ value: 'alternate', label: 'Alternate' }, { value: 'cascade', label: 'Cascade' }, { value: 'random', label: 'Random' }] },
      { key: 'bands', label: 'Bands', type: 'range', min: 2, max: 8, step: 1, def: 2 },
      { key: 'splitDist', label: 'Distance, em', type: 'range', min: -3, max: 3, step: 0.05, def: 1.5 },
      { key: 'angle', label: 'Angle, °', type: 'range', min: -180, max: 180, step: 5, def: 0 },
      { key: 'lag', label: 'Lag', type: 'range', min: -0.9, max: 0.9, step: 0.05, def: 0 },
    ],
  }),
  makeAnim('exit-split-open', 'Split open', 'exit', 'split', {
    selector: 'once', split: 'letters', easing: 'ease-in', amount: 0.6, speed: 0.03,
    extraParams: [
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 4, step: 0.1, def: 0.7 },
      { key: 'splitPattern', label: 'Pattern', type: 'select', def: 'alternate', options: [{ value: 'alternate', label: 'Alternate' }, { value: 'cascade', label: 'Cascade' }, { value: 'random', label: 'Random' }] },
      { key: 'bands', label: 'Bands', type: 'range', min: 2, max: 8, step: 1, def: 2 },
      { key: 'splitDist', label: 'Distance, em', type: 'range', min: -3, max: 3, step: 0.05, def: 0.6 },
      { key: 'angle', label: 'Angle, °', type: 'range', min: -180, max: 180, step: 5, def: 90 },
      { key: 'lag', label: 'Lag', type: 'range', min: -0.9, max: 0.9, step: 0.05, def: 0 },
    ],
  }),
  makeAnim('exit-tilt-blur-out', 'Tilt blur out', 'exit', 'blur', {
    selector: 'once', split: 'words', easing: 'ease-in', amount: 1, speed: 0.11,
    extraParams: [
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 3, step: 0.05, def: 0.5 },
      { key: 'tint', label: 'Accent color', type: 'color', def: '#ff4d5e' },
      { key: 'blurPx', label: 'Blur, px', type: 'range', min: 0, max: 100, step: 1, def: 50 },
    ],
  }),
  makeAnim('exit-squash-blur-out', 'Squash blur out', 'exit', 'proportions', {
    selector: 'once', split: 'words', easing: 'ease-in', amount: 1, speed: 0.11,
    extraParams: [
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 3, step: 0.05, def: 0.5 },
      { key: 'tint', label: 'Accent color', type: 'color', def: '#b63bff' },
      { key: 'blurPx', label: 'Blur, px', type: 'range', min: 0, max: 100, step: 1, def: 50 },
    ],
  }),
  makeAnim('exit-tumble-out', 'Tumble out', 'exit', 'rotate', {
    selector: 'once', split: 'letters', easing: 'ease-in', amount: 1, speed: 0.022,
    extraParams: [
      { key: 'unitOrder', label: 'Unit order', type: 'select', def: 'reverse', options: [{ value: 'forward', label: 'Forward' }, { value: 'reverse', label: 'Reverse' }, { value: 'centered', label: 'From center' }, { value: 'random', label: 'Random' }] },
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 3, step: 0.05, def: 0.42 },
      { key: 'tint', label: 'Accent color', type: 'color', def: '#2fbf5a' },
      { key: 'blurPx', label: 'Blur, px', type: 'range', min: 0, max: 100, step: 1, def: 59 },
    ],
  }),
  makeAnim('exit-snap-out', 'Snap out', 'exit', 'scale', {
    selector: 'once', split: 'letters', easing: 'ease-in', amount: 0.75, speed: 0.035,
    extraParams: [
      { key: 'unitOrder', label: 'Unit order', type: 'select', def: 'reverse', options: [{ value: 'forward', label: 'Forward' }, { value: 'reverse', label: 'Reverse' }, { value: 'centered', label: 'From center' }, { value: 'random', label: 'Random' }] },
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 3, step: 0.05, def: 0.42 },
      { key: 'tint', label: 'Accent color', type: 'color', def: '#ff3b5c' },
      { key: 'blurPx', label: 'Blur, px', type: 'range', min: 0, max: 100, step: 1, def: 40 },
    ],
  }),

  // 11. Selection (15 exact Swash presets)
  ...([
    ['sel-frame-select', 'Frame select', 'frame-select', '#0d73ff', 'words', 0, 0.044, 0.21, 0.14, 0.1, false],
    ['sel-phone-select', 'Phone select', 'phone-select', '#0a84ff', 'words', 0.3, 0.034, 0.155, 0.1, 0, false],
    ['sel-marker', 'Marker', 'marker', '#ffe14d', 'words', 0.85, 0, 0, 0.05, 0.04, false],
    ['sel-corners-select', 'Corners select', 'corners-select', '#ff7400', 'words', 0, 0.048, 0.15, 0.19, 0.06, false],
    ['sel-marching-ants', 'Marching ants', 'marching-ants', '#ffffff', 'words', 0, 0.054, 0, 0.15, 0.1, false],
    ['sel-invert-select', 'Invert select', 'invert-select', '#ffffff', 'words', 1, 0, 0, 0.02, 0, false],
    ['sel-transform-select', 'Transform select', 'transform-select', '#690dff', 'words', 0.1, 0.024, 0.12, 0.09, 0.12, false],
    ['sel-caret-select', 'Caret select', 'caret-select', '#0a84ff', 'whole', 0.3, 0.04, 0, 0.02, 0, false],
    ['sel-circle-it', 'Circle it', 'circle-it', '#ff4b3e', 'words', 0, 0.05, 0, 0.12, 0.12, false],
    ['sel-hand-underline', 'Hand underline', 'hand-underline', '#ff4b3e', 'words', 0, 0.06, 0, 0.04, 0.1, false],
    ['sel-scribble-out', 'Scribble out', 'scribble-out', '#ff4b3e', 'words', 0, 0.05, 0, 0.04, 0, false],
    ['sel-hand-box', 'Hand box', 'hand-box', '#ff4b3e', 'words', 0, 0.04, 0, 0.08, 0.08, false],
    ['sel-brackets', 'Brackets', 'brackets', '#ffffff', 'whole', 0, 0.045, 0.14, 0.28, 0.06, false],
    ['sel-spotlight', 'Spotlight', 'spotlight', '#000000', 'words', 0.65, 0, 0, 0.15, 0.12, true],
    ['sel-vector-scan', 'Vector scan', 'vector-scan', '#ffffff', 'letters', 0, 0.006, 0.035, 0.03, 0.03, true],
  ] as const).map(([id, name, selType, col, defBy, defTint, defStroke, defHandle, defPadX, defPadY, defFollow]) => {
    const isHand = selType === 'circle-it' || selType === 'hand-underline' || selType === 'scribble-out' || selType === 'hand-box';
    const isFrame = selType === 'frame-select' || selType === 'vector-scan';
    const hasTint = selType === 'frame-select' || selType === 'phone-select' || selType === 'marker' || selType === 'invert-select' || selType === 'transform-select' || selType === 'caret-select' || selType === 'spotlight';
    const hasStroke = selType !== 'marker' && selType !== 'invert-select' && selType !== 'spotlight';
    const handleLabel = selType === 'phone-select' ? 'Knobs' : selType === 'corners-select' ? 'Corner length' : selType === 'brackets' ? 'Arm' : 'Handles';
    const extra: TextPresetParamDef[] = [
      { ...BY_PARAM, def: defBy },
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 6, step: 0.1, def: selType === 'vector-scan' ? 4.2 : 1.2 },
      { key: 'direction', label: 'Direction', type: 'select', def: 'in', options: [{ value: 'in', label: 'Appears' }, { value: 'out', label: 'Disappears' }, { value: 'in-out', label: 'In & out' }] },
      { key: 'follow', label: 'One moving selection', type: 'toggle', def: defFollow },
      { key: 'color', label: 'Color', type: 'color', def: col },
    ];
    if (hasTint) {
      extra.push({ key: 'tint', label: selType === 'spotlight' ? 'Dim' : 'Fill opacity', type: 'range', min: 0, max: 1, step: 0.05, def: defTint });
    }
    if (hasStroke) {
      extra.push({ key: 'thickness', label: 'Line', type: 'range', min: 0.004, max: 0.1, step: 0.002, def: defStroke });
    }
    if (defHandle > 0) {
      extra.push({ key: 'handle', label: handleLabel, type: 'range', min: 0, max: 0.5, step: 0.005, def: defHandle });
    }
    extra.push(
      { key: 'padX', label: 'Pad X', type: 'range', min: -0.2, max: 1, step: 0.01, def: defPadX },
      { key: 'padY', label: 'Pad Y', type: 'range', min: -0.2, max: 1, step: 0.01, def: defPadY },
    );
    if (isFrame) {
      extra.push(
        { key: 'label', label: 'Label', type: 'toggle', def: true },
        { key: 'labelSize', label: 'Label size', type: 'range', min: 0.04, max: 0.4, step: 0.005, def: selType === 'vector-scan' ? 0.075 : 0.22, when: p => Boolean(p.label) },
        { key: 'labelText', label: 'Label text', type: 'text', def: '', placeholder: 'Size (auto)', when: p => Boolean(p.label) },
        { key: 'specks', label: 'Specks', type: 'range', min: 0, max: 40, step: 1, def: selType === 'vector-scan' ? 12 : 33 },
      );
    }
    if (isHand) {
      extra.push({ key: 'rough', label: 'Roughness', type: 'range', min: 0, max: 1, step: 0.05, def: 0.5 });
    }
    if (selType === 'brackets') {
      extra.push({
        key: 'bracketKind',
        label: 'Bracket kind',
        type: 'select',
        def: 'square',
        options: [
          { value: 'square', label: '[ ] Square' },
          { value: 'curly', label: '{ } Curly' },
          { value: 'angle', label: '< > Angle' },
          { value: 'round', label: '( ) Round' },
        ],
      });
    }
    if (selType === 'spotlight') {
      extra.push({ key: 'soft', label: 'Softness', type: 'range', min: 0, max: 1, step: 0.01, def: 0.18 });
    }
    if (selType === 'invert-select') {
      extra.push({ key: 'textColor', label: 'Text color', type: 'color', def: '#111111' });
    }
    return {
      id,
      name,
      category: 'selection' as const,
      textPatch: { selection: { type: selType, color: col, thickness: Math.max(1.5, defStroke * 45), progress: 1 } },
      params: extra,
    };
  }),

  // 12. 3D (22 exact Swash presets — full 12-mode schema from Swash layout3d)
  ...(() => {
    const tiltPersp = (tx: number, ty: number, tz: number, persp: number): TextPresetParamDef[] => [
      { key: 'tiltX', label: 'Tilt X', type: 'range', min: -180, max: 180, step: 1, def: tx },
      { key: 'tiltY', label: 'Tilt Y', type: 'range', min: -180, max: 180, step: 1, def: ty },
      { key: 'tiltZ', label: 'Tilt Z', type: 'range', min: -180, max: 180, step: 1, def: tz },
      { key: 'perspective', label: 'Perspective', type: 'range', min: 0, max: 1, step: 0.05, def: persp },
    ];
    const depthBack = (dTint: number, defBack: 'show' | 'dim' | 'hide' = 'show'): TextPresetParamDef[] => [
      { key: 'depthTint', label: 'Depth tint', type: 'range', min: 0, max: 1, step: 0.05, def: dTint },
      { key: 'depthTintColor', label: 'Depth tint color', type: 'color', def: '#000000' },
      {
        key: 'backside',
        label: 'Back side',
        type: 'select',
        def: defBack,
        options: [
          { value: 'show', label: 'Show' },
          { value: 'dim', label: 'Dim' },
          { value: 'hide', label: 'Hide' },
        ],
      },
    ];
    const speedPhase = (spd: number, speedLabel = 'Speed'): TextPresetParamDef[] => [
      { key: 'speed', label: speedLabel, type: 'range', min: -2, max: 2, step: 0.05, def: spd },
      { key: 'phase', label: 'Phase', type: 'range', min: 0, max: 1, step: 0.01, def: 0 },
    ];

    const makeSheetParams = (cfg: {
      form: string;
      rows: number;
      repeat: number;
      flow: number;
      alternate: boolean;
      rowGap: number;
      turns: number;
      depth: number;
      bend: number;
      twist: number;
      curl: number;
      slope: number;
      noise: number;
      wriggle: number;
      amp: number;
      waveShape: string;
      freqX: number;
      freqY: number;
      rowOffset: number;
      pattern: string;
      speed: number;
      body: string;
      gradient: boolean;
      grid: boolean;
      shade: number;
      tx: number;
      ty: number;
      tz: number;
      persp: number;
    }): TextPresetParamDef[] => [
      {
        key: 'sheetForm',
        label: 'Base form',
        type: 'select',
        def: cfg.form,
        options: [
          { value: 'sheet', label: 'Sheet' },
          { value: 'ribbon', label: 'Ribbon' },
          { value: 'arch', label: 'Arch' },
          { value: 'halfpipe', label: 'Half-pipe' },
          { value: 'column', label: 'Column' },
          { value: 'helix', label: 'Helix' },
          { value: 'floorwall', label: 'Floor to wall' },
        ],
      },
      { key: 'sheetRows', label: 'Rows', type: 'range', min: 1, max: 24, step: 1, def: cfg.rows },
      { key: 'repeats', label: 'Repeat across', type: 'range', min: 1, max: 8, step: 1, def: cfg.repeat },
      { key: 'sheetFlow', label: 'Text flow', type: 'range', min: -1, max: 1, step: 0.01, def: cfg.flow },
      { key: 'sheetAlternate', label: 'Alternate rows', type: 'toggle', def: cfg.alternate, when: (p) => Number(p.sheetFlow ?? cfg.flow) !== 0 },
      { key: 'sheetRowGap', label: 'Row gap', type: 'range', min: 0, max: 0.8, step: 0.01, def: cfg.rowGap, when: (p) => Number(p.sheetRows ?? cfg.rows) > 1 },
      { key: 'sheetTurns', label: 'Turns', type: 'range', min: 0.5, max: 4, step: 0.05, def: cfg.turns, when: (p) => (p.sheetForm ?? cfg.form) === 'ribbon' },
      { key: 'sheetDepth', label: 'Ribbon depth', type: 'range', min: 0.2, max: 2.4, step: 0.01, def: cfg.depth, when: (p) => (p.sheetForm ?? cfg.form) === 'ribbon' },
      { key: 'sheetBend', label: 'Arch / Bend', type: 'range', min: -1, max: 1, step: 0.01, def: cfg.bend },
      { key: 'sheetTwist', label: 'Twist', type: 'range', min: -2, max: 2, step: 0.01, def: cfg.twist },
      { key: 'sheetCurl', label: 'Spiral curl', type: 'range', min: -1.5, max: 1.5, step: 0.01, def: cfg.curl },
      { key: 'sheetSlope', label: 'Slope', type: 'range', min: -1, max: 1, step: 0.01, def: cfg.slope },
      { key: 'sheetNoise', label: 'Noise', type: 'range', min: 0, max: 0.6, step: 0.01, def: cfg.noise },
      { key: 'sheetWriggle', label: 'Wriggle', type: 'range', min: -2, max: 2, step: 0.01, def: cfg.wriggle, when: (p) => (p.sheetForm ?? cfg.form) === 'ribbon' },
      { key: 'sheetAmp', label: 'Amplitude', type: 'range', min: 0, max: 0.8, step: 0.01, def: cfg.amp },
      {
        key: 'sheetWaveShape',
        label: 'Wave shape',
        type: 'select',
        def: cfg.waveShape,
        options: [
          { value: 'sine', label: 'Sine' },
          { value: 'zigzag', label: 'Zigzag' },
          { value: 'steps', label: 'Steps' },
        ],
        when: (p) => Number(p.sheetAmp ?? cfg.amp) > 0,
      },
      { key: 'sheetFreqX', label: 'Frequency X', type: 'range', min: 0, max: 6, step: 0.05, def: cfg.freqX, when: (p) => Number(p.sheetAmp ?? cfg.amp) > 0 },
      { key: 'sheetFreqY', label: 'Frequency Y', type: 'range', min: 0, max: 6, step: 0.05, def: cfg.freqY, when: (p) => Number(p.sheetAmp ?? cfg.amp) > 0 },
      { key: 'sheetRowOffset', label: 'Row offset', type: 'range', min: 0, max: 1, step: 0.01, def: cfg.rowOffset, when: (p) => Number(p.sheetAmp ?? cfg.amp) > 0 },
      {
        key: 'sheetPattern',
        label: 'Wave pattern',
        type: 'select',
        def: cfg.pattern,
        options: [
          { value: 'travel', label: 'Travel' },
          { value: 'cross', label: 'Cross' },
          { value: 'corkscrew', label: 'Corkscrew' },
          { value: 'breathe', label: 'Breathe' },
          { value: 'static', label: 'Static' },
        ],
      },
      { key: 'speed', label: 'Speed', type: 'range', min: -2, max: 2, step: 0.05, def: cfg.speed },
      {
        key: 'sheetBody',
        label: 'Body',
        type: 'select',
        def: cfg.body,
        options: [
          { value: 'stripes', label: 'Stripes' },
          { value: 'solid', label: 'Solid' },
          { value: 'none', label: 'None' },
        ],
      },
      { key: 'sheetGradient', label: 'Gradient', type: 'toggle', def: cfg.gradient, when: (p) => (p.sheetBody ?? cfg.body) === 'stripes' },
      { key: 'sheetGrid', label: 'Grid lines', type: 'toggle', def: cfg.grid },
      { key: 'sheetShade', label: 'Facet shading', type: 'range', min: 0, max: 1, step: 0.05, def: cfg.shade },
      { key: 'depthTintColor', label: 'Shade colour', type: 'color', def: '#000000', when: (p) => Number(p.sheetShade ?? cfg.shade) > 0 },
      ...tiltPersp(cfg.tx, cfg.ty, cfg.tz, cfg.persp),
    ];

    const makeCubeParams = (cfg: {
      content: string;
      repeat: number;
      rows: number;
      flow: number;
      alternate: boolean;
      body: string;
      frame: number;
      shade: number;
      sides: number;
      height: number;
      depth: number;
      skew: number;
      insideView: boolean;
      motion: string;
      speed: number;
      period: number;
      hold: number;
      tx: number;
      ty: number;
      tz: number;
      persp: number;
    }): TextPresetParamDef[] => [
      {
        key: 'cubeContent',
        label: 'On each face',
        type: 'select',
        def: cfg.content,
        options: [
          { value: 'line', label: 'Line per face' },
          { value: 'word', label: 'Word per face' },
          { value: 'whole', label: 'Whole text' },
          { value: 'belt', label: 'Belt' },
          { value: 'tiles', label: 'Tile rows' },
        ],
      },
      { key: 'repeats', label: 'Repeat', type: 'range', min: 1, max: 6, step: 1, def: cfg.repeat, when: (p) => ['belt', 'tiles'].includes(String(p.cubeContent ?? cfg.content)) },
      { key: 'cubeRows', label: 'Rows', type: 'range', min: 1, max: 8, step: 1, def: cfg.rows, when: (p) => (p.cubeContent ?? cfg.content) === 'tiles' },
      { key: 'cubeFlow', label: 'Text flow', type: 'range', min: -1, max: 1, step: 0.01, def: cfg.flow, when: (p) => ['belt', 'tiles'].includes(String(p.cubeContent ?? cfg.content)) },
      { key: 'cubeAlternate', label: 'Alternate rows', type: 'toggle', def: cfg.alternate, when: (p) => (p.cubeContent ?? cfg.content) === 'tiles' && Number(p.cubeFlow ?? cfg.flow) !== 0 },
      {
        key: 'cubeBody',
        label: 'Body',
        type: 'select',
        def: cfg.body,
        options: [
          { value: 'checker', label: 'Checker' },
          { value: 'solid', label: 'Solid' },
          { value: 'faces', label: 'Per face' },
          { value: 'none', label: 'None' },
        ],
      },
      { key: 'cubeFrame', label: 'Face frame', type: 'range', min: 0, max: 0.12, step: 0.005, def: cfg.frame },
      { key: 'cubeShade', label: 'Face shading', type: 'range', min: 0, max: 1, step: 0.01, def: cfg.shade },
      { key: 'depthTintColor', label: 'Shade colour', type: 'color', def: '#000000', when: (p) => Number(p.cubeShade ?? cfg.shade) > 0 },
      { key: 'cubeSides', label: 'Side faces', type: 'range', min: 3, max: 8, step: 1, def: cfg.sides },
      { key: 'cubeHeight', label: 'Height', type: 'range', min: 0.25, max: 4, step: 0.05, def: cfg.height },
      { key: 'cubeDepth', label: 'Depth', type: 'range', min: 0.1, max: 4, step: 0.05, def: cfg.depth, when: (p) => Number(p.cubeSides ?? cfg.sides) === 4 },
      { key: 'cubeSkew', label: 'Skew', type: 'range', min: -0.6, max: 0.6, step: 0.01, def: cfg.skew },
      { key: 'cubeInsideView', label: 'Inside view', type: 'toggle', def: cfg.insideView },
      {
        key: 'cubeMotion',
        label: 'Motion',
        type: 'select',
        def: cfg.motion,
        options: [
          { value: 'none', label: 'None' },
          { value: 'spin', label: 'Spin' },
          { value: 'step', label: 'Step' },
          { value: 'tumble', label: 'Tumble' },
        ],
      },
      { key: 'speed', label: 'Speed', type: 'range', min: -2, max: 2, step: 0.05, def: cfg.speed, when: (p) => (p.cubeMotion ?? cfg.motion) === 'spin' },
      { key: 'cubePeriod', label: 'Step period', type: 'range', min: 0.4, max: 8, step: 0.05, def: cfg.period, when: (p) => ['step', 'tumble'].includes(String(p.cubeMotion ?? cfg.motion)) },
      { key: 'cubeHold', label: 'Hold', type: 'range', min: 0, max: 0.9, step: 0.01, def: cfg.hold, when: (p) => ['step', 'tumble'].includes(String(p.cubeMotion ?? cfg.motion)) },
      ...tiltPersp(cfg.tx, cfg.ty, cfg.tz, cfg.persp),
    ];

    const list: TextPresetDef[] = [
      {
        id: '3d-ring-tilt',
        name: 'Ring tilt',
        category: '3d',
        textPatch: { shape3d: { type: 'ring', tiltX: 22, tiltY: 0, speed: 0.25, depthTint: 0.4 } },
        params: [
          { key: 'repeats', label: 'Repeats (0=auto)', type: 'range', min: 0, max: 24, step: 1, def: 2 },
          ...speedPhase(0.25),
          ...tiltPersp(22, 0, -12, 0.55),
          { key: 'barEnabled', label: 'Bar', type: 'toggle', def: false },
          { key: 'barFace', label: 'Face', type: 'color', def: '#111111', when: (p) => !!p.barEnabled },
          { key: 'barInner', label: 'Inner', type: 'color', def: '#f2f0ea', when: (p) => !!p.barEnabled },
          { key: 'barTwist', label: 'Twist (½ turns / loop)', type: 'range', min: 0, max: 12, step: 1, def: 0, when: (p) => !!p.barEnabled },
          { key: 'barRoll', label: 'Roll speed', type: 'range', min: -2, max: 2, step: 0.05, def: 0, when: (p) => !!p.barEnabled },
          ...depthBack(0.4, 'show'),
        ],
      },
      {
        id: '3d-sphere-axis',
        name: 'Sphere axis',
        category: '3d',
        textPatch: { shape3d: { type: 'sphere', tiltX: 18, tiltY: 0, speed: 0.22, depthTint: 0.5 } },
        params: [
          {
            key: 'sphereLayout',
            label: 'Sphere layout',
            type: 'select',
            def: 'spiral',
            options: [
              { value: 'spiral', label: 'Spiral' },
              { value: 'rings', label: 'Rings' },
              { value: 'meridians', label: 'Meridians' },
            ],
          },
          { key: 'sphereLatMaxDeg', label: 'Pole reach', type: 'range', min: 20, max: 85, step: 1, def: 70 },
          { key: 'sphereDrift', label: 'Drift', type: 'range', min: -2, max: 2, step: 0.05, def: 0, when: (p) => p.sphereLayout === 'meridians' },
          { key: 'sphereBands', label: 'Bands (0=auto)', type: 'range', min: 0, max: 64, step: 1, def: 0, when: (p) => p.sphereLayout === 'rings' || p.sphereLayout === 'meridians' },
          { key: 'repeats', label: 'Repeats (0=auto)', type: 'range', min: 0, max: 24, step: 1, def: 4, when: (p) => (p.sphereLayout ?? 'spiral') === 'spiral' },
          ...speedPhase(0.22),
          ...tiltPersp(18, 0, -15, 0.55),
          ...depthBack(0.5, 'show'),
        ],
      },
      {
        id: '3d-cylinder',
        name: 'Cylinder',
        category: '3d',
        textPatch: { shape3d: { type: 'ring', tiltX: 12, tiltY: 0, speed: 0.22, depthTint: 0.5 } },
        params: [
          { key: 'repeats', label: 'Repeats (0=auto)', type: 'range', min: 0, max: 24, step: 1, def: 6 },
          ...speedPhase(0.22),
          ...tiltPersp(12, 0, 0, 0.55),
          { key: 'barEnabled', label: 'Bar', type: 'toggle', def: false },
          { key: 'barFace', label: 'Face', type: 'color', def: '#111111', when: (p) => !!p.barEnabled },
          ...depthBack(0.5, 'show'),
        ],
      },
      {
        id: '3d-twin-rings',
        name: 'Twin rings',
        category: '3d',
        textPatch: { shape3d: { type: 'ring', tiltX: 14, tiltY: 0, speed: 0.24, depthTint: 0.45 } },
        params: [
          { key: 'repeats', label: 'Repeats (0=auto)', type: 'range', min: 0, max: 24, step: 1, def: 2 },
          { key: 'crossAngle', label: 'Cross angle', type: 'range', min: 5, max: 85, step: 1, def: 35 },
          { key: 'ringGap', label: 'Ring gap', type: 'range', min: -1.5, max: 1.5, step: 0.05, def: 0 },
          ...speedPhase(0.24),
          ...tiltPersp(14, 0, 0, 0.55),
          { key: 'barEnabled', label: 'Bar', type: 'toggle', def: false },
          { key: 'barFace', label: 'Face', type: 'color', def: '#111111', when: (p) => !!p.barEnabled },
          ...depthBack(0.45, 'show'),
        ],
      },
      {
        id: '3d-helix',
        name: 'Helix',
        category: '3d',
        textPatch: { shape3d: { type: 'helix', tiltX: 10, tiltY: 0, speed: 0.25, depthTint: 0.5 } },
        params: [
          { key: 'repeats', label: 'Repeats (0=auto)', type: 'range', min: 0, max: 24, step: 1, def: 3 },
          ...speedPhase(0.25),
          ...tiltPersp(10, 0, 0, 0.55),
          { key: 'barEnabled', label: 'Bar', type: 'toggle', def: false },
          { key: 'barFace', label: 'Face', type: 'color', def: '#111111', when: (p) => !!p.barEnabled },
          { key: 'barTwist', label: 'Twist (½ turns / coil)', type: 'range', min: 0, max: 8, step: 0.5, def: 0, when: (p) => !!p.barEnabled },
          ...depthBack(0.5, 'show'),
        ],
      },
      {
        id: '3d-text-tunnel',
        name: 'Text tunnel',
        category: '3d',
        textPatch: { shape3d: { type: 'ring', tiltX: 0, tiltY: 0, speed: 0.22, depthTint: 0.65 } },
        params: [
          { key: 'repeats', label: 'Repeats (0=auto)', type: 'range', min: 0, max: 24, step: 1, def: 8 },
          { key: 'tunnelCopies', label: 'Copies per row', type: 'range', min: 1, max: 12, step: 1, def: 1 },
          { key: 'tunnelSpacing', label: 'Line spacing', type: 'range', min: 0.4, max: 3, step: 0.05, def: 1 },
          { key: 'tunnelAlongSpeed', label: 'Along speed', type: 'range', min: -2, max: 2, step: 0.05, def: 0.12 },
          { key: 'tunnelRowOffset', label: 'Row offset', type: 'range', min: -1, max: 1, step: 0.01, def: 0.08 },
          ...speedPhase(0.22),
          ...tiltPersp(0, 0, 0, 0.82),
          ...depthBack(0.65, 'show'),
        ],
      },
      {
        id: '3d-m-bius',
        name: 'Möbius',
        category: '3d',
        textPatch: { shape3d: { type: 'ring', tiltX: 24, tiltY: 0, speed: 0.22, depthTint: 0.45 } },
        params: [
          { key: 'repeats', label: 'Repeats (0=auto)', type: 'range', min: 0, max: 24, step: 1, def: 2 },
          ...speedPhase(0.22),
          ...tiltPersp(24, 0, -10, 0.6),
          { key: 'barEnabled', label: 'Bar', type: 'toggle', def: true },
          { key: 'barFace', label: 'Face', type: 'color', def: '#f2efe6', when: (p) => (p.barEnabled ?? true) !== false },
          { key: 'barInner', label: 'Inner', type: 'color', def: '#ff4300', when: (p) => (p.barEnabled ?? true) !== false },
          { key: 'barTwist', label: 'Twist (½ turns / loop)', type: 'range', min: 0, max: 12, step: 1, def: 1, when: (p) => (p.barEnabled ?? true) !== false },
          { key: 'barRoll', label: 'Roll speed', type: 'range', min: -2, max: 2, step: 0.05, def: 0.15, when: (p) => (p.barEnabled ?? true) !== false },
          ...depthBack(0.45, 'show'),
        ],
      },
      {
        id: '3d-twisted-bar',
        name: 'Twisted bar',
        category: '3d',
        textPatch: { shape3d: { type: 'helix', tiltX: 12, tiltY: 0, speed: 0.25, depthTint: 0.35 } },
        params: [
          { key: 'repeats', label: 'Repeats (0=auto)', type: 'range', min: 0, max: 24, step: 1, def: 4 },
          { key: 'barTwist', label: 'Twist (½ turns / length)', type: 'range', min: 0, max: 16, step: 0.25, def: 1.5 },
          { key: 'twistbarAspect', label: 'Aspect (1 = square)', type: 'range', min: 0.02, max: 1, step: 0.01, def: 1 },
          { key: 'barPad', label: 'Padding', type: 'range', min: 0, max: 2, step: 0.05, def: 0.15 },
          { key: 'twistbarRun', label: 'Run speed', type: 'range', min: -1, max: 1, step: 0.01, def: 0.12 },
          ...speedPhase(0.25, 'Roll speed'),
          ...tiltPersp(12, 0, 0, 0.6),
          { key: 'face1Fill', label: 'Face 1 fill', type: 'color', def: '#ffe600' },
          { key: 'face1Text', label: 'Face 1 text', type: 'color', def: '#1a2bff' },
          { key: 'face2Fill', label: 'Face 2 fill', type: 'color', def: '#6a2bd9' },
          { key: 'face2Text', label: 'Face 2 text', type: 'color', def: '#20f0ff' },
          { key: 'face3Fill', label: 'Face 3 fill', type: 'color', def: '#1ee83a' },
          { key: 'face3Text', label: 'Face 3 text', type: 'color', def: '#ff2bd6' },
          { key: 'face4Fill', label: 'Face 4 fill', type: 'color', def: '#e0302a' },
          { key: 'face4Text', label: 'Face 4 text', type: 'color', def: '#20f0ff' },
          { key: 'depthTint', label: 'Depth tint', type: 'range', min: 0, max: 1, step: 0.05, def: 0.35 },
          { key: 'depthTintColor', label: 'Depth tint color', type: 'color', def: '#000000' },
        ],
      },
      {
        id: '3d-bricks',
        name: 'Bricks',
        category: '3d',
        textPatch: { shape3d: { type: 'cube', tiltX: 16, tiltY: -24, speed: 0.2, depthTint: 0.3 } },
        params: [
          {
            key: 'stackWidthMode',
            label: 'Width',
            type: 'select',
            def: 'uniform',
            options: [
              { value: 'uniform', label: 'Uniform' },
              { value: 'word', label: 'Per line' },
            ],
          },
          { key: 'stackDepth', label: 'Depth', type: 'range', min: 0.1, max: 1, step: 0.01, def: 0.55 },
          { key: 'stackGap', label: 'Gap', type: 'range', min: 0, max: 0.6, step: 0.01, def: 0 },
          { key: 'stackPadX', label: 'Padding X', type: 'range', min: 0, max: 2, step: 0.01, def: 0.3 },
          { key: 'stackPadY', label: 'Padding Y', type: 'range', min: 0, max: 1, step: 0.01, def: 0.1 },
          {
            key: 'stackMotion',
            label: 'Motion',
            type: 'select',
            def: 'step90',
            options: [
              { value: 'step90', label: '90° steps' },
              { value: 'step180', label: '180° steps' },
              { value: 'spin', label: 'Spin' },
            ],
          },
          { key: 'stackPeriod', label: 'Step period', type: 'range', min: 0.4, max: 8, step: 0.1, def: 2.2 },
          { key: 'stackHold', label: 'Pause', type: 'range', min: 0, max: 0.9, step: 0.01, def: 0.45, when: (p) => (p.stackMotion ?? 'step90') !== 'spin' },
          { key: 'stackStagger', label: 'Stagger', type: 'range', min: -0.6, max: 0.6, step: 0.01, def: 0.12 },
          { key: 'stackAlternate', label: 'Alternate direction', type: 'toggle', def: true },
          { key: 'stackSideText', label: 'Text on sides', type: 'toggle', def: true },
          { key: 'stackTiltJitter', label: 'Tilt jitter', type: 'range', min: 0, max: 20, step: 0.1, def: 2.5 },
          { key: 'stackRotJitter', label: 'Rotation jitter', type: 'range', min: 0, max: 45, step: 0.5, def: 6 },
          { key: 'stackOffsetJitter', label: 'Offset jitter', type: 'range', min: 0, max: 0.3, step: 0.005, def: 0.04 },
          { key: 'stackSeed', label: 'Seed', type: 'range', min: 1, max: 999, step: 1, def: 7 },
          { key: 'stackFrontCol', label: 'Front', type: 'color', def: '#ff5a1f' },
          { key: 'stackSideCol', label: 'Sides', type: 'color', def: '#7c7a78' },
          { key: 'stackCapCol', label: 'Caps', type: 'color', def: '#992800' },
          ...tiltPersp(16, -24, 0, 0.55),
        ],
      },
      {
        id: '3d-torus',
        name: 'Torus',
        category: '3d',
        textPatch: { shape3d: { type: 'ring', tiltX: 32, tiltY: 0, speed: 0.22, depthTint: 0.45 } },
        params: [
          { key: 'repeats', label: 'Copies', type: 'range', min: 1, max: 12, step: 1, def: 4 },
          { key: 'torusRows', label: 'Rows', type: 'range', min: 1, max: 5, step: 1, def: 3 },
          { key: 'torusTube', label: 'Tube', type: 'range', min: 0.15, max: 0.8, step: 0.01, def: 0.4 },
          { key: 'torusAround', label: 'Around speed', type: 'range', min: -2, max: 2, step: 0.05, def: 0.15 },
          { key: 'torusOffset', label: 'Text position (°)', type: 'range', min: -180, max: 180, step: 1, def: 0 },
          { key: 'torusFill', label: 'Fill', type: 'toggle', def: true },
          { key: 'torusFillColor', label: 'Fill color', type: 'color', def: '#e6501b', when: (p) => (p.torusFill ?? true) !== false },
          ...speedPhase(0.22),
          ...tiltPersp(32, 0, -12, 0.6),
          ...depthBack(0.45, 'show'),
        ],
      },
      {
        id: '3d-hole',
        name: 'Hole',
        category: '3d',
        textPatch: { shape3d: { type: 'ring', tiltX: 0, tiltY: 0, speed: 0.24, depthTint: 0.7 } },
        params: [
          { key: 'repeats', label: 'Depth (rings, 0=auto)', type: 'range', min: 0, max: 24, step: 1, def: 8 },
          { key: 'tunnelCopies', label: 'Copies', type: 'range', min: 1, max: 12, step: 1, def: 5 },
          { key: 'funnelRim', label: 'Rim', type: 'range', min: 0.3, max: 0.99, step: 0.01, def: 0.93 },
          { key: 'funnelThroat', label: 'Throat', type: 'range', min: 0.02, max: 0.9, step: 0.01, def: 0.22 },
          { key: 'funnelBend', label: 'Bend', type: 'range', min: 0.5, max: 15, step: 0.1, def: 5 },
          { key: 'tunnelAlongSpeed', label: 'Spin', type: 'range', min: -2, max: 2, step: 0.05, def: 0 },
          { key: 'funnelFill', label: 'Fill', type: 'toggle', def: true },
          { key: 'funnelFillColor', label: 'Fill color', type: 'color', def: '#090909', when: (p) => (p.funnelFill ?? true) !== false },
          ...speedPhase(0.24, 'Flow'),
          ...tiltPersp(22, -18, 0, 0.78),
          ...depthBack(0.7, 'show'),
        ],
      },
      {
        id: '3d-banner',
        name: 'Banner',
        category: '3d',
        textPatch: { shape3d: { type: 'sheet', tiltX: 10, tiltY: -18, speed: 0.35, depthTint: 0.35 } },
        params: makeSheetParams({
          form: 'sheet', rows: 6, repeat: 2, flow: 0.12, alternate: true, rowGap: 0, turns: 1, depth: 1.25,
          bend: 0, twist: 0.25, curl: 0, slope: 0, noise: 0, wriggle: 0, amp: 0.22, waveShape: 'sine',
          freqX: 1.2, freqY: 0.6, rowOffset: 0.08, pattern: 'travel', speed: 0.35, body: 'stripes',
          gradient: false, grid: false, shade: 0.35, tx: 10, ty: -18, tz: 0, persp: 0.55,
        }),
      },
      {
        id: '3d-a-twist',
        name: 'A Twist',
        category: '3d',
        textPatch: { shape3d: { type: 'sheet', tiltX: 8, tiltY: 0, speed: 0.28, depthTint: 0.35 } },
        params: makeSheetParams({
          form: 'sheet', rows: 6, repeat: 2, flow: 0.1, alternate: true, rowGap: 0, turns: 1, depth: 1.25,
          bend: 0, twist: 1.0, curl: 0, slope: 0, noise: 0, wriggle: 0, amp: 0.12, waveShape: 'sine',
          freqX: 1.0, freqY: 0.5, rowOffset: 0.05, pattern: 'corkscrew', speed: 0.28, body: 'stripes',
          gradient: false, grid: false, shade: 0.35, tx: 8, ty: 0, tz: 0, persp: 0.55,
        }),
      },
      {
        id: '3d-next-wave',
        name: 'Next Wave',
        category: '3d',
        textPatch: { shape3d: { type: 'sheet', tiltX: 24, tiltY: -18, speed: 0.3, depthTint: 0.4 } },
        params: makeSheetParams({
          form: 'floorwall', rows: 6, repeat: 2, flow: 0.14, alternate: false, rowGap: 0, turns: 1, depth: 1.25,
          bend: 0, twist: 0, curl: 0, slope: 0, noise: 0, wriggle: 0, amp: 0.18, waveShape: 'sine',
          freqX: 1.4, freqY: 0.8, rowOffset: 0.08, pattern: 'travel', speed: 0.3, body: 'stripes',
          gradient: false, grid: true, shade: 0.4, tx: 24, ty: -18, tz: 0, persp: 0.6,
        }),
      },
      {
        id: '3d-cloth',
        name: 'Cloth',
        category: '3d',
        textPatch: { shape3d: { type: 'sheet', tiltX: 16, tiltY: -12, speed: 0.28, depthTint: 0.4 } },
        params: makeSheetParams({
          form: 'sheet', rows: 6, repeat: 2, flow: 0.06, alternate: false, rowGap: 0, turns: 1, depth: 1.25,
          bend: 0.1, twist: 0, curl: 0, slope: 0, noise: 0.28, wriggle: 0, amp: 0.16, waveShape: 'sine',
          freqX: 1.4, freqY: 1.1, rowOffset: 0.1, pattern: 'cross', speed: 0.28, body: 'solid',
          gradient: false, grid: true, shade: 0.4, tx: 16, ty: -12, tz: 0, persp: 0.55,
        }),
      },
      {
        id: '3d-ribbon',
        name: 'Ribbon',
        category: '3d',
        textPatch: { shape3d: { type: 'sheet', tiltX: 14, tiltY: 0, speed: 0.3, depthTint: 0.35 } },
        params: makeSheetParams({
          form: 'ribbon', rows: 3, repeat: 2, flow: 0.16, alternate: true, rowGap: 0.12, turns: 1.5, depth: 1.25,
          bend: 0, twist: 0.15, curl: 0, slope: 0, noise: 0, wriggle: 0.35, amp: 0.12, waveShape: 'sine',
          freqX: 1.2, freqY: 0.6, rowOffset: 0.08, pattern: 'travel', speed: 0.3, body: 'stripes',
          gradient: true, grid: false, shade: 0.35, tx: 14, ty: 0, tz: 0, persp: 0.6,
        }),
      },
      {
        id: '3d-terrace',
        name: 'Terrace',
        category: '3d',
        textPatch: { shape3d: { type: 'sheet', tiltX: 18, tiltY: -16, speed: 0.28, depthTint: 0.35 } },
        params: makeSheetParams({
          form: 'ribbon', rows: 5, repeat: 2, flow: 0.12, alternate: true, rowGap: 0.06, turns: 1.0, depth: 1.0,
          bend: 0, twist: 0, curl: 0, slope: 0.15, noise: 0, wriggle: 0.15, amp: 0.24, waveShape: 'steps',
          freqX: 1.5, freqY: 0.7, rowOffset: 0.12, pattern: 'travel', speed: 0.28, body: 'stripes',
          gradient: false, grid: false, shade: 0.35, tx: 18, ty: -16, tz: 0, persp: 0.55,
        }),
      },
      {
        id: '3d-tangle',
        name: 'Tangle',
        category: '3d',
        textPatch: { shape3d: { type: 'sheet', tiltX: 12, tiltY: 0, speed: 0.28, depthTint: 0.35 } },
        params: makeSheetParams({
          form: 'ribbon', rows: 4, repeat: 2, flow: 0.14, alternate: true, rowGap: 0.18, turns: 2.0, depth: 1.4,
          bend: 0.2, twist: 0.4, curl: 0.2, slope: 0, noise: 0.18, wriggle: 0.45, amp: 0.18, waveShape: 'sine',
          freqX: 1.4, freqY: 0.9, rowOffset: 0.25, pattern: 'travel', speed: 0.28, body: 'stripes',
          gradient: true, grid: false, shade: 0.35, tx: 12, ty: 0, tz: 0, persp: 0.6,
        }),
      },
      {
        id: '3d-poster',
        name: 'Poster',
        category: '3d',
        textPatch: { shape3d: { type: 'cube', tiltX: 20, tiltY: -32, speed: 0.2, depthTint: 0.12 } },
        params: makeCubeParams({
          content: 'line', repeat: 2, rows: 3, flow: 0.15, alternate: true, body: 'checker', frame: 0.035,
          shade: 0.12, sides: 4, height: 1, depth: 1, skew: 0, insideView: false, motion: 'step',
          speed: 0.2, period: 1.6, hold: 0.45, tx: 20, ty: -32, tz: 0, persp: 0.6,
        }),
      },
      {
        id: '3d-belt',
        name: 'Belt',
        category: '3d',
        textPatch: { shape3d: { type: 'cube', tiltX: -16, tiltY: -24, speed: 0.22, depthTint: 0.18 } },
        params: makeCubeParams({
          content: 'belt', repeat: 2, rows: 3, flow: 0.18, alternate: false, body: 'solid', frame: 0.02,
          shade: 0.18, sides: 4, height: 0.55, depth: 1, skew: 0, insideView: false, motion: 'spin',
          speed: 0.22, period: 1.6, hold: 0.45, tx: -16, ty: -24, tz: 0, persp: 0.6,
        }),
      },
      {
        id: '3d-tiles',
        name: 'Tiles',
        category: '3d',
        textPatch: { shape3d: { type: 'cube', tiltX: 22, tiltY: -30, speed: 0.2, depthTint: 0.15 } },
        params: makeCubeParams({
          content: 'tiles', repeat: 2, rows: 4, flow: 0.15, alternate: true, body: 'checker', frame: 0.025,
          shade: 0.15, sides: 4, height: 1, depth: 1, skew: 0, insideView: false, motion: 'spin',
          speed: 0.2, period: 1.6, hold: 0.45, tx: 22, ty: -30, tz: 0, persp: 0.6,
        }),
      },
      {
        id: '3d-room',
        name: 'Room',
        category: '3d',
        textPatch: { shape3d: { type: 'cube', tiltX: 0, tiltY: 0, speed: 0.2, depthTint: 0.35 } },
        params: makeCubeParams({
          content: 'line', repeat: 2, rows: 3, flow: 0.15, alternate: true, body: 'checker', frame: 0.03,
          shade: 0.35, sides: 4, height: 1, depth: 1, skew: 0, insideView: true, motion: 'spin',
          speed: 0.2, period: 1.6, hold: 0.45, tx: 0, ty: 0, tz: 0, persp: 0.85,
        }),
      },
    ];
    return list;
  })(),

  // 13. Path (5 exact Swash layoutPath presets)
  ...(() => {
    const ribbonParams = (defRibbon: boolean, defWidth: number, defColor: string): TextPresetParamDef[] => [
      { key: 'ribbon', label: 'Ribbon backdrop', type: 'toggle', def: defRibbon },
      { key: 'ribbonWidth', label: 'Ribbon width, em', type: 'range', min: 0.5, max: 4, step: 0.1, def: defWidth, when: (p) => Boolean(p.ribbon ?? defRibbon) },
      { key: 'ribbonColor', label: 'Ribbon color', type: 'color', def: defColor, when: (p) => Boolean(p.ribbon ?? defRibbon) },
      { key: 'ribbonGradient', label: 'Gradient', type: 'toggle', def: false, when: (p) => Boolean(p.ribbon ?? defRibbon) },
      { key: 'ribbonColor2', label: 'Ribbon color 2', type: 'color', def: '#3b82f6', when: (p) => Boolean(p.ribbon ?? defRibbon) && Boolean(p.ribbonGradient) },
    ];
    const lettersParam = (defMode: 'bend' | 'rotate'): TextPresetParamDef => ({
      key: 'lettersMode',
      label: 'Letters',
      type: 'select',
      def: defMode,
      options: [
        { value: 'bend', label: 'Bend' },
        { value: 'rotate', label: 'Rotate' },
      ],
    });
    const list: TextPresetDef[] = [
      {
        id: 'path-wave',
        name: 'Wave',
        category: 'path',
        textPatch: { path: { type: 'wave', amplitude: 0.4, frequency: 5, offset: 0 } },
        params: [
          { key: 'speed', label: 'Speed', type: 'range', min: -2, max: 2, step: 0.05, def: 0.25 },
          { key: 'phase', label: 'Phase', type: 'range', min: 0, max: 1, step: 0.01, def: 0 },
          { key: 'amp', label: 'Amplitude, em', type: 'range', min: 0.2, max: 4, step: 0.1, def: 0.4 },
          { key: 'wavelength', label: 'Wavelength, em', type: 'range', min: 1, max: 12, step: 0.25, def: 5 },
          lettersParam('bend'),
          ...ribbonParams(false, 1.5, '#ffffff'),
        ],
      },
      {
        id: 'path-serpentine',
        name: 'Serpentine',
        category: 'path',
        textPatch: { path: { type: 'serpentine', amplitude: 1.4, frequency: 4, offset: 0 } },
        params: [
          { key: 'speed', label: 'Speed', type: 'range', min: -2, max: 2, step: 0.05, def: 0.22 },
          { key: 'phase', label: 'Phase', type: 'range', min: 0, max: 1, step: 0.01, def: 0 },
          { key: 'amp', label: 'Loop radius, em', type: 'range', min: 0.2, max: 4, step: 0.1, def: 1.4 },
          lettersParam('bend'),
          ...ribbonParams(true, 1.6, '#1c1c1f'),
        ],
      },
      {
        id: 'path-frame',
        name: 'Frame',
        category: 'path',
        textPatch: { path: { type: 'frame', amplitude: 0.6, frequency: 1, offset: 0 } },
        params: [
          { key: 'repeat', label: 'Repeats', type: 'range', min: 1, max: 24, step: 1, def: 7 },
          { key: 'speed', label: 'Speed', type: 'range', min: -2, max: 2, step: 0.05, def: 0.2 },
          { key: 'frameAspect', label: 'Frame aspect', type: 'range', min: 0.2, max: 3, step: 0.05, def: 0.6 },
          { key: 'frameCorner', label: 'Corner radius', type: 'range', min: 0.01, max: 0.5, step: 0.02, def: 0.3 },
          { key: 'phase', label: 'Phase', type: 'range', min: 0, max: 1, step: 0.01, def: 0 },
          { key: 'size', label: 'Size (canvas share)', type: 'range', min: 0.1, max: 1.2, step: 0.05, def: 0.5 },
          lettersParam('bend'),
          ...ribbonParams(false, 1.5, '#ffffff'),
        ],
      },
      {
        id: 'path-arc',
        name: 'Arc',
        category: 'path',
        textPatch: { path: { type: 'arc', amplitude: -0.9, frequency: 1, offset: 0 } },
        params: [
          { key: 'speed', label: 'Speed', type: 'range', min: -2, max: 2, step: 0.05, def: 0.2 },
          { key: 'phase', label: 'Phase', type: 'range', min: 0, max: 1, step: 0.01, def: 0 },
          { key: 'arcBend', label: 'Bend (− down / + up)', type: 'range', min: -4, max: 4, step: 0.1, def: -0.9 },
          lettersParam('rotate'),
          ...ribbonParams(false, 1.5, '#ffffff'),
        ],
      },
      {
        id: 'path-custom',
        name: 'Custom',
        category: 'path',
        textPatch: { path: { type: 'wave', amplitude: 1.2, frequency: 1, offset: 0 } },
        params: [
          { key: 'speed', label: 'Speed', type: 'range', min: -2, max: 2, step: 0.05, def: 0.2 },
          { key: 'phase', label: 'Phase', type: 'range', min: 0, max: 1, step: 0.01, def: 0 },
          { key: 'pathSmooth', label: 'Corner rounding', type: 'range', min: 0, max: 1, step: 0.05, def: 1 },
          lettersParam('bend'),
          ...ribbonParams(false, 1.5, '#ffffff'),
        ],
      },
    ];
    return list;
  })(),

  // 14. Deform (8 exact Swash ktWarpOne presets)
  ...(() => {
    const waveParams = (
      defDepth = 0.5,
      defPeriod = 4,
      defSpeed = 0.5,
      defUnit: 'glyph' | 'word' | 'line' | 'text' = 'glyph',
      defMode: 'one' | 'both' = 'one',
    ): TextPresetParamDef[] => [
      {
        key: 'waveUnit',
        label: 'Wave by',
        type: 'select',
        def: defUnit,
        options: [
          { value: 'glyph', label: 'Letter' },
          { value: 'word', label: 'Word' },
          { value: 'line', label: 'Line' },
          { value: 'text', label: 'Text' },
        ],
      },
      {
        key: 'waveMode',
        label: 'Wave mode',
        type: 'select',
        def: defMode,
        options: [
          { value: 'one', label: 'One side' },
          { value: 'both', label: 'Both sides' },
        ],
      },
      { key: 'waveDepth', label: 'Depth', type: 'range', min: 0, max: 1, step: 0.05, def: defDepth },
      { key: 'wavePeriod', label: 'Period', type: 'range', min: 0.5, max: 20, step: 0.5, def: defPeriod, when: (p) => (p.waveUnit ?? defUnit) !== 'text' },
      { key: 'waveSpeed', label: 'Wave speed', type: 'range', min: -4, max: 4, step: 0.1, def: defSpeed },
      { key: 'wavePhase', label: 'Wave phase', type: 'range', min: 0, max: 1, step: 0.01, def: 0 },
    ];
    const timingParams = (): TextPresetParamDef[] => [
      { key: 'deformWindow', label: 'Time, s', type: 'range', min: 0, max: 60, step: 0.1, def: 0 },
      { key: 'deformStart', label: 'Start, s', type: 'range', min: 0, max: 60, step: 0.1, def: 0 },
    ];

    const list: TextPresetDef[] = [
      {
        id: 'deform-flag',
        name: 'Flag',
        category: 'deform',
        textPatch: { deform: { type: 'flag', amount: 0.2, speed: 0.6 } },
        params: [
          { key: 'amplitude', label: 'Amplitude', type: 'range', min: 0, max: 1, step: 0.01, def: 0.2 },
          { key: 'wavelength', label: 'Wavelength', type: 'range', min: 0.1, max: 4, step: 0.1, def: 1.2 },
          { key: 'speed', label: 'Speed', type: 'range', min: -4, max: 4, step: 0.1, def: 0.6 },
          { key: 'phase', label: 'Phase', type: 'range', min: 0, max: 1, step: 0.01, def: 0 },
          ...timingParams(),
        ],
      },
      {
        id: 'deform-arc',
        name: 'Arc',
        category: 'deform',
        textPatch: { deform: { type: 'arc', amount: 0.5, speed: 0.5 } },
        params: [
          {
            key: 'arcMode',
            label: 'Arc mode',
            type: 'select',
            def: 'bend',
            options: [
              { value: 'bend', label: 'Bend' },
              { value: 'arch', label: 'Arch' },
            ],
          },
          { key: 'bend', label: 'Bend', type: 'range', min: -180, max: 180, step: 1, def: 90 },
          ...waveParams(0.45, 4, 0.5, 'text', 'one'),
          ...timingParams(),
        ],
      },
      {
        id: 'deform-wedge',
        name: 'Wedge',
        category: 'deform',
        textPatch: { deform: { type: 'wedge', amount: 0.7, speed: 0.45 } },
        params: [
          {
            key: 'taperAxis',
            label: 'Taper axis',
            type: 'select',
            def: 'h',
            options: [
              { value: 'h', label: 'H' },
              { value: 'v', label: 'V' },
            ],
          },
          { key: 'strength', label: 'Strength', type: 'range', min: -1, max: 1, step: 0.05, def: 0.7 },
          {
            key: 'anchor',
            label: 'Anchor',
            type: 'select',
            def: 'center',
            options: [
              { value: 'center', label: 'Center' },
              { value: 'start', label: 'Bottom / Left' },
              { value: 'end', label: 'Top / Right' },
            ],
          },
          ...waveParams(1, 4, 0.45, 'text', 'both'),
          ...timingParams(),
        ],
      },
      {
        id: 'deform-barrel',
        name: 'Barrel',
        category: 'deform',
        textPatch: { deform: { type: 'barrel', amount: 0.55, speed: 0.5 } },
        params: [
          {
            key: 'barrelAxis',
            label: 'Barrel axis',
            type: 'select',
            def: 'both',
            options: [
              { value: 'both', label: 'Both' },
              { value: 'h', label: 'H' },
              { value: 'v', label: 'V' },
            ],
          },
          { key: 'strength', label: 'Strength', type: 'range', min: -1, max: 1, step: 0.05, def: 0.55 },
          ...waveParams(0.55, 5, 0.5, 'glyph', 'one'),
          ...timingParams(),
        ],
      },
      {
        id: 'deform-drip-row',
        name: 'Drip row',
        category: 'deform',
        textPatch: { deform: { type: 'drip', amount: 0.6, speed: 0.45 } },
        params: [
          { key: 'strength', label: 'Strength', type: 'range', min: 0, max: 1, step: 0.05, def: 0.6 },
          { key: 'pointiness', label: 'Pointiness', type: 'range', min: 0.2, max: 8, step: 0.1, def: 3.5 },
          {
            key: 'meltMode',
            label: 'From',
            type: 'select',
            def: 'glyph',
            options: [
              { value: 'glyph', label: 'Letter' },
              { value: 'block', label: 'Block' },
            ],
          },
          ...waveParams(0.8, 3, 0.45, 'glyph', 'one'),
          ...timingParams(),
        ],
      },
      {
        id: 'deform-arch',
        name: 'Arch',
        category: 'deform',
        textPatch: { deform: { type: 'arch', amount: 0.5, speed: 0.45 } },
        params: [
          {
            key: 'arcMode',
            label: 'Arc mode',
            type: 'select',
            def: 'arch',
            options: [
              { value: 'bend', label: 'Bend' },
              { value: 'arch', label: 'Arch' },
            ],
          },
          { key: 'bend', label: 'Bend', type: 'range', min: -180, max: 180, step: 1, def: 90 },
          ...waveParams(0.5, 4, 0.45, 'text', 'one'),
          ...timingParams(),
        ],
      },
      {
        id: 'deform-vertical-barrel',
        name: 'Vertical barrel',
        category: 'deform',
        textPatch: { deform: { type: 'barrel', amount: 0.55, speed: 0.5 } },
        params: [
          {
            key: 'barrelAxis',
            label: 'Barrel axis',
            type: 'select',
            def: 'v',
            options: [
              { value: 'both', label: 'Both' },
              { value: 'h', label: 'H' },
              { value: 'v', label: 'V' },
            ],
          },
          { key: 'strength', label: 'Strength', type: 'range', min: -1, max: 1, step: 0.05, def: 0.55 },
          ...waveParams(0.55, 4, 0.5, 'glyph', 'one'),
          ...timingParams(),
        ],
      },
      {
        id: 'deform-shear',
        name: 'Shear',
        category: 'deform',
        textPatch: { deform: { type: 'shear', amount: 0.5, speed: 0.5 } },
        params: [
          { key: 'angleX', label: 'Angle X', type: 'range', min: -80, max: 80, step: 1, def: 30 },
          { key: 'angleY', label: 'Angle Y', type: 'range', min: -80, max: 80, step: 1, def: 0 },
          ...waveParams(1, 4, 0.5, 'text', 'both'),
          ...timingParams(),
        ],
      },
    ];
    return list;
  })(),

  // 15. Pixel assemble (5 exact Swash presets)
  ...([
    {
      id: 'px-assemble', name: 'Pixel assemble', mode: 'in', pixelSize: 24, shape: 'square', motion: 'fly',
      snap: true, extra: 2, spreadX: 1, spreadY: 1, wind: 0, curl: 0.12, spawn: 0.29, arriveFrom: 0.78, arriveTo: 1, resolveMode: 'smooth', order: 'bayer',
    },
    {
      id: 'px-dust', name: 'Pixel dust', mode: 'in', pixelSize: 7, shape: 'dot', motion: 'fly',
      snap: false, extra: 0.6, spreadX: 0.4, spreadY: 0.4, wind: 0.9, curl: 0.25, spawn: 0.38, arriveFrom: 0.38, arriveTo: 1, resolveMode: 'smooth', order: 'hash',
    },
    {
      id: 'px-led-board', name: 'LED board', mode: 'in', pixelSize: 15, shape: 'dot', motion: 'inplace',
      snap: true, extra: 0, spreadX: 0.5, spreadY: 0.5, wind: 0, curl: 0.12, spawn: 0.1, arriveFrom: 0.15, arriveTo: 1, resolveMode: 'steps', order: 'scan',
    },
    {
      id: 'px-swarm', name: 'Pixel swarm', mode: 'in', pixelSize: 29, shape: 'square', motion: 'fly',
      snap: true, extra: 2.2, spreadX: 1.3, spreadY: 1.2, wind: 0, curl: 0.2, spawn: 0.36, arriveFrom: 0.43, arriveTo: 1, resolveMode: 'steps', order: 'spots',
    },
    {
      id: 'px-scatter-out', name: 'Pixel scatter out', mode: 'out', pixelSize: 8, shape: 'square', motion: 'fly',
      snap: false, extra: 0.4, spreadX: 0.5, spreadY: 0.6, wind: 1, curl: 0.3, spawn: 0.17, arriveFrom: 0.25, arriveTo: 1, resolveMode: 'smooth', order: 'hash',
    },
  ] as const).map((cfg) => ({
    id: cfg.id,
    name: cfg.name,
    category: 'pixel-assemble' as const,
    animators: [{ property: 'pixel-assemble' as const, selector: 'once' as const, split: 'letters' as const, easing: 'ease-out' as const, amount: 1 }],
    params: [
      { key: 'mode', label: 'Mode', type: 'select' as const, def: cfg.mode, options: [{ value: 'in', label: 'Appear' }, { value: 'out', label: 'Exit' }] },
      { key: 'pixelSize', label: 'Pixel size, px', type: 'range' as const, min: 2, max: 120, step: 1, def: cfg.pixelSize },
      { key: 'shape', label: 'Shape', type: 'select' as const, def: cfg.shape, options: [{ value: 'square', label: 'Square' }, { value: 'dot', label: 'Dot' }] },
      { key: 'bold', label: 'Fill threshold', type: 'range' as const, min: 0.1, max: 0.6, step: 0.01, def: 0.35 },
      { key: 'motion', label: 'Motion', type: 'select' as const, def: cfg.motion, options: [{ value: 'fly', label: 'Fly' }, { value: 'inplace', label: 'Blink in place' }] },
      { key: 'snap', label: 'Snap to grid', type: 'toggle' as const, def: cfg.snap, when: (p: Record<string, ParamValue>) => (p.motion ?? cfg.motion) === 'fly' },
      { key: 'extra', label: 'Density', type: 'range' as const, min: 0, max: 3, step: 0.1, def: cfg.extra, when: (p: Record<string, ParamValue>) => (p.motion ?? cfg.motion) === 'fly' },
      { key: 'spreadX', label: 'Spread X', type: 'range' as const, min: 0, max: 1.5, step: 0.05, def: cfg.spreadX, when: (p: Record<string, ParamValue>) => (p.motion ?? cfg.motion) === 'fly' },
      { key: 'spreadY', label: 'Spread Y', type: 'range' as const, min: 0, max: 1.5, step: 0.05, def: cfg.spreadY, when: (p: Record<string, ParamValue>) => (p.motion ?? cfg.motion) === 'fly' },
      { key: 'wind', label: 'Wind', type: 'range' as const, min: -1, max: 1, step: 0.05, def: cfg.wind, when: (p: Record<string, ParamValue>) => (p.motion ?? cfg.motion) === 'fly' },
      { key: 'curl', label: 'Curve', type: 'range' as const, min: 0, max: 0.6, step: 0.02, def: cfg.curl, when: (p: Record<string, ParamValue>) => (p.motion ?? cfg.motion) === 'fly' },
      { key: 'shrink', label: 'Shrink in flight', type: 'range' as const, min: 0, max: 1, step: 0.05, def: 0 },
      { key: 'spawn', label: 'Particles appear by', type: 'range' as const, min: 0, max: 1, step: 0.01, def: cfg.spawn },
      { key: 'arriveFrom', label: 'Arrive from', type: 'range' as const, min: 0, max: 1, step: 0.01, def: cfg.arriveFrom },
      { key: 'arriveTo', label: 'Arrive to', type: 'range' as const, min: 0, max: 1, step: 0.01, def: cfg.arriveTo },
      { key: 'resolveMode', label: 'Pixelate', type: 'select' as const, def: cfg.resolveMode, options: [{ value: 'smooth', label: 'Smooth' }, { value: 'steps', label: 'Steps' }] },
      { key: 'order', label: 'Order', type: 'select' as const, def: cfg.order, options: [{ value: 'bayer', label: 'Even' }, { value: 'spots', label: 'Spots' }, { value: 'hash', label: 'Grain' }, { value: 'scan', label: 'Wave' }] },
    ],
  })),

  // 16. Transitions (19 exact Swash presets with Ov + Z overrides)
  ...(() => {
    const dirOpts = [
      { value: 'left', label: 'Left' },
      { value: 'right', label: 'Right' },
      { value: 'up', label: 'Top' },
      { value: 'down', label: 'Bottom' },
    ];
    const baseTr = (easing: 'ease-in-out' | 'ease-out' | 'linear'): TextPresetParamDef[] => [
      { key: 'mode', label: 'Mode', type: 'select', def: 'in', options: [{ value: 'in', label: 'Appear' }, { value: 'out', label: 'Exit' }] },
      { key: 'duration', label: 'Duration, s', type: 'range', min: 0.1, max: 5, step: 0.05, def: 0.8 },
      {
        key: 'easing',
        label: 'Easing',
        type: 'select',
        def: easing,
        options: [
          { value: 'ease-in-out', label: 'Ease in-out' },
          { value: 'ease-out', label: 'Ease out' },
          { value: 'linear', label: 'Linear' },
        ],
      },
    ];
    const seedP = (def = 0): TextPresetParamDef => ({ key: 'seed', label: 'Seed', type: 'range', min: 0, max: 999, step: 1, def });
    const specs: Array<{ name: string; easing: 'ease-in-out' | 'ease-out' | 'linear'; extra: TextPresetParamDef[] }> = [
      { name: 'Dissolve', easing: 'ease-in-out', extra: [{ key: 'scale', label: 'Scale', type: 'range', min: 0.02, max: 1, step: 0.01, def: 0.3 }, { key: 'softness', label: 'Softness', type: 'range', min: 0, max: 1, step: 0.01, def: 0 }, seedP()] },
      { name: 'Wipe', easing: 'ease-in-out', extra: [{ key: 'direction', label: 'Wipe from', type: 'select', def: 'left', options: dirOpts }, { key: 'scale', label: 'Scale', type: 'range', min: 0.02, max: 1, step: 0.01, def: 0.35 }, { key: 'roughness', label: 'Roughness', type: 'range', min: 0, max: 1, step: 0.01, def: 0.4 }, { key: 'softness', label: 'Softness', type: 'range', min: 0, max: 1, step: 0.01, def: 0 }, seedP()] },
      { name: 'Pixel', easing: 'ease-in-out', extra: [{ key: 'scale', label: 'Scale', type: 'range', min: 0.02, max: 1, step: 0.01, def: 0.12 }, { key: 'variety', label: 'Variety', type: 'range', min: 0, max: 1, step: 0.01, def: 0.6 }, seedP()] },
      { name: 'Pixel wipe', easing: 'ease-in-out', extra: [{ key: 'direction', label: 'Wipe from', type: 'select', def: 'left', options: dirOpts }, { key: 'scale', label: 'Scale', type: 'range', min: 0.02, max: 1, step: 0.01, def: 0.1 }, { key: 'roughness', label: 'Roughness', type: 'range', min: 0, max: 1, step: 0.01, def: 0.2 }, seedP()] },
      { name: 'Luma reveal', easing: 'ease-out', extra: [{ key: 'order', label: 'Order', type: 'select', def: 'bright', options: [{ value: 'bright', label: 'Bright first' }, { value: 'dark', label: 'Dark first' }] }, { key: 'softness', label: 'Softness', type: 'range', min: 0, max: 1, step: 0.01, def: 0.2 }] },
      { name: 'Blink', easing: 'linear', extra: [{ key: 'blinks', label: 'Blinks', type: 'range', min: 1, max: 8, step: 1, def: 3 }] },
      { name: 'Iris', easing: 'ease-in-out', extra: [{ key: 'scale', label: 'Scale', type: 'range', min: 0.02, max: 1, step: 0.01, def: 0.35 }, { key: 'roughness', label: 'Roughness', type: 'range', min: 0, max: 1, step: 0.01, def: 0.3 }, { key: 'softness', label: 'Softness', type: 'range', min: 0, max: 1, step: 0.01, def: 0 }, seedP()] },
      { name: 'Grid', easing: 'ease-in-out', extra: [{ key: 'pattern', label: 'Pattern', type: 'select', def: 'wave', options: [{ value: 'wave', label: 'Wave' }, { value: 'checker', label: 'Checker' }] }, { key: 'direction', label: 'Wave from', type: 'select', def: 'left', options: dirOpts }, { key: 'scale', label: 'Scale', type: 'range', min: 0.02, max: 1, step: 0.01, def: 0.12 }] },
      { name: 'Halftone', easing: 'ease-in-out', extra: [{ key: 'scale', label: 'Scale', type: 'range', min: 0.02, max: 1, step: 0.01, def: 0.06 }, { key: 'variety', label: 'Variety', type: 'range', min: 0, max: 1, step: 0.01, def: 0.3 }, seedP()] },
      { name: 'RGB split', easing: 'linear', extra: [{ key: 'amount', label: 'Amount', type: 'range', min: 0, max: 1, step: 0.01, def: 0.8 }, { key: 'direction', label: 'Split from', type: 'select', def: 'left', options: dirOpts }] },
      { name: 'Glitch slices', easing: 'ease-out', extra: [{ key: 'motion', label: 'Motion', type: 'select', def: 'slide', options: [{ value: 'slide', label: 'Slide' }, { value: 'jitter', label: 'Jitter' }] }, { key: 'scale', label: 'Slice size', type: 'range', min: 0.02, max: 1, step: 0.01, def: 0.06 }, { key: 'amount', label: 'Amount', type: 'range', min: 0, max: 1, step: 0.01, def: 0.5 }, { key: 'variety', label: 'Variety', type: 'range', min: 0, max: 1, step: 0.01, def: 0.7 }, { key: 'direction', label: 'Slide from', type: 'select', def: 'left', options: dirOpts, when: (p) => (p.motion ?? 'slide') !== 'jitter' }, seedP()] },
      { name: 'Glitch jitter', easing: 'linear', extra: [{ key: 'motion', label: 'Motion', type: 'select', def: 'jitter', options: [{ value: 'slide', label: 'Slide' }, { value: 'jitter', label: 'Jitter' }] }, { key: 'scale', label: 'Slice size', type: 'range', min: 0.02, max: 1, step: 0.01, def: 0.05 }, { key: 'amount', label: 'Amount', type: 'range', min: 0, max: 1, step: 0.01, def: 0.6 }, { key: 'variety', label: 'Variety', type: 'range', min: 0, max: 1, step: 0.01, def: 0.6 }, seedP()] },
      { name: 'Tiles', easing: 'ease-in-out', extra: [{ key: 'scale', label: 'Tile size', type: 'range', min: 0.02, max: 1, step: 0.01, def: 0.2 }, { key: 'amount', label: 'Turn', type: 'range', min: 0, max: 1, step: 0.01, def: 0.3 }, { key: 'variety', label: 'Variety', type: 'range', min: 0, max: 1, step: 0.01, def: 0.3 }, { key: 'direction', label: 'Wave from', type: 'select', def: 'left', options: dirOpts }, seedP()] },
      { name: 'Stretch in', easing: 'ease-out', extra: [{ key: 'amount', label: 'Length', type: 'range', min: 0, max: 1, step: 0.01, def: 0.5 }, { key: 'roughness', label: 'Roughness', type: 'range', min: 0, max: 1, step: 0.01, def: 0.3 }, { key: 'direction', label: 'Stretch from', type: 'select', def: 'left', options: dirOpts }, seedP()] },
      { name: 'Burn', easing: 'ease-in-out', extra: [{ key: 'scale', label: 'Scale', type: 'range', min: 0.02, max: 1, step: 0.01, def: 0.35 }, { key: 'roughness', label: 'Roughness', type: 'range', min: 0, max: 1, step: 0.01, def: 0.69 }, { key: 'softness', label: 'Softness', type: 'range', min: 0, max: 1, step: 0.01, def: 0.23 }, { key: 'amount', label: 'Rise', type: 'range', min: 0, max: 1, step: 0.01, def: 0.2 }, { key: 'chromatic', label: 'Chromatic', type: 'range', min: 0, max: 1, step: 0.01, def: 0.22 }, { key: 'hotColor', label: 'Hot color', type: 'color', def: '#ffd34d' }, { key: 'emberColor', label: 'Ember color', type: 'color', def: '#ff3b1a' }, { key: 'charColor', label: 'Char color', type: 'color', def: '#2a120a' }, seedP()] },
      { name: 'Glow dots', easing: 'ease-out', extra: [{ key: 'glowColor', label: 'Glow color', type: 'color', def: '#24ff84' }, { key: 'amount', label: 'Glow', type: 'range', min: 0, max: 1, step: 0.01, def: 0.8 }, { key: 'scale', label: 'Dot size', type: 'range', min: 0.02, max: 1, step: 0.01, def: 0.03 }, { key: 'variety', label: 'Variety', type: 'range', min: 0, max: 1, step: 0.01, def: 1 }, { key: 'roughness', label: 'Roughness', type: 'range', min: 0, max: 1, step: 0.01, def: 0.37 }, { key: 'softness', label: 'Band', type: 'range', min: 0.05, max: 1, step: 0.01, def: 0.6 }, seedP(15)] },
      { name: 'Glow blocks', easing: 'ease-out', extra: [{ key: 'glowColor', label: 'Color', type: 'color', def: '#d4ff3a' }, { key: 'amount', label: 'Glow', type: 'range', min: 0, max: 1, step: 0.01, def: 0.8 }, { key: 'scale', label: 'Block size', type: 'range', min: 0.02, max: 1, step: 0.01, def: 0.04 }, { key: 'variety', label: 'Variety', type: 'range', min: 0, max: 1, step: 0.01, def: 0.6 }, { key: 'roughness', label: 'Roughness', type: 'range', min: 0, max: 1, step: 0.01, def: 0.6 }, { key: 'softness', label: 'Band', type: 'range', min: 0.05, max: 1, step: 0.01, def: 0.4 }, seedP()] },
      { name: 'Morph', easing: 'ease-in-out', extra: [{ key: 'scale', label: 'Flow size', type: 'range', min: 0.02, max: 1, step: 0.01, def: 0.25 }, { key: 'amount', label: 'Amount', type: 'range', min: 0, max: 1, step: 0.01, def: 1 }, { key: 'variety', label: 'Variety', type: 'range', min: 0, max: 1, step: 0.01, def: 0.56 }, seedP(77)] },
      { name: 'Pixel sort', easing: 'ease-in-out', extra: [{ key: 'amount', label: 'Length', type: 'range', min: 0, max: 1, step: 0.01, def: 0.5 }, { key: 'order', label: 'Sort', type: 'select', def: 'bright', options: [{ value: 'bright', label: 'Bright' }, { value: 'dark', label: 'Dark' }] }, { key: 'direction', label: 'Sort from', type: 'select', def: 'up', options: dirOpts }, seedP()] },
    ];
    return specs.map(({ name, easing, extra }) => ({
      id: `tr-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      name,
      category: 'transitions' as const,
      animators: [{ property: 'mask' as const, selector: 'once' as const, split: 'letters' as const, easing, amount: 1 }],
      params: [...baseTr(easing), ...extra],
    }));
  })(),

  // 17. Repeater (9 exact Swash presets)
  ...([
    {
      id: 'rep-ghost-trail', name: 'Ghost trail', copies: 4, ox: 0, oy: 0, sc: 0, rot: 0, fade: 0.22, delay: 0.12, flow: 0,
      spread: 'linear' as const, blend: 'normal' as const, cols: undefined,
      env: undefined, extraEnv: undefined,
    },
    {
      id: 'rep-motion-echo', name: 'Motion echo', copies: 3, ox: 0.04, oy: 0, sc: 0, rot: 0, fade: 0.2, delay: 0.2, flow: 0,
      spread: 'linear' as const, blend: 'normal' as const, cols: undefined,
      env: undefined, extraEnv: undefined,
    },
    {
      id: 'rep-rgb-split', name: 'RGB split', copies: 2, ox: 0.018, oy: 0.01, sc: 0, rot: 0, fade: 0.08, delay: 0, flow: 0,
      spread: 'linear' as const, blend: 'add' as const, cols: ['#ff2b2b', '#2b6bff'],
      env: undefined, extraEnv: undefined,
    },
    {
      id: 'rep-accordion', name: 'Accordion', copies: 5, ox: 0.06, oy: 0, sc: 0, rot: 0, fade: 0.04, delay: 0, flow: 0,
      spread: 'linear' as const, blend: 'normal' as const, cols: undefined,
      env: { target: 'offset' as const, mode: 'wave' as const, from: 0.3, to: 1.4, period: 2, shape: 'sine' as const },
      extraEnv: undefined,
    },
    {
      id: 'rep-unfold', name: 'Unfold', copies: 5, ox: 0, oy: -0.06, sc: 0, rot: 0, fade: 0.12, delay: 0, flow: 0,
      spread: 'linear' as const, blend: 'normal' as const, cols: undefined,
      env: { target: 'offset' as const, mode: 'progress' as const, from: 0, to: 1, period: 2, ease: 'expo-out' as const, cascade: 0.12 },
      extraEnv: undefined,
    },
    {
      id: 'rep-conveyor', name: 'Conveyor', copies: 6, ox: 0, oy: -0.075, sc: 0, rot: 0, fade: 0.12, delay: 0, flow: 1,
      spread: 'linear' as const, blend: 'normal' as const, cols: undefined,
      env: undefined, extraEnv: undefined,
    },
    {
      id: 'rep-tunnel', name: 'Tunnel', copies: 6, ox: 0, oy: 0, sc: 0.2, rot: 0, fade: 0.14, delay: 0, flow: 0.8,
      spread: 'linear' as const, blend: 'normal' as const, cols: undefined,
      env: undefined, extraEnv: undefined,
    },
    {
      id: 'rep-breathe', name: 'Breathe', copies: 5, ox: 0.015, oy: 0.015, sc: 0.15, rot: 8, fade: 0.14, delay: 0, flow: 0,
      spread: 'linear' as const, blend: 'normal' as const, cols: undefined,
      env: { target: 'scale' as const, mode: 'wave' as const, from: 0.2, to: 1.2, period: 2.5, shape: 'sine' as const, cascade: 0.1 },
      extraEnv: [{ target: 'rotate' as const, mode: 'wave' as const, from: -1, to: 1, period: 4, shape: 'triangle' as const }],
    },
    {
      id: 'rep-spread-fan', name: 'Spread fan', copies: 7, ox: 0.055, oy: 0.015, sc: 0, rot: 6, fade: 0.12, delay: 0, flow: 0,
      spread: 'ease-in' as const, blend: 'normal' as const, cols: undefined,
      env: undefined, extraEnv: undefined,
    },
  ]).map((r) => ({
    id: r.id,
    name: r.name,
    category: 'repeater' as const,
    repeater: {
      on: true,
      copies: r.copies,
      distribution: 'stack' as const,
      offsetX: r.ox,
      offsetY: r.oy,
      scaleStep: r.sc,
      rotateStep: r.rot,
      skewStep: 0,
      fadeStep: r.fade,
      delaySpread: r.delay,
      mirror: 'none' as const,
      copyBlend: r.blend,
      flow: r.flow,
      spread: r.spread,
      ...(r.cols ? { copyColors: [...r.cols] } : {}),
      ...(r.env ? { envelope: r.env } : {}),
      ...(r.extraEnv ? { extraEnvelopes: r.extraEnv } : {}),
    },
    params: [
      { key: 'copies', label: 'Copies', type: 'range' as const, min: 1, max: 20, step: 1, def: r.copies },
      {
        key: 'distribution',
        label: 'Distribution',
        type: 'select' as const,
        def: 'stack',
        options: [{ value: 'stack', label: 'Stack' }, { value: 'centered', label: 'Centered' }, { value: 'grid', label: 'Grid' }],
      },
      { key: 'offsetX', label: 'Offset X', type: 'range' as const, min: -0.3, max: 0.3, step: 0.005, def: r.ox },
      { key: 'offsetY', label: 'Offset Y', type: 'range' as const, min: -0.3, max: 0.3, step: 0.005, def: r.oy },
      { key: 'scaleStep', label: 'Scale step', type: 'range' as const, min: -0.4, max: 0.6, step: 0.01, def: r.sc },
      { key: 'rotateStep', label: 'Rotate step', type: 'range' as const, min: -45, max: 45, step: 1, def: r.rot },
      { key: 'skewStep', label: 'Skew step', type: 'range' as const, min: -45, max: 45, step: 1, def: 0 },
      { key: 'fadeStep', label: 'Fade', type: 'range' as const, min: 0, max: 0.5, step: 0.02, def: r.fade },
      {
        key: 'mirror',
        label: 'Mirror',
        type: 'select' as const,
        def: 'none',
        options: [{ value: 'none', label: 'None' }, { value: 'alternate', label: 'Alternate' }],
      },
      { key: 'delaySpread', label: 'Delay per copy', type: 'range' as const, min: 0, max: 0.5, step: 0.01, def: r.delay },
      { key: 'flow', label: 'Flow', type: 'range' as const, min: -4, max: 4, step: 0.1, def: r.flow },
      {
        key: 'copyBlend',
        label: 'Copy blend',
        type: 'select' as const,
        def: r.blend,
        options: [{ value: 'normal', label: 'Normal' }, { value: 'add', label: 'Add' }, { value: 'multiply', label: 'Multiply' }, { value: 'screen', label: 'Screen' }],
      },
    ],
  })),

  // 18. Movement (3 exact Swash presets)
  ...[
    {
      id: 'mov-wide-orbit', name: 'Wide orbit', path: 'circle' as const, turns: 0.15, rad: 0.32,
      angle: 0, margin: 0.1, ease: 'linear' as const, oneWay: false, hold: 0,
      extra: [{ key: 'radius', label: 'Radius', type: 'range' as const, min: 0, max: 0.6, step: 0.01, def: 0.32 }],
    },
    {
      id: 'mov-ping-pong', name: 'Ping pong', path: 'bounce' as const, turns: 0.6, rad: 0.35,
      angle: 0, margin: 0.15, ease: 'linear' as const, oneWay: false, hold: 0,
      extra: [
        { key: 'angle', label: 'Angle, °', type: 'range' as const, min: 0, max: 360, step: 1, def: 0 },
        { key: 'margin', label: 'Margin', type: 'range' as const, min: 0, max: 0.45, step: 0.01, def: 0.15 },
      ],
    },
    {
      id: 'mov-s-curve', name: 'S-curve', path: 's-curve' as const, turns: 0.25, rad: 0.2,
      angle: 0, margin: 0.1, ease: 'ease-in-out' as const, oneWay: false, hold: 0,
      extra: [
        { key: 'radius', label: 'Scale', type: 'range' as const, min: 0.02, max: 0.5, step: 0.01, def: 0.2 },
        { key: 'oneWay', label: 'One way', type: 'toggle' as const, def: false },
        { key: 'hold', label: 'Hold at end', type: 'range' as const, min: 0, max: 2, step: 0.05, def: 0, when: (p: Record<string, ParamValue>) => !p.oneWay },
      ],
    },
  ].map((m) => ({
    id: m.id,
    name: m.name,
    category: 'movement' as const,
    movement: { path: m.path, turnsPerSec: m.turns, radius: m.rad, phase: 0, turnAlongPath: false, angle: m.angle, margin: m.margin, ease: m.ease, oneWay: m.oneWay, hold: m.hold },
    params: [
      { key: 'turnsPerSec', label: m.path === 'bounce' ? 'Speed' : 'Turns/s', type: 'range' as const, min: -4, max: 4, step: 0.05, def: m.turns },
      { key: 'phase', label: 'Phase', type: 'range' as const, min: 0, max: 1, step: 0.01, def: 0 },
      ...m.extra,
      { key: 'turnAlongPath', label: 'Turn along path', type: 'toggle' as const, def: false },
    ],
  })),

  // 19. Word cycler (13 exact Swash presets)
  ...(() => {
    const dirOpts = [
      { value: 'up', label: 'Up' },
      { value: 'down', label: 'Down' },
      { value: 'left', label: 'Left' },
      { value: 'right', label: 'Right' },
    ];
    const specs: Array<{
      name: string;
      style: string;
      words: string[];
      hold: number;
      transition: number;
      easing: string;
      extra: TextPresetParamDef[];
    }> = [
      { name: 'Fade titles', style: 'fade', words: ['HELLO', 'WORLD'], hold: 1.2, transition: 0.5, easing: 'ease-in-out', extra: [] },
      {
        name: 'Slide manifesto', style: 'slide', words: ['DESIGN', 'STRATEGY', 'EXECUTION'], hold: 1.1, transition: 0.45, easing: 'ease-in-out',
        extra: [
          { key: 'direction', label: 'Direction', type: 'select', def: 'left', options: dirOpts },
          { key: 'slideDistance', label: 'Distance', type: 'range', min: 0.2, max: 4, step: 0.05, def: 0.45 },
        ],
      },
      {
        name: 'Pop words', style: 'scalePop', words: ['ONE', 'TWO', 'THREE'], hold: 0.8, transition: 0.4, easing: 'ease-out',
        extra: [
          { key: 'scaleFrom', label: 'Scale from', type: 'range', min: 0.1, max: 1, step: 0.05, def: 0.4 },
          { key: 'overshoot', label: 'Overshoot', type: 'range', min: 0, max: 3, step: 0.1, def: 1.4 },
        ],
      },
      {
        name: 'Flip cards', style: 'flip', words: ['YES', 'NO', 'MAYBE'], hold: 1, transition: 0.5, easing: 'ease-in-out',
        extra: [
          { key: 'direction', label: 'Direction', type: 'select', def: 'up', options: dirOpts },
          { key: 'flip3d', label: '3D', type: 'toggle', def: true },
        ],
      },
      { name: 'Zoom punch', style: 'zoom', words: ['FAST', 'LOUD', 'BIG'], hold: 0.7, transition: 0.4, easing: 'ease-out', extra: [] },
      { name: 'Spin in', style: 'spin', words: ['SPIN', 'TURN', 'ROLL'], hold: 0.9, transition: 0.5, easing: 'ease-out', extra: [] },
      { name: 'Shake', style: 'shake', words: ['ALERT', 'WARNING', 'NOISE'], hold: 0.9, transition: 0.5, easing: 'linear', extra: [] },
      {
        name: 'Glitch title', style: 'glitch', words: ['GLITCH', 'ERROR', 'SYSTEM'], hold: 0.9, transition: 0.5, easing: 'linear',
        extra: [
          { key: 'glitchSlice', label: 'Slice', type: 'range', min: 0.02, max: 1, step: 0.02, def: 0.2 },
          { key: 'glitchBands', label: 'Bands', type: 'range', min: 2, max: 30, step: 1, def: 10 },
          { key: 'glitchRgb', label: 'RGB split', type: 'range', min: 0, max: 0.3, step: 0.01, def: 0.06 },
        ],
      },
      {
        name: 'Typewriter loop', style: 'typewriter', words: ['WRITE', 'DELETE', 'REPEAT'], hold: 0.8, transition: 0.4, easing: 'linear',
        extra: [
          { key: 'typeDuration', label: 'Type time', type: 'range', min: 0.05, max: 5, step: 0.05, def: 0.8 },
          { key: 'deleteDuration', label: 'Delete time', type: 'range', min: 0.05, max: 5, step: 0.05, def: 0.45 },
          { key: 'typeAppearance', label: 'Character appearance', type: 'select', def: 'instant', options: [{ value: 'instant', label: 'Instant' }, { value: 'fade', label: 'Fade' }] },
          { key: 'typeCursor', label: 'Cursor', type: 'select', def: 'bar', options: [{ value: 'none', label: 'None' }, { value: 'underscore', label: '_' }, { value: 'bar', label: '|' }, { value: 'block', label: '█' }] },
        ],
      },
      {
        name: 'Masked roll', style: 'maskedRoll', words: ['MAKE IT', 'MOVE FAST', 'STAY SHARP'], hold: 1, transition: 0.8, easing: 'ease-out',
        extra: [
          { key: 'direction', label: 'Direction', type: 'select', def: 'up', options: dirOpts },
          { key: 'unit', label: 'By', type: 'select', def: 'glyph', options: [{ value: 'glyph', label: 'Letters' }, { value: 'word', label: 'Words' }] },
          { key: 'staggerEnabled', label: 'Stagger', type: 'toggle', def: true },
          { key: 'stagger', label: 'Stagger, s', type: 'range', min: 0, max: 0.5, step: 0.01, def: 0.06, when: (p) => (p.staggerEnabled ?? true) !== false },
          { key: 'slideDistance', label: 'Distance', type: 'range', min: 0.2, max: 4, step: 0.05, def: 1.15 },
        ],
      },
      {
        name: 'Focus swap', style: 'focusSwap', words: ['SIGNAL', 'FOCUS', 'CLARITY'], hold: 1, transition: 1.1, easing: 'ease-out',
        extra: [
          { key: 'unit', label: 'By', type: 'select', def: 'glyph', options: [{ value: 'glyph', label: 'Letters' }, { value: 'word', label: 'Words' }] },
          { key: 'staggerEnabled', label: 'Stagger', type: 'toggle', def: true },
          { key: 'stagger', label: 'Stagger, s', type: 'range', min: 0, max: 0.5, step: 0.01, def: 0.05, when: (p) => (p.staggerEnabled ?? true) !== false },
          { key: 'blurAmount', label: 'Blur, px', type: 'range', min: 0, max: 80, step: 1, def: 36 },
        ],
      },
      {
        name: 'Letter cascade', style: 'letterCascade', words: ['BUILD', 'SHIFT', 'CREATE'], hold: 1, transition: 1.3, easing: 'ease-in-out',
        extra: [
          { key: 'direction', label: 'Direction', type: 'select', def: 'up', options: dirOpts },
          { key: 'unit', label: 'By', type: 'select', def: 'glyph', options: [{ value: 'glyph', label: 'Letters' }, { value: 'word', label: 'Words' }] },
          { key: 'staggerEnabled', label: 'Stagger', type: 'toggle', def: true },
          { key: 'stagger', label: 'Stagger, s', type: 'range', min: 0, max: 0.5, step: 0.01, def: 0.15, when: (p) => (p.staggerEnabled ?? true) !== false },
          { key: 'slideDistance', label: 'Distance', type: 'range', min: 0.2, max: 4, step: 0.05, def: 0.95 },
          { key: 'cascadeOverlap', label: 'Overlap', type: 'range', min: 0, max: 1, step: 0.05, def: 0.55 },
        ],
      },
      {
        name: 'Decode words', style: 'scramble', words: ['DECODE', 'SIGNAL', 'ACCESS'], hold: 1, transition: 0.8, easing: 'ease-in-out',
        extra: [
          { key: 'scramblePool', label: 'Charset', type: 'select', def: 'case', options: [{ value: 'case', label: 'Like original' }, { value: 'own', label: 'From text' }, { value: 'alnum', label: 'A-Za-z0-9' }, { value: 'digits', label: '0-9' }, { value: 'symbols', label: 'Symbols' }] },
          { key: 'scrambleRate', label: 'Change rate', type: 'range', min: 1, max: 60, step: 1, def: 20 },
          { key: 'scrambleSettle', label: 'Settle', type: 'select', def: 'sequential', options: [{ value: 'sequential', label: 'Sequential' }, { value: 'random', label: 'Random' }, { value: 'center', label: 'Center' }] },
        ],
      },
    ];
    return specs.map((s) => ({
      id: `cyc-${s.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      name: s.name,
      category: 'cycler' as const,
      textPatch: { cycler: { on: true, preset: s.style, words: s.words, hold: s.hold, transition: s.transition } },
      params: [
        { key: 'wordsText', label: 'Words', type: 'text' as const, def: s.words.join(', '), placeholder: 'HELLO, WORLD' },
        { key: 'hold', label: 'Hold', type: 'range' as const, min: 0.1, max: 20, step: 0.1, def: s.hold },
        ...(s.style !== 'typewriter' ? [{ key: 'transition', label: 'Transition', type: 'range' as const, min: 0, max: 5, step: 0.05, def: s.transition }] : []),
        ...s.extra,
      ],
    }));
  })(),

  // 20. Marquee (2)
  {
    id: 'marq-ticker',
    name: 'Ticker',
    category: 'marquee',
    textPatch: { marquee: 'ticker' },
    params: [
      { key: 'speed', label: 'Speed', type: 'range', min: 0.05, max: 2, step: 0.05, def: 0.3 },
      { key: 'gap', label: 'Gap, em', type: 'range', min: 0.1, max: 2, step: 0.1, def: 0.4 },
    ],
  },
  {
    id: 'marq-credits-roll',
    name: 'Credits roll',
    category: 'marquee',
    textPatch: { marquee: 'credits' },
    params: [
      { key: 'speed', label: 'Speed', type: 'range', min: 0.05, max: 2, step: 0.05, def: 0.55 },
      { key: 'gap', label: 'Gap, em', type: 'range', min: 0.05, max: 2, step: 0.05, def: 0.1 },
    ],
  },
];

export function byTextPresetId(id: string | undefined): TextPresetDef | undefined {
  if (!id) return undefined;
  return TEXT_PRESETS.find(p => p.id === id);
}
