import type { ControlDef } from '../state/controls';

export interface ReferenceRangeControl {
  key: string;
  label: string;
  type: 'range';
  min: number;
  max: number;
  step: number;
  def: number;
  unit?: string;
  hint?: string;
  off?: boolean;
  auto?: boolean;
  percent?: boolean;
}

export interface ReferenceSegmentControl {
  key: string;
  label: string;
  type: 'seg';
  options: Record<string, string>;
  def: string;
  hint?: string;
}

export interface ReferenceSelectControl {
  key: string;
  label: string;
  type: 'select';
  options: Record<string, string>;
  def: string;
  hint?: string;
}

export interface ReferenceToggleControl {
  key: string;
  label: string;
  type: 'toggle';
  def: boolean;
  hint?: string;
}

export interface ReferenceGroupMarker {
  group: string;
}

export type ReferenceControl =
  | ReferenceRangeControl
  | ReferenceSegmentControl
  | ReferenceSelectControl
  | ReferenceToggleControl
  | ReferenceGroupMarker;

/** Convert the archived template schema to the app's typed control schema. */
export function adaptReferenceControls(controls: ReferenceControl[]): ControlDef[] {
  return controls.map(control => {
    if ('group' in control) {
      return { type: 'header', label: control.group };
    }

    if (control.type === 'toggle') {
      return {
        type: 'toggle',
        path: `params.${control.key}`,
        label: control.label,
        def: control.def,
        ...(control.hint === undefined ? {} : { hint: control.hint }),
      };
    }

    if (control.type === 'seg' || control.type === 'select') {
      return {
        type: control.type === 'seg' ? 'segment' : 'select',
        path: `params.${control.key}`,
        label: control.label,
        options: Object.entries(control.options).map(([value, label]) => ({ value, label })),
        def: control.def,
        ...(control.hint === undefined ? {} : { hint: control.hint }),
      };
    }

    const bounded = control.percent || /opacity|alpha|fade|transparen/i.test(`${control.key} ${control.label}`);
    const count = /^(count|cards?|columns?|cols?|rows?|steps?)$/i.test(control.key);
    const span = Math.max(control.max - control.min, Math.abs(control.def) * 0.5, 1);
    const min = bounded ? 0 : count ? Math.max(1, Math.min(control.min, control.def)) : control.min >= 0 ? 0 : Math.min(control.min, control.def - span * 2);
    const max = bounded ? 1 : count ? Math.max(100, control.max * 4) : Math.max(control.max, control.def + span * 2, control.min >= 0 ? control.max * 3 : control.max);

    return {
      type: 'range',
      path: `params.${control.key}`,
      label: control.label,
      min,
      max,
      step: control.step,
      def: control.def,
      ...(control.unit === undefined ? {} : { unit: control.unit }),
      ...(control.percent ? { format: 'percent' as const } : {}),
      ...(control.off ? { zeroLabel: 'off' } : control.auto ? { zeroLabel: 'auto' } : {}),
      ...(control.hint === undefined ? {} : { hint: control.hint }),
    };
  });
}
