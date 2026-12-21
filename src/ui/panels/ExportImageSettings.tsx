import { useProject } from '../../state/store';
import { Section } from '../controls/Section';
import { Row } from '../controls/Row';
import { Switch } from '../controls/Toggle';
import { CopyIcon } from '../icons/CopyIcon';
import { toast } from '../../state/toastStore';
import { ExportRunButton } from './ExportRunButton';

const FORMATS = [
  { value: 'png', label: 'PNG' },
  { value: 'jpeg', label: 'JPEG' },
  { value: 'webp', label: 'WebP' },
];

/** Long-edge pixel sizes for still exports, labelled like the reference. */
const SIZES = [
  { value: 1080, label: '1080' },
  { value: 1440, label: '1440' },
  { value: 2160, label: '4K' },
  { value: 3240, label: '6K' },
  { value: 4320, label: '8K' },
];

export function ExportImageSettings() {
  const img = useProject(s => s.state.export.img);
  const scale = useProject(s => s.state.export.scale);
  const transparent = useProject(s => s.state.export.transparent);
  const aspect = useProject(s => s.state.frame.aspect);
  const [aspectW, aspectH] = aspect.split(':').map(Number);
  const width = Math.round(scale * aspectW / Math.max(aspectW, aspectH));
  const height = Math.round(scale * aspectH / Math.max(aspectW, aspectH));

  const set = (path: string, value: unknown) => {
    useProject.getState().set(path, value);
    useProject.getState().commit();
  };

  return (
    <Section id="x-image" title="Frame" subtitle="The current frame as a still" flat>
      <Row label="Format">
        <div className="sg">
          {FORMATS.map(f => (
            <button
              key={f.value}
              type="button"
              className={img === f.value ? 'on' : ''}
              onClick={() => set('export.img', f.value)}
            >
              {f.label}
            </button>
          ))}
        </div>
      </Row>

      <Row label="Size">
        <div className="sg">
          {SIZES.map(s => (
            <button
              key={s.value}
              type="button"
              className={scale === s.value ? 'on' : ''}
              aria-pressed={scale === s.value}
              onClick={() => set('export.scale', s.value)}
            >{s.label}</button>
          ))}
        </div>
      </Row>
      <p className="hint">{width}×{height} px</p>

      <Row label="Transparency">
        <div className="spacer" />
        <Switch
          checked={transparent}
          label="Transparent background"
          disabled={img === 'jpeg'}
          onChange={next => set('export.transparent', next)}
        />
      </Row>
      <p className="hint">JPEG cannot store transparency, so it is disabled there.</p>

      <ExportRunButton kind="image" label="Export frame" />

      <button
        type="button"
        className="ib panel-full-center mt-md"
        onClick={async () => {
          try {
            const canvas = document.getElementById('canvas') as HTMLCanvasElement;
            if (!canvas) throw new Error('Canvas not found');
            const blob = await new Promise<Blob>((resolve, reject) => {
              canvas.toBlob(b => b ? resolve(b) : reject(new Error('Failed to copy')), 'image/png');
            });
            await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
            toast('Frame copied to clipboard');
          } catch (e: any) {
            toast(e?.message || 'Could not copy frame');
          }
        }}
      >
        <CopyIcon /> Copy frame to clipboard
      </button>
    </Section>
  );
}
