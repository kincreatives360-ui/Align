import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Row } from './Row';
import type { SelectControl } from '../../state/controls';
import { ChevronIcon } from '../icons/ChevronIcon';

interface Props {
  def: SelectControl;
  value: string;
  onChange: (value: string) => void;
  onCommit: () => void;
  disabled?: boolean;
  compact?: boolean;
  title?: string;
}

/**
 * Custom app-styled dropdown matching Align's theme tokens (--panel, --line,
 * --shadow, --hover, --accent), with full keyboard and screen-reader support.
 */
export function Select({ def, value, onChange, onCommit, disabled = false, compact = false, title }: Props) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ left: number; top: number; width: number }>({ left: 0, top: 0, width: 160 });
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const current = def.options.find(o => o.value === String(value)) ?? def.options[0];

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (btnRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        btnRef.current?.focus();
      }
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const toggleOpen = () => {
    if (disabled) return;
    if (!open && btnRef.current) {
      const rect = btnRef.current.getBoundingClientRect();
      const estH = Math.min(240, def.options.length * 30 + 10);
      const top = rect.bottom + 4 + estH <= window.innerHeight - 8
        ? rect.bottom + 4
        : Math.max(8, rect.top - estH - 4);
      setPos({
        left: Math.max(8, Math.min(rect.left, window.innerWidth - Math.max(rect.width, 130) - 8)),
        top,
        width: Math.max(rect.width, 120),
      });
    }
    setOpen(o => !o);
  };

  const btn = (
    <button
      ref={btnRef}
      type="button"
      className={`sel sel-btn${compact ? ' sel-compact' : ''}${open ? ' open' : ''}`}
      role="combobox"
      title={title}
      aria-label={def.label}
      aria-expanded={open}
      aria-haspopup="listbox"
      disabled={disabled}
      onClick={toggleOpen}
    >
      <span className="sel-label">{current?.label ?? String(value)}</span>
      <ChevronIcon />
    </button>
  );

  return (
    <>
      {compact ? btn : <Row label={def.label} hint={def.hint}>{btn}</Row>}

      {open &&
        createPortal(
          <div
            ref={menuRef}
            className="sel-menu"
            role="listbox"
            aria-label={def.label}
            data-cp-ignore="true"
            style={{ position: 'fixed', left: pos.left, top: pos.top, minWidth: pos.width, zIndex: 10050 }}
          >
            {def.options.map(opt => {
              const selected = opt.value === String(value);
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  className={`sel-opt${selected ? ' on' : ''}`}
                  onClick={() => {
                    onChange(opt.value);
                    onCommit();
                    setOpen(false);
                    btnRef.current?.focus();
                  }}
                >
                  <span>{opt.label}</span>
                  {selected && <span className="sel-dot" aria-hidden="true" />}
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </>
  );
}
