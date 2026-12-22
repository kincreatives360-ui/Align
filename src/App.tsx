import type { CSSProperties } from 'react';
import { Header } from './ui/shell/Header';
import { LeftPanel } from './ui/shell/LeftPanel';
import { RightPanel } from './ui/shell/RightPanel';
import { MobileDrawer } from './ui/shell/MobileDrawer';
import { Stage } from './ui/shell/Stage';
import { FileInputs } from './ui/shell/FileInputs';
import { Toast } from './ui/shell/Toast';
import { DropOverlay } from './ui/shell/DropOverlay';
import { ModalHost } from './ui/shell/ModalHost';
import { Tour } from './ui/shell/Tour';
import { useProjectState } from './ui/hooks/useProject';
import { useTheme } from './ui/hooks/useTheme';
import { useShortcuts } from './ui/hooks/useShortcuts';
import { useDragDrop } from './ui/hooks/useDragDrop';
import { useUi } from './state/uiStore';

/**
 * The whole screen. Five-column desktop body: left rail, resizable/collapsible
 * left panel, centre stage, resizable/collapsible right panel, and right rail.
 */
export default function App() {
  const theme = useProjectState(s => s.theme);
  const leftOpen = useUi(s => s.leftOpen);
  const leftWidth = useUi(s => s.leftWidth);
  const rightOpen = useUi(s => s.rightOpen);
  const rightWidth = useUi(s => s.rightWidth);
  const transitionShotId = useUi(s => s.transitionShotId);
  const hasRight = rightOpen || Boolean(transitionShotId);

  useTheme(theme);
  useShortcuts();
  useDragDrop();

  const bodyClass = [
    'body',
    !leftOpen ? 'lp-closed' : '',
    !hasRight ? 'rp-closed' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const bodyStyle = {
    '--lp-w': `${leftWidth}px`,
    '--rp-w': `${rightWidth}px`,
  } as CSSProperties;

  return (
    <div className="app">
      <Header />
      <div className={bodyClass} style={bodyStyle}>
        <LeftPanel />
        <Stage />
        <RightPanel />
        <MobileDrawer />
      </div>

      <FileInputs />
      <Toast />
      <DropOverlay />
      <ModalHost />
      <Tour />
    </div>
  );
}
