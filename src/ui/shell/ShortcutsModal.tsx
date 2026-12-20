import { Fragment } from 'react';
import { useModal } from '../../state/modalStore';

const SHORTCUTS: [string, string][] = [
  ['Space', 'Play / pause'],
  ['← →', 'Step one frame (Shift: 10)'],
  ['Home', 'Back to start'],
  ['F', 'Fullscreen preview'],
  ['G', 'Composition guides'],
  ['R', 'Surprise me — random look'],
  ['T', 'Light / dark theme'],
  ['E', 'Open export'],
  ['⌘Z / ⇧⌘Z', 'Undo / redo'],
  ['Paste / drop', 'Add images or videos'],
];

export function ShortcutsModal() {
  const close = () => useModal.getState().close();
  const startTour = () => useModal.getState().open('tour');

  return (
    <>
      <h3>Keyboard shortcuts</h3>
      <div className="kbd">
        {SHORTCUTS.map(([keys, action]) => (
          <Fragment key={keys}>
            <kbd>{keys}</kbd>
            <span>{action}</span>
          </Fragment>
        ))}
      </div>
      <div className="row" style={{ justifyContent: 'flex-end' }}>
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