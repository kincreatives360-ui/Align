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
    selector: 'once', split: 'letters', easing: 'ease-out', amount: 0.55, invert: true,
    extraAnimators: [{ type: 'fade', selector: 'once', split: 'letters', easing: 'ease-out', amount: 1, invert: true }],
    extraParams: [{ key: 'direction', label: 'Direction', type: 'select', def: 'up', options: [{ value: 'up', label: 'Up' }, { value: 'down', label: 'Down' }, { value: 'left', label: 'Left' }, { value: 'right', label: 'Right' }] }],
  }),
  makeAnim('enter-spin-in', 'Spin in', 'enter', 'rotate', { selector: 'once', split: 'letters', easing: 'ease-out', amount: 0.65, extraAnimators: [{ type: 'scale', selector: 'once', split: 'letters', amount: 0.65 }, { type: 'fade', selector: 'once', split: 'letters', amount: 1, invert: true }] }),
  makeAnim('enter-wipe-in', 'Wipe in', 'enter', 'mask', { selector: 'once', split: 'letters', easing: 'ease-in', amount: 1, extraParams: [{ key: 'direction', label: 'Mask direction', type: 'select', def: 'left', options: [{ value: 'left', label: 'Left' }, { value: 'right', label: 'Right' }, { value: 'up', label: 'Up' }, { value: 'down', label: 'Down' }] }] }),
  makeAnim('enter-circle-reveal', 'Circle reveal', 'enter', 'mask', { selector: 'once', split: 'letters', easing: 'linear', amount: 1 }),
  makeAnim('enter-elastic-pop', 'Elastic pop', 'enter', 'proportions', { selector: 'once', split: 'letters', easing: 'back-out', amount: 1, invert: true, extraAnimators: [{ type: 'fade', selector: 'once', split: 'letters', amount: 1, invert: true }] }),
  makeAnim('enter-scatter-resolve', 'Scatter resolve', 'enter', 'scatter', { selector: 'once', split: 'letters', easing: 'ease-out', amount: 0.42, invert: true }),
  makeAnim('enter-masked-reveal', 'Masked reveal', 'enter', 'move', { selector: 'once', split: 'words', easing: 'ease-out', amount: 1.1, invert: true }),
  makeAnim('enter-blur-in', 'Blur in', 'enter', 'blur', { selector: 'once', split: 'letters', easing: 'ease-out', amount: 1, invert: true }),
  makeAnim('enter-3d-flip-in', '3D flip in', 'enter', 'flip-x', { selector: 'once', split: 'letters', easing: 'ease-out', amount: 0.5, invert: true }),
  makeAnim('enter-typewriter', 'Typewriter', 'enter', 'typewriter', { selector: 'once', split: 'letters', easing: 'linear', amount: 1 }),
  makeAnim('enter-decode', 'Decode', 'enter', 'scramble', { selector: 'once', split: 'letters', easing: 'linear', amount: 1 }),
  makeAnim('enter-fade-in', 'Fade in', 'enter', 'fade', { selector: 'once', split: 'letters', easing: 'ease-out', amount: 1, invert: true }),
  makeAnim('enter-tracking-spread', 'Tracking spread', 'enter', 'tracking', { selector: 'once', split: 'words', easing: 'ease-out', amount: 0.28, invert: true }),
  makeAnim('enter-zoom-in', 'Zoom in', 'enter', 'proportions', { selector: 'once', split: 'words', easing: 'ease-in-out', amount: 1.5, invert: true }),
  makeAnim('enter-focus-in', 'Focus in', 'enter', 'blur', { selector: 'once', split: 'letters', easing: 'ease-out', amount: 1.5, invert: true }),
  makeAnim('enter-roll', 'Roll', 'enter', 'roll', { selector: 'once', split: 'letters', easing: 'ease-out', amount: 1 }),
  makeAnim('enter-bar-reveal', 'Bar reveal', 'enter', 'bar', { selector: 'once', split: 'whole', easing: 'ease-in-out', amount: 1 }),
  makeAnim('enter-decode-appear', 'Decode appear', 'enter', 'scramble', { selector: 'once', split: 'letters', easing: 'linear', amount: 1 }),
  makeAnim('enter-symbols-decode', 'Symbols decode', 'enter', 'scramble', { selector: 'once', split: 'letters', easing: 'linear', amount: 1 }),
  makeAnim('enter-typewriter-fill', 'Typewriter fill', 'enter', 'typewriter', { selector: 'once', split: 'letters', easing: 'linear', amount: 1 }),
  makeAnim('enter-typewriter-glow', 'Typewriter glow', 'enter', 'glow', { selector: 'once', split: 'letters', easing: 'ease-in', amount: 1.5 }),
  makeAnim('enter-slide-echo', 'Slide echo', 'enter', 'move', { selector: 'once', split: 'letters', easing: 'ease-out', amount: 1.2, invert: true, extraAnimators: [{ type: 'echo', selector: 'once', split: 'letters', amount: 0.7 }] }),
  makeAnim('enter-neon-slide-echo', 'Neon slide echo', 'enter', 'echo', { selector: 'once', split: 'letters', easing: 'ease-out', amount: 1.2, invert: true }),
  makeAnim('enter-draw-on', 'Draw on', 'enter', 'draw', { selector: 'once', split: 'letters', easing: 'ease-in-out', amount: 1 }),
  makeAnim('enter-draw-on-flat', 'Draw on flat', 'enter', 'draw', { selector: 'once', split: 'letters', easing: 'ease-in-out', amount: 1 }),
  makeAnim('enter-outline-in', 'Outline in', 'enter', 'fade', { selector: 'once', split: 'letters', easing: 'expo-out', amount: 1 }),
  makeAnim('enter-tilt-blur-in', 'Tilt blur in', 'enter', 'blur', { selector: 'once', split: 'letters', easing: 'ease-out', amount: 1, invert: true }),
  makeAnim('enter-squash-blur-in', 'Squash blur in', 'enter', 'proportions', { selector: 'once', split: 'letters', easing: 'ease-out', amount: 0.8, invert: true }),
  makeAnim('enter-tumble-in', 'Tumble in', 'enter', 'rotate', { selector: 'once', split: 'letters', easing: 'ease-out', amount: 1, invert: true }),
  makeAnim('enter-snap-in', 'Snap in', 'enter', 'scale', { selector: 'once', split: 'letters', easing: 'back-out', amount: 0.6, invert: true }),
  makeAnim('enter-boil-settle', 'Boil settle', 'enter', 'boil', { selector: 'once', split: 'letters', easing: 'ease-out', amount: 0.5, invert: true }),
  makeAnim('enter-explode-in', 'Explode in', 'enter', 'radial', { selector: 'once', split: 'letters', easing: 'cubic-out', amount: 1.5, invert: true }),
  makeAnim('enter-implode-in', 'Implode in', 'enter', 'radial', { selector: 'once', split: 'letters', easing: 'cubic-out', amount: 1.2, invert: true }),
  makeAnim('enter-vortex-in', 'Vortex in', 'enter', 'radial', { selector: 'once', split: 'letters', easing: 'quart-out', amount: 1.4, invert: true }),
  makeAnim('enter-split-in', 'Split in', 'enter', 'split', { selector: 'once', split: 'letters', easing: 'cubic-out', amount: 1.5, invert: true }),
  makeAnim('enter-slice-in', 'Slice in', 'enter', 'split', { selector: 'once', split: 'letters', easing: 'cubic-out', amount: 1.2, invert: true }),
  makeAnim('enter-drop-in', 'Drop in', 'enter', 'move', { selector: 'once', split: 'letters', easing: 'bounce-out', amount: 1.8, invert: true }),

  // 10. Exit (23 exact Swash presets)
  makeAnim('exit-spin-out', 'Spin out', 'exit', 'rotate', { selector: 'once', split: 'letters', easing: 'ease-in', amount: 0.65 }),
  makeAnim('exit-iris-out', 'Iris out', 'exit', 'mask', { selector: 'once', split: 'letters', easing: 'linear', amount: 1, invert: true }),
  makeAnim('exit-slide-out', 'Slide out', 'exit', 'move', { selector: 'once', split: 'letters', easing: 'ease-in', amount: 0.45, extraParams: [{ key: 'direction', label: 'Direction', type: 'select', def: 'up', options: [{ value: 'up', label: 'Up' }, { value: 'down', label: 'Down' }, { value: 'left', label: 'Left' }, { value: 'right', label: 'Right' }] }] }),
  makeAnim('exit-elastic-shrink', 'Elastic shrink', 'exit', 'proportions', { selector: 'once', split: 'letters', easing: 'back-out', amount: 1 }),
  makeAnim('exit-scatter-disperse', 'Scatter disperse', 'exit', 'scatter', { selector: 'once', split: 'letters', easing: 'ease-in', amount: 0.6 }),
  makeAnim('exit-masked-hide', 'Masked hide', 'exit', 'move', { selector: 'once', split: 'words', easing: 'ease-in', amount: 1 }),
  makeAnim('exit-blur-out', 'Blur out', 'exit', 'blur', { selector: 'once', split: 'letters', easing: 'ease-in', amount: 1 }),
  makeAnim('exit-typewriter-delete', 'Typewriter delete', 'exit', 'typewriter', { selector: 'once', split: 'letters', easing: 'linear', amount: 1 }),
  makeAnim('exit-fade-out', 'Fade out', 'exit', 'fade', { selector: 'once', split: 'letters', easing: 'ease-in', amount: 1 }),
  makeAnim('exit-tracking-collapse', 'Tracking collapse', 'exit', 'tracking', { selector: 'once', split: 'words', easing: 'ease-in', amount: 0.3 }),
  makeAnim('exit-zoom-out', 'Zoom out', 'exit', 'proportions', { selector: 'once', split: 'words', easing: 'ease-in-out', amount: 1.4 }),
  makeAnim('exit-focus-out', 'Focus out', 'exit', 'blur', { selector: 'once', split: 'letters', easing: 'ease-in', amount: 1.5 }),
  makeAnim('exit-roll-out', 'Roll out', 'exit', 'roll', { selector: 'once', split: 'letters', easing: 'ease-in', amount: 1 }),
  makeAnim('exit-bar-hide', 'Bar hide', 'exit', 'bar', { selector: 'once', split: 'whole', easing: 'ease-in-out', amount: 1 }),
  makeAnim('exit-draw-off', 'Draw off', 'exit', 'draw', { selector: 'once', split: 'letters', easing: 'ease-in-out', amount: 1 }),
  makeAnim('exit-outline-out', 'Outline out', 'exit', 'fade', { selector: 'once', split: 'letters', easing: 'ease-in', amount: 1 }),
  makeAnim('exit-vortex-out', 'Vortex out', 'exit', 'radial', { selector: 'once', split: 'letters', easing: 'ease-in', amount: 1.4 }),
  makeAnim('exit-split-out', 'Split out', 'exit', 'split', { selector: 'once', split: 'letters', easing: 'cubic-out', amount: 1.2 }),
  makeAnim('exit-split-open', 'Split open', 'exit', 'split', { selector: 'once', split: 'letters', easing: 'ease-in', amount: 0.8 }),
  makeAnim('exit-tilt-blur-out', 'Tilt blur out', 'exit', 'blur', { selector: 'once', split: 'letters', easing: 'ease-in', amount: 1 }),
  makeAnim('exit-squash-blur-out', 'Squash blur out', 'exit', 'proportions', { selector: 'once', split: 'letters', easing: 'ease-in', amount: 0.8 }),
  makeAnim('exit-tumble-out', 'Tumble out', 'exit', 'rotate', { selector: 'once', split: 'letters', easing: 'ease-in', amount: 1 }),
  makeAnim('exit-snap-out', 'Snap out', 'exit', 'scale', { selector: 'once', split: 'letters', easing: 'ease-in', amount: 0.8 }),

  // 11. Selection (15)
  ...([
    ['sel-frame-select', 'Frame select', 'frame-select', '#0d73ff'],
    ['sel-phone-select', 'Phone select', 'phone-select', '#0d73ff'],
    ['sel-marker', 'Marker', 'marker', '#ffe14d'],
    ['sel-corners-select', 'Corners select', 'corners-select', '#0d73ff'],
    ['sel-marching-ants', 'Marching ants', 'marching-ants', '#ffffff'],
    ['sel-invert-select', 'Invert select', 'invert-select', '#111111'],
    ['sel-transform-select', 'Transform select', 'transform-select', '#690dff'],
    ['sel-caret-select', 'Caret select', 'caret-select', '#0a84ff'],
    ['sel-circle-it', 'Circle it', 'circle-it', '#ff4b3e'],
    ['sel-hand-underline', 'Hand underline', 'hand-underline', '#ff4b3e'],
    ['sel-scribble-out', 'Scribble out', 'scribble-out', '#ff4b3e'],
    ['sel-hand-box', 'Hand box', 'hand-box', '#ff4b3e'],
    ['sel-brackets', 'Brackets', 'brackets', '#ffffff'],
    ['sel-spotlight', 'Spotlight', 'spotlight', '#ffffff'],
    ['sel-vector-scan', 'Vector scan', 'vector-scan', '#0d73ff'],
  ] as const).map(([id, name, selType, col]) => ({
    id,
    name,
    category: 'selection' as const,
    textPatch: { selection: { type: selType, color: col, thickness: 2.5, progress: 1 } },
    params: [
      { ...BY_PARAM, def: 'words' },
      { key: 'color', label: 'Color', type: 'color' as const, def: col },
      { key: 'thickness', label: 'Line', type: 'range' as const, min: 1, max: 8, step: 0.5, def: 2.5 },
      { key: 'padX', label: 'Pad X', type: 'range' as const, min: 0, max: 0.5, step: 0.02, def: 0.12 },
      { key: 'padY', label: 'Pad Y', type: 'range' as const, min: 0, max: 0.5, step: 0.02, def: 0.1 },
    ],
  })),

  // 12. 3D (22)
  ...[
    'Ring tilt', 'Sphere axis', 'Cylinder', 'Twin rings', 'Helix', 'Text tunnel',
    'Möbius', 'Twisted bar', 'Bricks', 'Torus', 'Hole', 'Banner', 'A Twist',
    'Next Wave', 'Cloth', 'Ribbon', 'Terrace', 'Tangle', 'Poster', 'Belt', 'Tiles', 'Room',
  ].map(name => {
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const shape3dType = slug.includes('ring') ? 'ring' : slug.includes('sphere') ? 'sphere' : slug.includes('helix') ? 'helix' : slug.includes('cube') ? 'cube' : slug.includes('sheet') || slug.includes('poster') ? 'sheet' : 'ring';
    return {
      id: `3d-${slug}`,
      name,
      category: '3d' as const,
      textPatch: { shape3d: { type: shape3dType as never, tiltX: 18, tiltY: 0, speed: 0.22, depthTint: 0.65 } },
      params: [
        { key: 'repeats', label: 'Repeats (0=auto)', type: 'range' as const, min: 0, max: 16, step: 1, def: 8 },
        { key: 'speed', label: 'Speed', type: 'range' as const, min: 0, max: 2, step: 0.05, def: 0.22 },
        { key: 'tiltX', label: 'Tilt X', type: 'range' as const, min: -90, max: 90, step: 1, def: 18 },
        { key: 'perspective', label: 'Perspective', type: 'range' as const, min: 0.1, max: 1.5, step: 0.05, def: 0.82 },
        { key: 'depthTint', label: 'Depth tint', type: 'range' as const, min: 0, max: 1, step: 0.05, def: 0.65 },
      ],
    };
  }),

  // 13. Path (5)
  ...([
    ['path-wave', 'Wave', 'wave', 0.08, 1.5],
    ['path-serpentine', 'Serpentine', 'serpentine', 0.1, 1.2],
    ['path-frame', 'Frame', 'frame', 0.08, 1],
    ['path-arc', 'Arc', 'arc', 0.12, 1],
    ['path-custom', 'Custom', 'wave', 0.1, 1.8],
  ] as const).map(([id, name, pathType, amp, freq]) => ({
    id,
    name,
    category: 'path' as const,
    textPatch: { path: { type: pathType, amplitude: amp, frequency: freq, offset: 0 } },
    params: [
      { key: 'speed', label: 'Speed', type: 'range' as const, min: 0, max: 2, step: 0.05, def: 0.25 },
      { key: 'amplitude', label: 'Amplitude, em', type: 'range' as const, min: 0, max: 0.3, step: 0.01, def: amp },
      { key: 'frequency', label: 'Wavelength', type: 'range' as const, min: 0.2, max: 4, step: 0.1, def: freq },
      { key: 'lettersMode', label: 'Letters', type: 'select' as const, def: 'bend', options: [{ value: 'bend', label: 'Bend' }, { value: 'rotate', label: 'Rotate' }] },
    ],
  })),

  // 14. Deform (8)
  ...([
    ['deform-flag', 'Flag', 'flag', 0.4, 1],
    ['deform-arc', 'Arc', 'arc', 0.5, 1],
    ['deform-wedge', 'Wedge', 'wedge', 0.7, 1],
    ['deform-barrel', 'Barrel', 'barrel', 0.55, 1],
    ['deform-drip-row', 'Drip row', 'drip', 0.6, 1],
    ['deform-arch', 'Arch', 'arch', 0.5, 1],
    ['deform-vertical-barrel', 'Vertical barrel', 'barrel', 0.6, 1],
    ['deform-shear', 'Shear', 'shear', 0.45, 1],
  ] as const).map(([id, name, deformType, amt, spd]) => ({
    id,
    name,
    category: 'deform' as const,
    textPatch: { deform: { type: deformType, amount: amt, speed: spd } },
    params: [
      { key: 'amount', label: 'Strength', type: 'range' as const, min: 0, max: 1.5, step: 0.05, def: amt },
      { key: 'speed', label: 'Speed', type: 'range' as const, min: 0, max: 3, step: 0.05, def: spd },
    ],
  })),

  // 15. Pixel assemble (5)
  ...([
    ['px-assemble', 'Pixel assemble', 24],
    ['px-dust', 'Pixel dust', 7],
    ['px-led-board', 'LED board', 15],
    ['px-swarm', 'Pixel swarm', 29],
    ['px-scatter-out', 'Pixel scatter out', 8],
  ] as const).map(([id, name, pxSize]) =>
    makeAnim(id, name, 'pixel-assemble', 'pixel-assemble', {
      selector: 'once', split: 'letters', easing: 'ease-out', amount: 1,
      extraParams: [
        { key: 'pixelSize', label: 'Pixel size, px', type: 'range', min: 4, max: 40, step: 1, def: pxSize },
        { key: 'shape', label: 'Shape', type: 'select', def: 'square', options: [{ value: 'square', label: 'Square' }, { value: 'dot', label: 'Dot' }] },
      ],
    }),
  ),

  // 16. Transitions (19)
  ...[
    'Dissolve', 'Wipe', 'Pixel', 'Pixel wipe', 'Luma reveal', 'Blink', 'Iris', 'Grid',
    'Halftone', 'RGB split', 'Glitch slices', 'Glitch jitter', 'Tiles', 'Stretch in',
    'Burn', 'Glow dots', 'Glow blocks', 'Morph', 'Pixel sort',
  ].map(name =>
    makeAnim(`tr-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, name, 'transitions', 'mask', {
      selector: 'once', split: 'letters', easing: 'ease-in-out', amount: 1,
      extraParams: [
        { key: 'duration', label: 'Duration, s', type: 'range', min: 0.2, max: 3, step: 0.1, def: 0.8 },
        { key: 'softness', label: 'Softness', type: 'range', min: 0, max: 1, step: 0.05, def: 0.2 },
      ],
    }),
  ),

  // 17. Repeater (9)
  ...([
    ['rep-ghost-trail', 'Ghost trail', 4, 0, 0, 0, 0, 0.2, undefined],
    ['rep-motion-echo', 'Motion echo', 3, 0.04, 0, 0, 0, 0.2, undefined],
    ['rep-rgb-split', 'RGB split', 2, 0.018, 0.01, 0, 0, 0.08, ['#ff2b2b', '#2b6bff']],
    ['rep-accordion', 'Accordion', 5, 0.06, 0, 0, 0, 0.04, undefined],
    ['rep-unfold', 'Unfold', 5, 0, -0.06, 0, 0, 0.12, undefined],
    ['rep-conveyor', 'Conveyor', 6, 0, -0.075, 0, 0, 0.12, undefined],
    ['rep-tunnel', 'Tunnel', 6, 0, 0, 0.14, 0, 0.14, undefined],
    ['rep-breathe', 'Breathe', 5, 0.015, 0.015, 0.1, 8, 0.14, undefined],
    ['rep-spread-fan', 'Spread fan', 7, 0.055, 0.015, 0, 6, 0.12, undefined],
  ] as const).map(([id, name, copies, ox, oy, scStep, rotStep, fade, cols]) => ({
    id,
    name,
    category: 'repeater' as const,
    repeater: {
      on: true,
      copies,
      distribution: 'stack' as const,
      offsetX: ox,
      offsetY: oy,
      scaleStep: scStep,
      rotateStep: rotStep,
      skewStep: 0,
      fadeStep: fade,
      delaySpread: 0.12,
      mirror: 'none' as const,
      ...(cols ? { copyColors: [...cols] } : {}),
    },
    params: [
      { key: 'copies', label: 'Copies', type: 'range' as const, min: 2, max: 16, step: 1, def: copies },
      { key: 'offsetX', label: 'Offset X', type: 'range' as const, min: -0.2, max: 0.2, step: 0.005, def: ox },
      { key: 'offsetY', label: 'Offset Y', type: 'range' as const, min: -0.2, max: 0.2, step: 0.005, def: oy },
      { key: 'fadeStep', label: 'Fade', type: 'range' as const, min: 0, max: 0.5, step: 0.02, def: fade },
      { key: 'delaySpread', label: 'Delay per copy', type: 'range' as const, min: 0, max: 0.5, step: 0.02, def: 0.12 },
    ],
  })),

  // 18. Movement (3)
  ...([
    ['mov-wide-orbit', 'Wide orbit', 'circle', 0.15, 0.32],
    ['mov-ping-pong', 'Ping pong', 'bounce', 0.6, 0.15],
    ['mov-s-curve', 'S-curve', 's-curve', 0.25, 0.2],
  ] as const).map(([id, name, path, turns, rad]) => ({
    id,
    name,
    category: 'movement' as const,
    movement: { path, turnsPerSec: turns, radius: rad, phase: 0, turnAlongPath: false },
    params: [
      { key: 'turnsPerSec', label: 'Turns/s', type: 'range' as const, min: 0.05, max: 2, step: 0.05, def: turns },
      { key: 'radius', label: 'Radius', type: 'range' as const, min: 0.02, max: 0.5, step: 0.01, def: rad },
      { key: 'turnAlongPath', label: 'Turn along path', type: 'toggle' as const, def: false },
    ],
  })),

  // 19. Cycler (13)
  ...[
    'Fade titles', 'Slide manifesto', 'Pop words', 'Flip cards', 'Zoom punch',
    'Spin in', 'Shake', 'Glitch title', 'Typewriter loop', 'Masked roll',
    'Focus swap', 'Letter cascade', 'Decode words',
  ].map(name => ({
    id: `cyc-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    name,
    category: 'cycler' as const,
    textPatch: { cycler: { on: true, preset: name.toLowerCase().replace(/\s+/g, '-'), words: ['HELLO', 'WORLD'], hold: 1.1, transition: 0.45 } },
    params: [
      { key: 'hold', label: 'Hold', type: 'range' as const, min: 0.2, max: 4, step: 0.1, def: 1.1 },
      { key: 'transition', label: 'Transition', type: 'range' as const, min: 0.1, max: 2, step: 0.05, def: 0.45 },
    ],
  })),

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
