import type { PointerEvent as ReactPointerEvent } from 'react';
import { DEFAULT_RIGHT_WIDTH, useUi } from '../../state/uiStore';
import { useProject } from '../../state/store';
import { getActiveShotIndex } from '../../state/shots';
import { VisualPanel } from '../panels/VisualPanel';
import { ControlsPanel } from '../panels/ControlsPanel';
import { LayerInspector } from '../panels/LayerInspector';
import { TransitionPanel } from '../panels/TransitionPanel';
import { CardParameterPanel } from '../panels/CardParameterPanel';
import { PanelTabs } from './PanelTabs';

/**
 * The right-hand context-aware inspector:
 * - Transition selected -> TransitionPanel
 * - Shot layer selected -> LayerInspector
 * - Card selected -> CardParameterPanel
 * - Scene default -> Look (VisualPanel) & Motion (ControlsPanel)
 */
export function RightPanel() {
  const tab = useUi(s => s.rightTab);
  const rightOpen = useUi(s => s.rightOpen);
  const transitionShotId = useUi(s => s.transitionShotId);
  const selectedLayerId = useUi(s => s.selectedLayerId);
  const canvasSelection = useUi(s => s.canvasSelection);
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
      ) : selectedLayer ? (
        <LayerInspector layer={selectedLayer} />
      ) : canvasSelection?.kind === 'card' ? (
        <CardParameterPanel />
      ) : (
        <>
          <PanelTabs
            tabs={[
              { id: 'look', label: 'Look' },
              { id: 'motion', label: 'Motion' },
            ]}
            value={tab}
            onChange={id => useUi.getState().setRightTab(id as 'look' | 'motion')}
          />
          {tab === 'motion' ? <ControlsPanel /> : <VisualPanel />}
        </>
      )}
    </aside>
  );
}
