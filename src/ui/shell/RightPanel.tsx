import { useUi } from '../../state/uiStore';
import { VisualPanel } from '../panels/VisualPanel';
import { ExportPanel } from '../panels/ExportPanel';
import { TransitionPanel } from '../panels/TransitionPanel';
import { PanelTabs } from './PanelTabs';

/** The right-hand inspector: the look, export, or active transition. */
export function RightPanel() {
  const tab = useUi(s => s.rightTab);
  const transitionShotId = useUi(s => s.transitionShotId);

  return (
    <aside className="panel rp" id="right">
      {transitionShotId ? (
        <TransitionPanel />
      ) : (
        <>
          <PanelTabs
            tabs={[
              { id: 'visual', label: 'Visual' },
              { id: 'export', label: 'Export' },
            ]}
            value={tab}
            onChange={id => useUi.getState().setRightTab(id as 'visual' | 'export')}
          />
          {tab === 'visual' ? <VisualPanel /> : <ExportPanel />}
        </>
      )}
    </aside>
  );
}
