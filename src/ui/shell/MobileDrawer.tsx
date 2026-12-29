import { useUi } from '../../state/uiStore';
import { TemplateBrowser } from '../panels/TemplateBrowser';
import { MediaPanel } from '../panels/MediaPanel';
import { ElementsPanel } from '../panels/ElementsPanel';
import { StylesPanel } from '../panels/StylesPanel';
import { LayersPanel } from '../panels/LayersPanel';
import { ControlsPanel } from '../panels/ControlsPanel';
import { VisualPanel } from '../panels/VisualPanel';
import { ExportPanel } from '../panels/ExportPanel';
import { TransitionPanel } from '../panels/TransitionPanel';

const TABS = [
  { id: 'templates', label: 'Templates' },
  { id: 'media', label: 'Media' },
  { id: 'elements', label: 'Elements' },
  { id: 'styles', label: 'Styles' },
  { id: 'layers', label: 'Layers' },
  { id: 'motion', label: 'Motion' },
  { id: 'look', label: 'Look' },
  { id: 'export', label: 'Export' },
] as const;

/**
 * Compact tabbed bottom drawer shown only on mobile viewports (<= 860px),
 * replacing the two stacked sidebars so the canvas and timeline remain visible.
 */
export function MobileDrawer() {
  const mobileTab = useUi(s => s.mobileTab);
  const open = useUi(s => s.mobileDrawerOpen);
  const transitionShotId = useUi(s => s.transitionShotId);

  return (
    <section
      className={`panel mob-drawer${open ? ' open' : ''}`}
      aria-label="Mobile inspector drawer"
    >
      <div className="mob-drawer-bar">
        <div className="mob-drawer-tabs" role="tablist" aria-label="Inspector tabs">
          {TABS.map(tab => {
            const active = mobileTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`mob-tab${active ? ' on' : ''}`}
                onClick={() => useUi.getState().setMobileTab(tab.id)}
              >
                {tab.label}
              </button>
            );
          })}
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
          {transitionShotId && mobileTab === 'look' ? (
            <TransitionPanel />
          ) : mobileTab === 'templates' ? (
            <TemplateBrowser />
          ) : mobileTab === 'media' ? (
            <MediaPanel />
          ) : mobileTab === 'elements' ? (
            <ElementsPanel />
          ) : mobileTab === 'styles' ? (
            <StylesPanel />
          ) : mobileTab === 'layers' ? (
            <LayersPanel />
          ) : mobileTab === 'motion' ? (
            <ControlsPanel />
          ) : mobileTab === 'look' ? (
            <VisualPanel />
          ) : (
            <ExportPanel />
          )}
        </div>
      )}
    </section>
  );
}
