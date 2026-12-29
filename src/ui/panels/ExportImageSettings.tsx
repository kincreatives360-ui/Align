import { useProject } from '../../state/store';
import { Section } from '../controls/Section';
import { Row } from '../controls/Row';
import { Switch } from '../controls/Toggle';
import { CopyIcon } from '../icons/CopyIcon';
import { copyFramePng } from '../../export/copyPng';
import { buildShotLottie, buildShotSvg } from '../../export/vectorExport';
import { download } from '../../engine/export';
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
        onClick={() => { void copyFramePng(); }}
      >
        <CopyIcon /> Copy frame to clipboard
      </button>

      <div className="order-row mt-sm">
        <button
          type="button"
          className="ib order-flex"
          title="Export active shot's vector, text, and shape layers as SVG"
          onClick={async () => {
            const state = useProject.getState().state;
            const svg = buildShotSvg(state, width, height);
            const slug = (state.name || 'align').replace(/[^\w-]+/g, '-');
            await download(new Blob([svg], { type: 'image/svg+xml' }), `${slug}.svg`);
            toast('Exported SVG');
          }}
        >
          Export SVG
        </button>
        <button
          type="button"
          className="ib order-flex"
          title="Export active shot's 2D vector, shape, and text layers as Lottie JSON"
          onClick={async () => {
            const state = useProject.getState().state;
            const lottie = buildShotLottie(state, width, height);
            const slug = (state.name || 'align').replace(/[^\w-]+/g, '-');
            await download(new Blob([JSON.stringify(lottie, null, 2)], { type: 'application/json' }), `${slug}.lottie.json`);
            toast('Exported Lottie JSON');
          }}
        >
          Export Lottie
        </button>
      </div>
    </Section>
  );
}
