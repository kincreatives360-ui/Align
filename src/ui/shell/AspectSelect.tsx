import { useProject } from '../../state/store';
import type { Aspect } from '../../state/types';
import { Select } from '../controls/Select';

/** Every frame shape the canvas can take. */
export const ASPECTS: Aspect[] = [
  '16:9',
  '9:16',
  '1:1',
  '4:5',
  '5:4',
  '4:3',
  '3:4',
  '21:9',
  '2:3',
];

export function AspectSelect() {
  const aspect = useProject(s => s.state.frame.aspect);

  return (
    <Select
      compact
      title="Frame size"
      def={{
        type: 'select',
        path: 'frame.aspect',
        label: 'Frame size',
        def: '5:4',
        options: ASPECTS.map(a => ({ value: a, label: a })),
      }}
      value={aspect}
      onChange={a => useProject.getState().set('frame.aspect', a as Aspect)}
      onCommit={() => useProject.getState().commit()}
    />
  );
}
