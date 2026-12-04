import { useUi } from '../../state/uiStore';
import { VisualPanel } from '../panels/VisualPanel';
import { ExportPanel } from '../panels/ExportPanel';
import { AnimationPanel } from '../panels/AnimationPanel';
import { CompositionPanel } from '../panels/CompositionPanel';
import { PanelTabs } from './PanelTabs';

/** The right-hand inspector: the look, and export. */
export function RightPanel() {
  const tab = useUi(s => s.rightTab);

  return (
    <aside className="panel rp" id="right">
      <PanelTabs
        tabs={[
          { id: 'visual', label: 'Visual' },
          { id: 'composition', label: 'Composition' },
          { id: 'animation', label: 'Animation' },
          { id: 'export', label: 'Export' },
        ]}
        value={tab}
        onChange={id => useUi.getState().setRightTab(id as 'visual' | 'composition' | 'animation' | 'export')}
      />
      {tab === 'visual' ? <VisualPanel /> : tab === 'composition' ? <CompositionPanel /> : tab === 'animation' ? <AnimationPanel /> : <ExportPanel />}
    </aside>
  );
}
