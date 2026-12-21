import { Row } from './Row';
import type { ColorControl } from '../../state/controls';
import { useUi } from '../../state/uiStore';
import { ColorPickerTrigger } from './color-picker';
import { PlusIcon } from '../icons/PlusIcon';

interface Props {
  def: ColorControl;
  value: string;
  /** Live update while the picker moves. */
  onChange: (value: string) => void;
  /** One pick is one undo step. */
  onCommit: () => void;
}

const HEX = /^#[0-9a-f]{6}$/i;

/** Custom HSV colour picker trigger + hex field + saved palette swatches. */
export function ColorInput({ def, value, onChange, onCommit }: Props) {
  const customPalette = useUi(s => s.customPalette);
  const addPaletteColor = useUi(s => s.addPaletteColor);
  const removePaletteColor = useUi(s => s.removePaletteColor);
  const safeHex = HEX.test(value) ? value : '#000000';

  return (
    <Row label={def.label} hint={def.hint}>
      <div className="col-stack">
        <div className="col">
          <ColorPickerTrigger
            value={safeHex}
            swatches={customPalette}
            title={`Pick ${def.label} colour`}
            onChangeSolid={onChange}
            onCommit={onCommit}
          />
          <input
            className="txt"
            aria-label={`${def.label} hex`}
            value={value}
            spellCheck={false}
            onChange={e => onChange(e.target.value)}
            onBlur={() => {
              if (HEX.test(value)) onCommit();
            }}
            onKeyDown={e => {
              if (e.key === 'Enter') e.currentTarget.blur();
            }}
          />
        </div>
        <div className="cp-mini-pal">
          {customPalette.map(hex => (
            <button
              key={hex}
              type="button"
              className={`cp-mini-dot${safeHex.toLowerCase() === hex.toLowerCase() ? ' on' : ''}`}
              style={{ background: hex }}
              title={`${hex} (click to apply · right-click to remove)`}
              aria-label={`Apply saved colour ${hex}`}
              onClick={() => {
                onChange(hex);
                onCommit();
              }}
              onContextMenu={e => {
                e.preventDefault();
                removePaletteColor(hex);
              }}
            />
          ))}
          <button
            type="button"
            className="cp-mini-add"
            title={`Save ${safeHex} to palette`}
            aria-label={`Save ${safeHex} to palette`}
            onClick={() => addPaletteColor(safeHex)}
          >
            <PlusIcon />
          </button>
        </div>
      </div>
    </Row>
  );
}
