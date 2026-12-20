import { useProject } from '../../state/store';
import { Section } from '../controls/Section';
import { Select } from '../controls/Select';
import { ExportRunButton } from './ExportRunButton';

const FPS = [12, 24, 30, 60].map(f => ({ value: String(f), label: `${f} fps` }));

export function ExportSequenceSettings() {
  const fps = useProject(s => s.state.export.seqFps);

  return (
    <Section id="x-sequence" title="Image sequence" flat>
      <Select
        def={{ type: 'select', path: 'export.seqFps', label: 'Frame rate', options: FPS, def: '30' }}
        value={String(fps)}
        onChange={v => {
          useProject.getState().set('export.seqFps', Number(v));
          useProject.getState().commit();
        }}
        onCommit={() => {}}
      />
      <p className="hint">
        Downloads as a ZIP of numbered PNGs — for editing in another programme.
      </p>
      <ExportRunButton kind="sequence" label="Export sequence" />
    </Section>
  );
}
