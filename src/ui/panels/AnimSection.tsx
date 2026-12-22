import { useProject } from '../../state/store';
import { Section } from '../controls/Section';
import { ControlRenderer } from '../controls/ControlRenderer';
import { setPath } from '../../state/path';
import type { ValueControl } from '../../state/controls';
import { TEXT_ANIMATIONS } from '../../templates/textAnimations';

const CONTROLS: ValueControl[] = [
  {
    type: 'select',
    path: 'style.anim.kind',
    label: 'Style',
    def: 'rise',
    options: [
      { value: 'fade', label: 'Fade' },
      { value: 'rise', label: 'Rise' },
      { value: 'pop', label: 'Pop' },
      { value: 'type', label: 'Typewriter' },
      { value: 'slide', label: 'Slide' },
      ...TEXT_ANIMATIONS.map(effect => ({ value: effect.id, label: effect.name })),
    ],
  },
  { type: 'range', path: 'style.anim.speed', label: 'Speed', min: 0.05, max: 8, step: 0.05, def: 1, format: 'multiplier' },
  {
    type: 'select',
    path: 'style.anim.splitMode',
    label: 'Split',
    def: 'none',
    options: [
      { value: 'none', label: 'Whole title' },
      { value: 'chars', label: 'Characters' },
      { value: 'words', label: 'Words' },
      { value: 'lines', label: 'Lines' },
    ],
  },
  {
    type: 'select',
    path: 'style.anim.splitOrder',
    label: 'Order',
    def: 'forward',
    options: [
      { value: 'forward', label: 'Left to right' },
      { value: 'reverse', label: 'Right to left' },
      { value: 'center', label: 'Center out' },
      { value: 'edges', label: 'Edges in' },
      { value: 'random', label: 'Random' },
    ],
  },
  { type: 'range', path: 'style.anim.stagger', label: 'Stagger', min: 0, max: 0.25, step: 0.005, def: 0.04, format: 'none' },
  { type: 'range', path: 'style.anim.waveAmp', label: 'Wave', min: 0, max: 1, step: 0.05, def: 0, format: 'percent' },
  { type: 'range', path: 'style.anim.skew', label: 'Skew', min: -30, max: 30, step: 1, def: 0, format: 'degrees' },
];

export function AnimSection() {
  const on = useProject(s => s.state.style.anim.on);

  return (
    <Section
      id="t-anim"
      title="Animation"
      subtitle="Entrance animation for text/logo"
      flat
      toggleOn={on}
      onToggle={next => {
        useProject.getState().set('style.anim.on', next);
        useProject.getState().commit();
      }}
      onReset={() => {
        useProject.getState().mutate(s => {
          let next = s;
          for (const c of CONTROLS) next = setPath(next, c.path, c.def);
          return setPath(next, 'style.anim.on', false);
        });
        useProject.getState().commit();
      }}
    >
      {CONTROLS.map((c, i) => (
        <ControlRenderer key={i} def={c} />
      ))}
    </Section>
  );
}
