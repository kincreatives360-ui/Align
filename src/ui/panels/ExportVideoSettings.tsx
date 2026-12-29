import { useProject } from '../../state/store';
import { Section } from '../controls/Section';
import { Row } from '../controls/Row';
import { Switch } from '../controls/Toggle';
import { Slider } from '../controls/Slider';
import { SOCIAL_PRESETS, type SocialPresetKey } from '../../state/config';
import { clipInfo } from '../../engine/timing';
import { ExportGifSettings } from './ExportGifSettings';
import { ExportRunButton } from './ExportRunButton';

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
  { value: 'gif', label: 'GIF' },
];

const SOCIAL_OPTIONS = Object.entries(SOCIAL_PRESETS).map(([value, preset]) => ({
  value: value as SocialPresetKey,
  label: preset.name,
  aspect: preset.aspect,
}));

export function ExportVideoSettings() {
  const state = useProject(s => s.state);
  const res = state.export.res;
  const fps = state.export.fps;
  const quality = state.export.quality;
  const format = state.export.format;
  const kind = state.export.kind;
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
    min: 0.1,
    max: 300,
    step: 0.1,
    def: Math.min(300, ci.loop),
    unit: 's',
  };

  const applySocial = (key: SocialPresetKey) => {
    const p = SOCIAL_PRESETS[key];
    set('export.res', p.res);
    set('export.fps', p.fps);
    set('export.kind', 'video');
    set('export.format', 'mp4');
    set('export.seamless', true);
    set('frame.aspect', p.aspect);
    set('frame.zone', p.zone);
    set('frame.zoneShow', true);
    set('frame.social', key);
  };

  const [aspectW, aspectH] = state.frame.aspect.split(':').map(Number);
  const edge = kind === 'gif' ? state.export.gifWidth : res;
  const outputWidth = Math.round(edge * aspectW / Math.max(aspectW, aspectH));
  const outputHeight = Math.round(edge * aspectH / Math.max(aspectW, aspectH));

  return <>
    <Section id="x-social" title="Social presets" subtitle="The right size for each platform" flat>
      <div className="social-preset-grid" role="group" aria-label="Social presets">
        {SOCIAL_OPTIONS.map(option => (
          <button
            key={option.value}
            type="button"
            className={`social-preset${social === option.value ? ' on' : ''}`}
            aria-label={`${option.label} ${option.aspect}`}
            aria-pressed={social === option.value}
            onClick={() => applySocial(option.value)}
          >
            <span>{option.label}</span>
            <span>{option.aspect}</span>
          </button>
        ))}
      </div>
    </Section>

    <Section id="x-video" title="Video" flat>

      <Row label="Format">
        <div className="sg">
          {FORMATS.map(f => (
            <button
              key={f.value}
              type="button"
              className={(f.value === 'gif' ? kind === 'gif' : kind !== 'gif' && format === f.value) ? 'on' : ''}
              onClick={() => {
                set('export.kind', f.value === 'gif' ? 'gif' : 'video');
                if (f.value !== 'gif') set('export.format', f.value);
              }}
            >
              {f.label}
            </button>
          ))}
        </div>
      </Row>

      {kind === 'gif' ? <ExportGifSettings /> : <>
        <Row label="Resolution">
          <div className="sg">
            {RESOLUTIONS.map(r => (
              <button key={r} type="button" className={res === r ? 'on' : ''} aria-pressed={res === r} onClick={() => set('export.res', r)}>
                {r >= 2160 ? '4K' : r}
              </button>
            ))}
          </div>
        </Row>

        <Row label="Frame rate">
          <div className="sg">
            {FPS.map(f => (
              <button key={f} type="button" className={fps === f ? 'on' : ''} aria-pressed={fps === f} onClick={() => set('export.fps', f)}>
                {f}
              </button>
            ))}
          </div>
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

        <Row label="2× Sharp">
          <Switch
            checked={Boolean(state.export.supersample)}
            label="2x supersampled anti-aliased export"
            onChange={v => set('export.supersample', v)}
          />
        </Row>

        {format === 'webm' && (
          <Row label="Transparent">
            <Switch
              checked={Boolean(state.export.alpha)}
              label="Transparent WebM alpha channel"
              onChange={v => set('export.alpha', v)}
            />
          </Row>
        )}

        {state.audio && (
          <Row label="Audio">
            <Switch
              checked={state.export.includeAudio !== false}
              label="Mux timeline audio track into video"
              onChange={v => set('export.includeAudio', v)}
            />
          </Row>
        )}

      </>}

      <Slider
        def={durationControl}
        value={Math.max(0.1, Math.min(300, duration || ci.loop))}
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
      <Row label="Seamless loop">
        <div className="spacer" />
        <Switch
          checked={seamless}
          label="Seamless loop"
          onChange={next => set('export.seamless', next)}
        />
      </Row>
      <Row label="Motion blur">
        <div className="spacer" />
        <Switch
          checked={Boolean(state.export.motionBlur)}
          label="4x sub-frame motion blur on export"
          onChange={next => set('export.motionBlur', next)}
        />
      </Row>
      <p className="hint">{loopNote}</p>

      <div className="summary">
        {kind === 'gif'
          ? `GIF · ${outputWidth}×${outputHeight} · ${state.export.gifFps} fps${state.shots.length > 1 ? ` · ${state.shots.length} shots` : ''} · ${(duration || ci.clip).toFixed(1)}s`
          : `${format.toUpperCase()} · ${outputWidth}×${outputHeight} · ${fps} fps${state.shots.length > 1 ? ` · ${state.shots.length} shots` : ''} · ${(duration || ci.clip).toFixed(1)}s`}
      </div>
      <ExportRunButton kind={kind === 'gif' ? 'gif' : 'video'} label={kind === 'gif' ? 'Export GIF' : 'Export video'} />
    </Section>
  </>;
}
