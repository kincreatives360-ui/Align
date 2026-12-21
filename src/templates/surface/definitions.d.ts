import type { ComponentDefinition } from './quintComponent';

export const BRAND: { dark: string; offwhite: string; orange: string; blue: string };
export const CARD_FILLS: string[];
export const BG_MODES: Record<'dark' | 'light' | 'grey' | 'blue', string>;
export const FRAME_ASPECTS: ReadonlyArray<readonly [string, number]>;
export const MASTER: {
  primary: [number, number, number, number];
  secondary: [number, number, number, number];
};
export const TONE_PRESETS: Record<string, [number, number]>;
export const ASPECTS: Record<string, number>;
export const BINDINGS: { easing: string; timing: string; tone: string };
export const DEFS: Record<string, ComponentDefinition>;
export const PRISTINE: Record<string, ComponentDefinition>;
export const PRESETS: ReadonlyArray<readonly [string, string]>;
export const COVER_SLOTS: Record<
  'horizontal' | 'vertical',
  Array<{ name: string; pos: [number, number, number]; scale: number }>
>;
export const COVER_ORDER: Record<'horizontal' | 'vertical', string[]>;
export const PARAM_FIELD: Record<string, string>;
export const VARIANTS: Record<string, Array<[string, Record<string, unknown>]>>;
export const TPL_FILES: Record<string, Array<[string, string] | [string, string, number]>>;
export const FAMILY_META: Record<string, { description: string; isNew?: boolean }>;
export function clone<T>(x: T): T;
