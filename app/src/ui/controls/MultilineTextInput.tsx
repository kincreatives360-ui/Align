import { Row } from './Row';
import type { TextControl } from '../../state/controls';

interface Props {
  def: TextControl;
  value: string;
  onChange: (value: string) => void;
  onCommit: () => void;
}

export function MultilineTextInput({ def, value, onChange, onCommit }: Props) {
  return (
    <Row label={def.label} hint={def.hint}>
      <textarea
        className="txt txt-multiline"
        aria-label={def.label}
        placeholder={def.placeholder}
        value={value}
        rows={3}
        onChange={e => onChange(e.target.value)}
        onBlur={onCommit}
      />
    </Row>
  );
}
