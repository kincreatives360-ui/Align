import { useProject } from '../../state/store';
import { ENTRANCE_PRESETS, EXIT_PRESETS } from '../../engine/cardBehaviors';
import { Section } from '../controls/Section';
import { Select } from '../controls/Select';
import { Slider } from '../controls/Slider';

const ORDERS = [
  { value: 'forward', label: 'Forward' },
  { value: 'reverse', label: 'Reverse' },
  { value: 'center-out', label: 'Center out' },
  { value: 'random', label: 'Random' },
];

/** Separate Card Entrance and Card Exit 3D choreography sections (15 entrance + 11 exit). */
export function CardBehaviorsSection() {
  const anim = useProject(s => s.state.animation);
  const ent = anim.entrancePreset ?? 'none';
  const ext = anim.exitPreset ?? 'none';
  const entModified =
    ent !== 'none' ||
    (anim.entranceOrder ?? 'forward') !== 'forward' ||
    (anim.entranceDuration ?? 0.8) !== 0.8 ||
    (anim.entranceStagger ?? 0.05) !== 0.05;
  const extModified =
    ext !== 'none' ||
    (anim.exitOrder ?? 'forward') !== 'forward' ||
    (anim.exitDuration ?? 0.8) !== 0.8 ||
    (anim.exitStagger ?? 0.05) !== 0.05;

  const set = (path: string, value: unknown, commitNow = true) => {
    useProject.getState().set(path, value);
    if (commitNow) useProject.getState().commit();
  };

  return (
    <>
      <Section
        id="c-entrance"
        title="Card Entrance"
        subtitle="3D entry choreography"
        flat
        modified={entModified}
        onReset={() => {
          useProject.getState().mutate(s => ({
            ...s,
            animation: {
              ...s.animation,
              entrancePreset: 'none',
              entranceDuration: 0.8,
              entranceStagger: 0.05,
              entranceOrder: 'forward',
            },
          }));
          useProject.getState().commit();
        }}
      >
        <Select
          def={{
            type: 'select',
            path: 'animation.entrancePreset',
            label: 'Entrance',
            options: ENTRANCE_PRESETS.map(p => ({ value: p.value, label: p.label })),
            def: 'none',
          }}
          value={ent}
          onChange={v => set('animation.entrancePreset', v)}
          onCommit={() => {}}
        />

        {ent !== 'none' && (
          <>
            <Select
              def={{ type: 'select', path: 'animation.entranceOrder', label: 'Order', options: ORDERS, def: 'forward' }}
              value={anim.entranceOrder ?? 'forward'}
              onChange={v => set('animation.entranceOrder', v)}
              onCommit={() => {}}
            />
            <Slider
              def={{ type: 'range', path: 'animation.entranceDuration', label: 'Duration', min: 0.15, max: 3, step: 0.05, def: 0.8, unit: 's' }}
              value={anim.entranceDuration ?? 0.8}
              onChange={v => set('animation.entranceDuration', v, false)}
              onCommit={() => useProject.getState().commit()}
            />
            <Slider
              def={{ type: 'range', path: 'animation.entranceStagger', label: 'Stagger', min: 0, max: 0.5, step: 0.01, def: 0.05, unit: 's' }}
              value={anim.entranceStagger ?? 0.05}
              onChange={v => set('animation.entranceStagger', v, false)}
              onCommit={() => useProject.getState().commit()}
            />
          </>
        )}
      </Section>

      <Section
        id="c-exit"
        title="Card Exit"
        subtitle="3D exit choreography"
        flat
        modified={extModified}
        onReset={() => {
          useProject.getState().mutate(s => ({
            ...s,
            animation: {
              ...s.animation,
              exitPreset: 'none',
              exitDuration: 0.8,
              exitStagger: 0.05,
              exitOrder: 'forward',
            },
          }));
          useProject.getState().commit();
        }}
      >
        <Select
          def={{
            type: 'select',
            path: 'animation.exitPreset',
            label: 'Exit',
            options: EXIT_PRESETS.map(p => ({ value: p.value, label: p.label })),
            def: 'none',
          }}
          value={ext}
          onChange={v => set('animation.exitPreset', v)}
          onCommit={() => {}}
        />

        {ext !== 'none' && (
          <>
            <Select
              def={{ type: 'select', path: 'animation.exitOrder', label: 'Order', options: ORDERS, def: 'forward' }}
              value={anim.exitOrder ?? 'forward'}
              onChange={v => set('animation.exitOrder', v)}
              onCommit={() => {}}
            />
            <Slider
              def={{ type: 'range', path: 'animation.exitDuration', label: 'Duration', min: 0.15, max: 3, step: 0.05, def: 0.8, unit: 's' }}
              value={anim.exitDuration ?? 0.8}
              onChange={v => set('animation.exitDuration', v, false)}
              onCommit={() => useProject.getState().commit()}
            />
            <Slider
              def={{ type: 'range', path: 'animation.exitStagger', label: 'Stagger', min: 0, max: 0.5, step: 0.01, def: 0.05, unit: 's' }}
              value={anim.exitStagger ?? 0.05}
              onChange={v => set('animation.exitStagger', v, false)}
              onCommit={() => useProject.getState().commit()}
            />
          </>
        )}
      </Section>
    </>
  );
}
