import type { PointerEvent as ReactPointerEvent } from 'react';
import { DEFAULT_RIGHT_WIDTH, useUi } from '../../state/uiStore';
import { useProject } from '../../state/store';
import { getActiveShotIndex } from '../../state/shots';
import { VisualPanel } from '../panels/VisualPanel';
import { LayerInspector } from '../panels/LayerInspector';
import { ExportPanel } from '../panels/ExportPanel';
import { TransitionPanel } from '../panels/TransitionPanel';
import { CardParameterPanel } from '../panels/CardParameterPanel';
import { PanelTabs } from './PanelTabs';

/** The right-hand inspector: context-aware layer/look, export, or active transition. Collapsible and resizable. */
export function RightPanel() {
  const tab = useUi(s => s.rightTab);
  const rightOpen = useUi(s => s.rightOpen);
  const transitionShotId = useUi(s => s.transitionShotId);
  const selectedLayerId = useUi(s => s.selectedLayerId);
  const selectedLayer = useProject(s => {
    if (!selectedLayerId) return null;
    const activeShot = s.state.shots[getActiveShotIndex(s.state)];
    return (activeShot?.layers ?? []).find(l => l.id === selectedLayerId) ?? null;
  });

  if (!rightOpen && !transitionShotId) return null;

  const startResize = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = useUi.getState().rightWidth;
    const onMove = (ev: PointerEvent) => {
      useUi.getState().setRightWidth(startW + (startX - ev.clientX));
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('blur', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('blur', onUp);
  };

  return (
    <aside className="panel rp" id="right">
      <div
        className="panel-resizer panel-resizer-l"
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize right panel"
        title="Drag to resize · Double-click to reset"
        onPointerDown={startResize}
        onDoubleClick={() => useUi.getState().setRightWidth(DEFAULT_RIGHT_WIDTH)}
      />
      {transitionShotId ? (
        <TransitionPanel />
      ) : (
        <>
<PanelTabs
              tabs={[
                { id: 'visual', label: 'Visual' },
                { id: 'export', label: 'Export' },
                { id: 'cards', label: 'Cards' },
              ]}
              value={tab}
              onChange={id => useUi.getState().setRightTab(id as 'visual' | 'export' | 'cards')}
            />
            {tab === 'visual'
              ? (selectedLayer ? <LayerInspector layer={selectedLayer} /> : <VisualPanel />)
              : tab === 'cards'
                ? <CardParameterPanel />
                : <ExportPanel />}
        </>
      )}
    </aside>
  );
}
