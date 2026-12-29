import { useEffect, useRef } from 'react';
import { useModal } from '../../state/modalStore';
import { ShortcutsModal } from './ShortcutsModal';
import { ConfirmModal } from './ConfirmModal';

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Renders whichever dialog is open with focus management, keyboard trapping,
 * and Escape/backdrop dismissal.
 */
export function ModalHost() {
  const which = useModal(s => s.modal);
  const close = () => useModal.getState().close();
  const isBoxModal = which === 'shortcuts' || which === 'confirm';
  const boxRef = useRef<HTMLDivElement>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isBoxModal) return;
    prevFocusRef.current = document.activeElement as HTMLElement | null;
    const box = boxRef.current;
    const focusables = box ? Array.from(box.querySelectorAll<HTMLElement>(FOCUSABLE)) : [];
    (focusables[0] ?? box)?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        useModal.getState().close();
        return;
      }
      if (e.key !== 'Tab' || !box) return;
      const items = Array.from(box.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) {
        e.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || !box.contains(document.activeElement))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      prevFocusRef.current?.focus();
    };
  }, [isBoxModal, which]);

  if (!isBoxModal) return null;

  return (
    <div
      className="modal on"
      id="modal"
      role="presentation"
      onPointerDown={e => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        ref={boxRef}
        className="box"
        id="modalBox"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        tabIndex={-1}
      >
        {which === 'shortcuts' && <ShortcutsModal />}
        {which === 'confirm' && <ConfirmModal />}
      </div>
    </div>
  );
}
