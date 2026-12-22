import { useProject } from '../../state/store';
import { getActiveShotIndex } from '../../state/shots';
import type { CameraPathMode, CameraStop } from '../../state/types';
import { Section } from '../controls/Section';
import { Select } from '../controls/Select';
import { Slider } from '../controls/Slider';
import { CloseIcon } from '../icons/CloseIcon';

/** Multi-stop scene camera path keyframes for the active shot. */
export function CameraStopsSection() {
  const state = useProject(s => s.state);
  const idx = getActiveShotIndex(state);
  const shot = state.shots[idx];
  const stops = shot?.cameraStops ?? [];
  const pathMode = shot?.cameraPathMode ?? 'spline';

  const updateShotCamera = (nextStops: CameraStop[], nextMode: CameraPathMode = pathMode, commitNow = true) => {
    useProject.getState().mutate(s => {
      const i = getActiveShotIndex(s);
      return {
        ...s,
        shots: s.shots.map((sh, k) => (k === i ? { ...sh, cameraStops: nextStops, cameraPathMode: nextMode } : sh)),
      };
    });
    if (commitNow) useProject.getState().commit();
  };

  const addStop = () => {
    const cam = state.style.camera;
    const nextTime = stops.length === 0 ? 0 : Math.min(1, Number((stops[stops.length - 1].time + 0.35).toFixed(2)));
    updateShotCamera([
      ...stops,
      {
        id: `cam-${Date.now().toString(36)}-${stops.length + 1}`,
        time: nextTime,
        orbit: cam.orbit,
        tilt: cam.tilt,
        zoom: cam.zoom,
        fov: cam.fov,
      },
    ]);
  };

  return (
    <Section
      id="c-cam-stops"
      title={`Camera Path (${stops.length})`}
      subtitle="Multi-stop camera"
      flat
      modified={stops.length > 0}
      onReset={() => updateShotCamera([], 'spline')}
    >
      <Select
        def={{
          type: 'select',
          path: 'shot.cameraPathMode',
          label: 'Path Mode',
          options: [
            { value: 'straight', label: 'Straight' },
            { value: 'arc', label: 'Arc' },
            { value: 'spline', label: 'Smooth Spline' },
          ],
          def: 'spline',
        }}
        value={pathMode}
        onChange={v => updateShotCamera(stops, v as CameraPathMode)}
        onCommit={() => {}}
      />
      <button type="button" className="ib panel-full-center" onClick={addStop}>
        + Add Camera Stop from View
      </button>
      {stops.map((st, sIdx) => (
        <div key={st.id} className="anim-card">
          <div className="anim-card-h">
            <span>Stop {sIdx + 1} ({Math.round(st.time * 100)}%)</span>
            <button
              type="button"
              className="ib layer-act"
              title="Delete stop"
              onClick={() => updateShotCamera(stops.filter(x => x.id !== st.id))}
            >
              <CloseIcon size={12} />
            </button>
          </div>
          <Slider
            def={{ type: 'range', path: 'cs.t', label: 'Time', min: 0, max: 1, step: 0.02, def: 0, format: 'percent' }}
            value={st.time}
            onChange={v => updateShotCamera(stops.map(x => (x.id === st.id ? { ...x, time: v } : x)), pathMode, false)}
            onCommit={() => useProject.getState().commit()}
          />
          <Slider
            def={{ type: 'range', path: 'cs.orbit', label: 'Orbit', min: -180, max: 180, step: 1, def: 0, format: 'degrees' }}
            value={st.orbit}
            onChange={v => updateShotCamera(stops.map(x => (x.id === st.id ? { ...x, orbit: v } : x)), pathMode, false)}
            onCommit={() => useProject.getState().commit()}
          />
          <Slider
            def={{ type: 'range', path: 'cs.zoom', label: 'Zoom', min: 0.4, max: 2.5, step: 0.02, def: 1, format: 'multiplier' }}
            value={st.zoom}
            onChange={v => updateShotCamera(stops.map(x => (x.id === st.id ? { ...x, zoom: v } : x)), pathMode, false)}
            onCommit={() => useProject.getState().commit()}
          />
        </div>
      ))}
    </Section>
  );
}
