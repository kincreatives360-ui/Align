import { Row } from './Row';
import type { ToggleControl } from '../../state/controls';

interface SwitchProps {
  checked: boolean;
  label: string;
  disabled?: boolean;
  onChange: (next: boolean) => void;
}

/** Single shared switch primitive used across Section headers, Rows, and panels. */
export function Switch({ checked, label, disabled = false, onChange }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={`tg${checked ? ' on' : ''}`}
      disabled={disabled}
      onClick={e => {
        e.stopPropagation();
        onChange(!checked);
      }}
    />
  );
}

interface Props {
  def: ToggleControl;
  value: boolean;
  onChange: (value: boolean) => void;
  onCommit: () => void;
}

export function Toggle({ def, value, onChange, onCommit }: Props) {
  return (
    <Row label={def.label} hint={def.hint}>
      <div className="spacer" />
      <Switch
        checked={value}
        label={def.label}
        onChange={next => {
          onChange(next);
          onCommit();
        }}
      />
    </Row>
  );
}
