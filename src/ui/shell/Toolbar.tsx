import { FullscreenButton } from './FullscreenButton';
import { GuidesButton } from './GuidesButton';
import { Select } from '../controls/Select';
import { IconBase } from '../icons/IconBase';
import { PenIcon } from '../icons/PenIcon';
import { useUi } from '../../state/uiStore';

const ZOOM_OPTIONS = [
  { value: '0', label: 'Fit' },
  { value: '0.5', label: '50%' },
  { value: '0.75', label: '75%' },
  { value: '1', label: '100%' },
  { value: '1.25', label: '125%' },
  { value: '1.5', label: '150%' },
  { value: '2', label: '200%' },
];

function CursorIcon() {
  return (
    <IconBase size={15}>
      <path d="M5 3.5 18.5 10l-6.2 1.8L10.5 18 5 3.5z" />
    </IconBase>
  );
}

function HandIcon() {
  return (
    <IconBase size={15}>
      <path d="M18 11V6a2 2 0 0 0-4 0v4" />
      <path d="M14 10V4a2 2 0 0 0-4 0v6" />
      <path d="M10 10.5V6a2 2 0 0 0-4 0v8" />
      <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" />
    </IconBase>
  );
}

/** The floating canvas tool bar above the stage: pointer tools + viewport controls. */
export function Toolbar() {
  const stageZoom = useUi(s => s.stageZoom);
  const stageHand = useUi(s => s.stageHand);
  const stagePen = useUi(s => s.stagePen);
  const stageVectorEdit = useUi(s => s.stageVectorEdit);
  const isSelect = !stageHand && !stagePen && !stageVectorEdit;

  return (
    <div className="toolbar" id="toolbar">
      <button
        type="button"
        className={`ib${isSelect ? ' on' : ''}`}
        aria-pressed={isSelect}
        aria-label="Select tool"
        title="Select & orbit (V)"
        onClick={() => useUi.getState().selectStageCursor()}
      >
        <CursorIcon />
      </button>
      <button
        type="button"
        className={`ib${stageHand ? ' on' : ''}`}
        aria-pressed={stageHand}
        aria-label="Pan canvas"
        title="Pan canvas (H · drag stage · double-click to reset)"
        onClick={() => useUi.getState().toggleStageHand()}
      >
        <HandIcon />
      </button>
      <button
        type="button"
        className={`ib${stagePen ? ' on' : ''}`}
        aria-pressed={stagePen}
        aria-label="Draw vector path"
        title="Pen tool (P · click points on canvas · Enter to finish)"
        onClick={() => useUi.getState().toggleStagePen()}
      >
        <PenIcon size={15} />
      </button>
      <span className="sep" />
      <Select
        compact
        title="Canvas zoom (Ctrl + Scroll)"
        def={{
          type: 'select',
          path: 'ui.stageZoom',
          label: 'Canvas zoom',
          def: '0',
          options: ZOOM_OPTIONS,
        }}
        value={String(stageZoom)}
        onChange={v => useUi.getState().setStageZoom(Number(v))}
        onCommit={() => {}}
      />
      <GuidesButton />
      <FullscreenButton />
    </div>
  );
}
