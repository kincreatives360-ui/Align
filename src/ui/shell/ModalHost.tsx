import { useEffect, useRef } from 'react';
import { useModal } from '../../state/modalStore';
import { ShortcutsModal } from './ShortcutsModal';
import { ConfirmModal } from './ConfirmModal';
import { ExportPanel } from '../panels/ExportPanel';
import { ProjectPanel } from '../panels/ProjectPanel';
import { CloseIcon } from '../icons/CloseIcon';

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Renders whichever dialog is open with focus management, keyboard trapping,
 * and Escape/backdrop dismissal.
 */
export function ModalHost() {
  const which = useModal(s => s.modal);
  const close = () => useModal.getState().close();
  const isBoxModal = which === 'shortcuts' || which === 'confirm' || which === 'export' || which === 'project';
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

  const isSheet = which === 'export' || which === 'project';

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
        className={isSheet ? 'box modal-sheet' : 'box'}
        id="modalBox"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        tabIndex={-1}
      >
        {which === 'shortcuts' && <ShortcutsModal />}
        {which === 'confirm' && <ConfirmModal />}
        {which === 'export' && (
          <>
            <div className="modal-sheet-head">
              <h2 id="modal-title">Export</h2>
              <button type="button" className="ib ghost" aria-label="Close export" onClick={close}>
                <CloseIcon size={14} />
              </button>
            </div>
            <div className="modal-sheet-body">
              <ExportPanel />
            </div>
          </>
        )}
        {which === 'project' && (
          <>
            <div className="modal-sheet-head">
              <h2 id="modal-title">Projects &amp; Files</h2>
              <button type="button" className="ib ghost" aria-label="Close projects" onClick={close}>
                <CloseIcon size={14} />
              </button>
            </div>
            <div className="modal-sheet-body">
              <ProjectPanel />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
