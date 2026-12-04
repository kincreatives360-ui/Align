import { useProject } from '../../state/store';
import { setPath } from '../../state/path';
import { isModified, type ControlDef, type ControlSection } from '../../state/controls';
import { Section } from '../controls/Section';
import { ControlRenderer } from '../controls/ControlRenderer';
import { Row } from '../controls/Row';
import { ease } from '../../engine/math';

const groups: ControlSection[] = [
  {
    id: 'shared-motion',
    title: 'Motion',
    controls: [
      { type: 'range', path: 'animation.duration', label: 'Duration', min: 0, max: 120, step: 0.5, def: 0, format: 'seconds', zeroLabel: 'Template', hint: '0 follows the selected template.' },
      { type: 'toggle', path: 'animation.alternate', label: 'Alternate', def: false },
      { type: 'select', path: 'animation.movement', label: 'Movement', def: 'auto', options: [
        { value: 'auto', label: 'Template default' },
        { value: 'continuous', label: 'Continuous' },
        { value: 'steps', label: 'Steps' },
        { value: 'cycle', label: 'Cycle' },
        { value: 'random', label: 'Random' },
      ] },
      { type: 'segment', path: 'animation.direction', label: 'Direction', def: 'forward', options: [
        { value: 'forward', label: 'Forward' }, { value: 'reverse', label: 'Reverse' },
      ] },
      { type: 'range', path: 'animation.speed', label: 'Speed', min: 0.25, max: 4, step: 0.05, def: 1, format: 'multiplier' },
      { type: 'range', path: 'animation.window', label: 'Window', min: 0, max: 1, step: 0.01, def: 0, format: 'percent' },
    ],
  },
  { id: 'shared-tilt', title: 'Tilt', controls: [
    { type: 'toggle', path: 'animation.tilt', label: 'Tilt', def: false },
  ] },
  { id: 'shared-easing', title: 'Easing', controls: [
    { type: 'range', path: 'animation.easingIntensity', label: 'Intensity', min: 0, max: 1, step: 0.01, def: 0.5, format: 'percent' },
    { type: 'select', path: 'animation.easingCurve', label: 'Curves', def: 'default', options: [
      { value: 'default', label: 'Template default' },
      ...Object.keys(ease).map(value => ({ value, label: value.replace(/([A-Z])/g, ' $1') })),
    ] },
    { type: 'toggle', path: 'animation.inOut', label: 'In/Out', def: false },
  ] },
];

function reset(controls: ControlDef[]) {
  useProject.getState().mutate(state => controls.reduce(
    (next, control) => control.type === 'header' ? next : setPath(next, control.path, control.def),
    state,
  ));
  useProject.getState().commit();
}

export function AnimationPanel() {
  const state = useProject(s => s.state);
  const fps = state.animation.previewFps;

  return <>
    {groups.map(group => (
      <Section
        key={group.id}
        id={group.id}
        title={group.title}
        flat
        modified={group.controls.some(control => isModified(control, state))}
        onReset={() => reset(group.controls)}
      >
        {group.controls.map((control, index) => <ControlRenderer key={`${group.id}-${index}`} def={control} />)}
      </Section>
    ))}
    <Section id="shared-performance" title="Performance" flat>
      <Row label="FPS">
        <div className="sg" role="group" aria-label="FPS">
          {[15, 25, 30, 60, 120].map(value => (
            <button
              key={value}
              type="button"
              aria-pressed={fps === value}
              className={fps === value ? 'on' : ''}
              onClick={() => {
                useProject.getState().set('animation.previewFps', value);
                useProject.getState().commit();
              }}
            >{value}</button>
          ))}
        </div>
      </Row>
    </Section>
  </>;
}
