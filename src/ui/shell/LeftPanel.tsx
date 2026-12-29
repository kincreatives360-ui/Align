import type { PointerEvent as ReactPointerEvent } from 'react';
import { DEFAULT_LEFT_WIDTH, useUi } from '../../state/uiStore';
import { TemplateBrowser } from '../panels/TemplateBrowser';
import { MediaPanel } from '../panels/MediaPanel';
import { ElementsPanel } from '../panels/ElementsPanel';
import { StylesPanel } from '../panels/StylesPanel';
import { LayersPanel } from '../panels/LayersPanel';

/**
 * The left column: Library & Organization (Templates, Media, Elements, Styles & FX, Layers).
 * Supports collapsing via the rail and dragging to resize.
 */
export function LeftPanel() {
  const rail = useUi(s => s.rail);
  const leftOpen = useUi(s => s.leftOpen);

  if (!leftOpen) return null;

  const startResize = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = useUi.getState().leftWidth;
    const onMove = (ev: PointerEvent) => {
      useUi.getState().setLeftWidth(startW + (ev.clientX - startX));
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
    <aside className="panel lp" id="left">
      <div
        className="panel-resizer panel-resizer-r"
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize left panel"
        title="Drag to resize · Double-click to reset"
        onPointerDown={startResize}
        onDoubleClick={() => useUi.getState().setLeftWidth(DEFAULT_LEFT_WIDTH)}
      />
      {rail === 'templates' && <TemplateBrowser />}
      {rail === 'media' && <MediaPanel />}
      {rail === 'elements' && <ElementsPanel />}
      {rail === 'styles' && <StylesPanel />}
      {rail === 'layers' && <LayersPanel />}
    </aside>
  );
}
