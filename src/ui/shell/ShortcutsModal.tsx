import { Fragment } from 'react';
import { useModal } from '../../state/modalStore';

const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);

const SHORTCUTS: [string, string][] = [
  ['Space', 'Play / pause'],
  ['← →', 'Step one frame (Shift: 10)'],
  ['Home', 'Back to start'],
  ['F', 'Fullscreen preview'],
  ['G', 'Composition guides'],
  ['R', 'Surprise me — random look'],
  ['T', 'Light / dark theme'],
  ['E', 'Open export'],
  [IS_MAC ? '⌘Z / ⇧⌘Z' : 'Ctrl+Z / Ctrl+Shift+Z', 'Undo / redo'],
  [IS_MAC ? '⌘D' : 'Ctrl+D', 'Duplicate active shot'],
  ['Paste / drop', 'Add images or videos'],
];

export function ShortcutsModal() {
  const close = () => useModal.getState().close();
  const startTour = () => useModal.getState().open('tour');

  return (
    <>
      <h3 id="modal-title">Keyboard shortcuts</h3>
      <div className="kbd">
        {SHORTCUTS.map(([keys, action]) => (
          <Fragment key={keys}>
            <kbd>{keys}</kbd>
            <span>{action}</span>
          </Fragment>
        ))}
      </div>
      <div className="modal-actions">
        <button type="button" className="ib" onClick={startTour}>
          Take the tour
        </button>
        <button type="button" className="btn-primary" onClick={close}>
          Done
        </button>
      </div>
    </>
  );
}