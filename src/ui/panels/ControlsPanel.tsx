import { useProject } from '../../state/store';
import { byId } from '../../templates/registry';
import { controlGroups } from '../../templates/params';
import { Section } from '../controls/Section';
import { ControlRenderer } from '../controls/ControlRenderer';
import { SolarElementsSection } from './SolarElementsSection';
import { KeyframesSection } from './KeyframesSection';
import { CardBehaviorsSection } from './CardBehaviorsSection';
import { CameraStopsSection } from './CameraStopsSection';
import { getPath } from '../../state/path';
import { setPath } from '../../state/path';
import type { ControlDef } from '../../state/controls';

/** The active template's own settings, grouped under collapsible headings. */
export function ControlsPanel() {
  const templateId = useProject(s => s.state.templateId);
  const state = useProject(s => s.state);
  const template = byId(templateId);
  const groups = controlGroups(template);

  const resetGroup = (controls: ControlDef[]) => {
    const keys = new Set<string>();
    for (const control of controls) {
      if (control.type === 'header') continue;
      keys.add(control.path);
    }
    useProject.getState().mutate(s => {
      let next = s;
      for (const path of keys) {
        const control = controls.find(c => c.type !== 'header' && c.path === path);
        if (control && control.type !== 'header') next = setPath(next, path, control.def);
      }
      return next;
    });
    useProject.getState().commit();
  };

  const hasModified = Object.keys(state.params).length > 0;

  const resetAll = () => {
    useProject.getState().mutate(s => ({ ...s, params: {} }));
    useProject.getState().commit();
  };

  return (
    <>
      <p className="hint hint-pad">
        {template.name}
        {template.desc ? ` — ${template.desc}` : ''}
      </p>

      <SolarElementsSection />

      {groups.map((group, groupIndex) => (
        <Section
          key={`${group.id}-${groupIndex}`}
          id={`${group.id}-${groupIndex}`}
          title={group.title}
          subtitle={group.subtitle}
          flat
          modified={group.controls.some(
            c => c.type !== 'header' && (getPath(state, c.path) ?? c.def) !== c.def,
          )}
          onReset={() => resetGroup(group.controls)}
        >
          {group.controls.map((control, i) => (
            <ControlRenderer key={`${group.id}-${i}`} def={control} />
          ))}
        </Section>
      ))}

      <KeyframesSection />
      <CardBehaviorsSection />
      <CameraStopsSection />

      {hasModified && (
        <button
          type="button"
          className="ib panel-full-center mt-xs"
          onClick={resetAll}
        >
          Reset all template controls
        </button>
      )}
    </>
  );
}
