import { useProject } from '../../state/store';
import { Section } from '../controls/Section';
import { Select } from '../controls/Select';
import { Row } from '../controls/Row';
import { Switch } from '../controls/Toggle';
import { ExportRunButton } from './ExportRunButton';

const FPS = [12, 24, 30, 60].map(f => ({ value: String(f), label: `${f} fps` }));

const SEQUENCE_PRESETS = [
  { id: 'cinema', label: 'Premiere / Resolve', sub: '24 fps · Alpha', fps: 24, transparent: true },
  { id: 'social', label: 'CapCut / Web', sub: '30 fps · Alpha', fps: 30, transparent: true },
  { id: 'vfx', label: 'Smooth VFX', sub: '60 fps · Alpha', fps: 60, transparent: true },
] as const;

export function ExportSequenceSettings() {
  const fps = useProject(s => s.state.export.seqFps);
  const transparent = useProject(s => s.state.export.transparent);

  const set = (path: string, value: unknown) => {
    useProject.getState().set(path, value);
    useProject.getState().commit();
  };

  return (
    <Section id="x-sequence" title="Image sequence" flat>
      <div className="social-preset-grid mb-sm" role="group" aria-label="Compositor sequence presets">
        {SEQUENCE_PRESETS.map(p => (
          <button
            key={p.id}
            type="button"
            className={`social-preset${fps === p.fps && transparent === p.transparent ? ' on' : ''}`}
            onClick={() => {
              useProject.getState().set('export.seqFps', p.fps);
              useProject.getState().set('export.transparent', p.transparent);
              useProject.getState().commit();
            }}
          >
            <span>{p.label}</span>
            <span>{p.sub}</span>
          </button>
        ))}
      </div>

      <Select
        def={{ type: 'select', path: 'export.seqFps', label: 'Frame rate', options: FPS, def: '30' }}
        value={String(fps)}
        onChange={v => set('export.seqFps', Number(v))}
        onCommit={() => {}}
      />
      <Row label="Transparent">
        <Switch
          checked={transparent}
          label="Transparent PNG alpha channel"
          onChange={v => set('export.transparent', v)}
        />
      </Row>
      <p className="hint">
        Downloads as a ZIP of numbered PNGs (with optional alpha) — ready for Premiere, CapCut, or DaVinci Resolve.
      </p>
      <ExportRunButton kind="sequence" label="Export sequence" />
    </Section>
  );
}
