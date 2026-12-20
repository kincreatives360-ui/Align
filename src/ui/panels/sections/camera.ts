import type { ControlSection } from '../../../state/controls';

export const cameraSection: ControlSection = {
  id: 'v-cam',
  title: 'Camera',
  subtitle: 'Perspective and movement',
  controls: [
    { type: 'range', path: 'style.camera.fov', label: 'Perspective', min: 5, max: 120, step: .5, def: 30, format: 'degrees' },
    { type: 'range', path: 'style.camera.zoom', label: 'Zoom', min: .05, max: 8, step: .01, def: 1, format: 'multiplier' },
    { type: 'range', path: 'style.camera.orbit', label: 'Orbit', min: -180, max: 180, step: .5, def: 0, format: 'degrees' },
    { type: 'range', path: 'style.camera.tilt', label: 'Tilt', min: -180, max: 180, step: .5, def: 0, format: 'degrees' },
    { type: 'range', path: 'style.camera.drift', label: 'Drift', min: -10, max: 10, step: .05, def: 0, format: 'percent' },
  ],
};