import { useProject } from '../../state/store';
import { Select } from '../controls/Select';

const WIDTHS = [
  { value: '320', label: '320 px' },
  { value: '480', label: '480 px' },
  { value: '640', label: '640 px' },
  { value: '800', label: '800 px' },
  { value: '1080', label: '1080 px' },
];

const FPS = [
  { value: '15', label: '15 fps' },
  { value: '20', label: '20 fps' },
  { value: '25', label: '25 fps' },
  { value: '50', label: '50 fps' },
];

const COLORS = [
  { value: '64', label: '64' },
  { value: '128', label: '128' },
  { value: '256', label: '256' },
];

export function ExportGifSettings() {
  const width = useProject(s => s.state.export.gifWidth);
  const fps = useProject(s => s.state.export.gifFps);
  const colors = useProject(s => s.state.export.gifColors);

  const set = (path: string, value: number) => {
    useProject.getState().set(path, value);
    useProject.getState().commit();
  };

  return (
    <>
      <Select
        def={{ type: 'select', path: 'export.gifWidth', label: 'Width', options: WIDTHS, def: '640' }}
        value={String(width)}
        onChange={v => set('export.gifWidth', Number(v))}
        onCommit={() => {}}
      />
      <Select
        def={{ type: 'select', path: 'export.gifFps', label: 'Frame rate', options: FPS, def: '25' }}
        value={String(fps)}
        onChange={v => set('export.gifFps', Number(v))}
        onCommit={() => {}}
      />
      <Select
        def={{ type: 'select', path: 'export.gifColors', label: 'Colours', options: COLORS, def: '256' }}
        value={String(colors)}
        onChange={v => set('export.gifColors', Number(v))}
        onCommit={() => {}}
      />
      <p className="hint">Fewer colours makes a smaller file.</p>
    </>
  );
}
