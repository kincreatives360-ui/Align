import { useUi } from '../../state/uiStore';
import { TemplateBrowser } from '../panels/TemplateBrowser';
import { ControlsPanel } from '../panels/ControlsPanel';
import { StylesPanel } from '../panels/StylesPanel';
import { MaterialsPanel } from '../panels/MaterialsPanel';
import { MediaPanel } from '../panels/MediaPanel';
import { VisualPanel } from '../panels/VisualPanel';
import { ProjectPanel } from '../panels/ProjectPanel';
import { ExportPanel } from '../panels/ExportPanel';
import { TransitionPanel } from '../panels/TransitionPanel';
import { TextPanel } from '../panels/TextPanel';

const TABS = [
  { id: 'templates', label: 'Templates' },
  { id: 'controls', label: 'Controls' },
  { id: 'styles', label: 'Styles' },
  { id: 'materials', label: 'Materials' },
  { id: 'media', label: 'Media' },
  { id: 'visual', label: 'Visual' },
  { id: 'project', label: 'Project' },
  { id: 'export', label: 'Export' },
] as const;

/**
 * Compact tabbed bottom drawer shown only on mobile viewports (<= 860px),
 * replacing the two stacked sidebars so the canvas and timeline remain visible.
 */
export function MobileDrawer() {
  const mobileTab = useUi(s => s.mobileTab);
  const open = useUi(s => s.mobileDrawerOpen);
  const rail = useUi(s => s.rail);
  const transitionShotId = useUi(s => s.transitionShotId);

  return (
    <section
      className={`panel mob-drawer${open ? ' open' : ''}`}
      aria-label="Mobile inspector drawer"
    >
      <div className="mob-drawer-bar">
        <div className="mob-drawer-tabs" role="tablist" aria-label="Inspector tabs">
          {TABS.map(tab => {
            const active = mobileTab === tab.id && !(rail === 'text' && tab.id === 'controls');
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`mob-tab${active ? ' on' : ''}`}
                onClick={() => {
                  if (tab.id === 'controls') useUi.getState().setRail('motion');
                  useUi.getState().setMobileTab(tab.id);
                }}
              >
                {tab.label}
              </button>
            );
          })}
          <button
            type="button"
            role="tab"
            aria-selected={rail === 'text' && mobileTab === 'controls'}
            className={`mob-tab${rail === 'text' && mobileTab === 'controls' ? ' on' : ''}`}
            onClick={() => {
              useUi.getState().setRail('text');
              useUi.getState().setMobileTab('controls');
            }}
          >
            Text
          </button>
        </div>

        <button
          type="button"
          className="ib ghost mob-toggle"
          aria-expanded={open}
          aria-label={open ? 'Collapse inspector drawer' : 'Expand inspector drawer'}
          onClick={() => useUi.getState().setMobileDrawerOpen(!open)}
        >
          {open ? '▾' : '▴'}
        </button>
      </div>

      {open && (
        <div className="mob-drawer-body">
          {transitionShotId && mobileTab === 'visual' ? (
            <TransitionPanel />
          ) : mobileTab === 'templates' ? (
            <TemplateBrowser />
          ) : mobileTab === 'controls' ? (
            rail === 'text' ? <TextPanel /> : <ControlsPanel />
          ) : mobileTab === 'styles' ? (
            <StylesPanel />
          ) : mobileTab === 'materials' ? (
            <MaterialsPanel />
          ) : mobileTab === 'media' ? (
            <MediaPanel />
          ) : mobileTab === 'visual' ? (
            <VisualPanel />
          ) : mobileTab === 'project' ? (
            <ProjectPanel />
          ) : (
            <ExportPanel />
          )}
        </div>
      )}
    </section>
  );
}
