import { useProject } from '../../state/store';
import { setPath } from '../../state/path';
import { isModified, type ControlDef, type ControlSection } from '../../state/controls';
import { Section } from '../controls/Section';
import { ControlRenderer } from '../controls/ControlRenderer';

const groups: ControlSection[] = [
  { id: 'composition-distribution', title: 'Distribution', controls: [
    { type: 'toggle', path: 'composition.distribution.enabled', label: 'Distribution', def: false },
    { type: 'segment', path: 'composition.distribution.axis', label: 'Axis', def: 'vertical', options: [
      { value: 'vertical', label: 'Vertical' }, { value: 'horizontal', label: 'Horizontal' },
    ] },
    { type: 'toggle', path: 'composition.distribution.fill', label: 'Fill', def: true },
    { type: 'range', path: 'composition.distribution.gap', label: 'Gap', min: 0, max: 0.5, step: 0.01, def: 0.08, format: 'percent' },
    { type: 'range', path: 'composition.distribution.columns', label: 'Columns', min: 1, max: 12, step: 1, def: 3 },
    { type: 'range', path: 'composition.distribution.symmetry', label: 'Symmetry', min: 0, max: 1, step: 0.01, def: 1, format: 'percent' },
    { type: 'range', path: 'composition.distribution.fade', label: 'Fade', min: 0, max: 1, step: 0.01, def: 0, format: 'percent' },
    { type: 'range', path: 'composition.distribution.x', label: 'X', min: -5, max: 5, step: 0.05, def: 0 },
    { type: 'range', path: 'composition.distribution.y', label: 'Y', min: -5, max: 5, step: 0.05, def: 0 },
    { type: 'range', path: 'composition.distribution.z', label: 'Z', min: -5, max: 5, step: 0.05, def: 0 },
  ] },
  { id: 'composition-displacement', title: 'Displacement', controls: [
    { type: 'segment', path: 'composition.displacement', label: 'Displacement mode', def: 'normal', options: [
      { value: 'normal', label: 'Normal' }, { value: 'organic', label: 'Organic' },
    ] },
  ] },
  { id: 'composition-canvas', title: 'Canvas', controls: [
    { type: 'range', path: 'composition.padding', label: 'Padding', min: 0, max: 0.35, step: 0.005, def: 0, format: 'percent' },
  ] },
];

function reset(controls: ControlDef[]) {
  useProject.getState().mutate(state => controls.reduce(
    (next, control) => control.type === 'header' ? next : setPath(next, control.path, control.def),
    state,
  ));
  useProject.getState().commit();
}

export function CompositionPanel() {
  const state = useProject(s => s.state);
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
  </>;
}
