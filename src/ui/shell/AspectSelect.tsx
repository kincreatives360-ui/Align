import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useProject } from '../../state/store';
import type { Aspect } from '../../state/types';
import { ChevronIcon } from '../icons/ChevronIcon';

/** Every frame shape the canvas can take. */
export const ASPECTS: Aspect[] = [
  '16:9',
  '9:16',
  '1:1',
  '4:5',
  '5:4',
  '4:3',
  '3:4',
  '21:9',
  '2:3',
];

export function AspectSelect() {
  const aspect = useProject(s => s.state.frame.aspect);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ left: number; top: number }>({ left: 0, top: 0 });
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (btnRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const toggle = () => {
    if (!open && btnRef.current) {
      const r = btnRef.current.getBoundingClientRect();
      setPos({ left: r.left, top: r.bottom + 6 });
    }
    setOpen(o => !o);
  };

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        className={`sel sel-btn sel-compact${open ? ' open' : ''}`}
        title="Frame size"
        aria-label="Frame size"
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={toggle}
      >
        <span className="sel-label">{aspect}</span>
        <ChevronIcon />
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            className="sel-menu"
            role="listbox"
            aria-label="Frame size"
            style={{ position: 'fixed', left: pos.left, top: pos.top, minWidth: 88, zIndex: 10050 }}
          >
            {ASPECTS.map(a => {
              const selected = a === aspect;
              return (
                <button
                  key={a}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  className={`sel-opt${selected ? ' on' : ''}`}
                  onClick={() => {
                    useProject.getState().set('frame.aspect', a);
                    useProject.getState().commit();
                    setOpen(false);
                  }}
                >
                  <span>{a}</span>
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
