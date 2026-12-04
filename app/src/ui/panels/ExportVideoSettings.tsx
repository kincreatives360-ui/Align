import { useProject } from '../../state/store';
import { Section } from '../controls/Section';
import { Row } from '../controls/Row';
import { Slider } from '../controls/Slider';
import { SOCIAL_PRESETS, type SocialPresetKey } from '../../state/config';
import { clipInfo } from '../../engine/timing';

const RESOLUTIONS = [480, 720, 1080, 1440, 2160];
const FPS = [24, 30, 60, 120];
const QUALITIES = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'max', label: 'Max' },
];
const FORMATS = [
  { value: 'mp4', label: 'MP4' },
  { value: 'webm', label: 'WebM' },
];

const SOCIAL_OPTIONS: { value: SocialPresetKey | ''; label: string }[] = [
  { value: '', label: 'Custom' },
  { value: 'reels', label: SOCIAL_PRESETS.reels.name },
  { value: 'story', label: SOCIAL_PRESETS.story.name },
  { value: 'feed', label: SOCIAL_PRESETS.feed.name },
  { value: 'square', label: SOCIAL_PRESETS.square.name },
  { value: 'linkedin', label: SOCIAL_PRESETS.linkedin.name },
  { value: 'youtube', label: SOCIAL_PRESETS.youtube.name },
  { value: 'dribbble', label: SOCIAL_PRESETS.dribbble.name },
];

export function ExportVideoSettings() {
  const state = useProject(s => s.state);
  const res = state.export.res;
  const fps = state.export.fps;
  const quality = state.export.quality;
  const format = state.export.format;
  const duration = state.export.duration;
  const seamless = state.export.seamless;
  const social = state.frame.social || '';

  const ci = clipInfo(state);
  const loopNote = seamless && Math.abs(ci.rate - 1) > 0.005
    ? `Motion runs at ${ci.rate.toFixed(2)}× so ${ci.loops} loop${ci.loops > 1 ? 's' : ''} fit exactly.`
    : seamless
    ? `${ci.loops} full loop${ci.loops > 1 ? 's' : ''}, ends where it starts.`
    : `${ci.loops.toFixed(2)} loops; the end won't match the start.`;

  const set = (path: string, value: unknown) => {
    useProject.getState().set(path, value);
    useProject.getState().commit();
  };

  const durationControl = {
    type: 'range' as const,
    path: 'export.duration',
    label: 'Duration',
    min: 0.5,
    max: 60,
    step: 0.1,
    def: Math.min(60, ci.loop),
    unit: 's',
  };

  const applySocial = (key: SocialPresetKey | '') => {
    if (!key) return;
    const p = SOCIAL_PRESETS[key];
    set('export.res', p.res);
    set('export.fps', p.fps);
    set('export.format', 'mp4');
    set('export.seamless', true);
    set('frame.aspect', p.aspect);
    set('frame.zone', p.zone);
    set('frame.zoneShow', true);
    set('frame.social', key);
  };

  return (
    <Section id="x-video" title="Video" flat>
      <Row label="Social preset">
        <select className="sel" value={social} onChange={e => {
          const key = e.target.value as SocialPresetKey | '';
          set('frame.social', key);
          if (key) applySocial(key);
        }}>
          {SOCIAL_OPTIONS.map(o => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </Row>

      <Row label="Format">
        <div className="sg">
          {FORMATS.map(f => (
            <button
              key={f.value}
              type="button"
              className={format === f.value ? 'on' : ''}
              onClick={() => set('export.format', f.value)}
            >
              {f.label}
            </button>
          ))}
        </div>
      </Row>

      <Row label="Resolution">
        <select className="sel" value={res} onChange={e => set('export.res', Number(e.target.value))}>
          {RESOLUTIONS.map(r => (
            <option key={r} value={r}>
              {r >= 2160 ? `4K · ${r}p` : `${r}p`}
            </option>
          ))}
        </select>
      </Row>

      <Row label="Frame rate">
        <select className="sel" value={fps} onChange={e => set('export.fps', Number(e.target.value))}>
          {FPS.map(f => (
            <option key={f} value={f}>
              {f} fps
            </option>
          ))}
        </select>
      </Row>

      <Row label="Quality">
        <div className="sg">
          {QUALITIES.map(q => (
            <button
              key={q.value}
              type="button"
              className={quality === q.value ? 'on' : ''}
              onClick={() => set('export.quality', q.value)}
            >
              {q.label}
            </button>
          ))}
        </div>
      </Row>

      <Slider
        def={durationControl}
        value={Math.max(0.5, Math.min(60, duration || ci.loop))}
        onChange={value => useProject.getState().set('export.duration', value)}
        onCommit={() => useProject.getState().commit()}
        actions={(
          <button
            type="button"
            className={`ib ghost sm${duration === 0 ? ' on' : ''}`}
            title="One loop of the template"
            aria-pressed={duration === 0}
            onClick={() => set('export.duration', 0)}
          >
            Auto
          </button>
        )}
      />

      <Row label="Seamless">
        <div style={{ flex: 1 }} />
        <button
          type="button"
          role="switch"
          aria-checked={seamless}
          aria-label="Seamless loop"
          className={`tg${seamless ? ' on' : ''}`}
          onClick={() => set('export.seamless', !seamless)}
        />
      </Row>
      <p className="hint">{loopNote}</p>
    </Section>
  );
}
