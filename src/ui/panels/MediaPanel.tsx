import { useState } from 'react';
import { useProject } from '../../state/store';
import { useUi } from '../../state/uiStore';
import { getActiveShotIndex } from '../../state/shots';
import { byId } from '../../templates/registry';
import { Section } from '../controls/Section';
import { applyShotLayersWithLookSync } from './sections';
import { EyeIcon, EyeOffIcon } from '../icons/EyeIcon';
import { LockIcon } from '../icons/LockIcon';
import { MediaDropzone } from './MediaDropzone';
import { OrderControls } from './OrderControls';
import { MediaGrid } from './MediaGrid';
import { LibraryPanel } from './LibraryPanel';
import { BuiltinPhotosPreview } from './BuiltinPhotosPreview';

/**
 * Your images, in card order, plus a hierarchical Scene Tree view for
 * inspecting template card slots and shot layers with Lock/Hide controls.
 */
export function MediaPanel() {
  const [view, setView] = useState<'grid' | 'tree'>('grid');
  const state = useProject(s => s.state);
  const selectedLayerId = useUi(s => s.selectedLayerId);
  const canvasSelection = useUi(s => s.canvasSelection);

  const activeIdx = getActiveShotIndex(state);
  const shot = state.shots[activeIdx];
  const template = byId(state.templateId);
  const layers = shot?.layers ?? [];
  const cardCount = Math.min(24, template.fixedN ? template.n : Math.max(1, Number(state.params.count) || template.n));

  const toggleLayerProp = (layerId: string, prop: 'visible' | 'locked') => {
    useProject.getState().mutate(s => {
      const curShot = s.shots[activeIdx];
      if (!curShot) return s;
      const nextLayers = (curShot.layers ?? []).map(l =>
        l.id === layerId ? { ...l, [prop]: !l[prop] } : l,
      );
      return applyShotLayersWithLookSync(s, curShot.id, nextLayers);
    });
    useProject.getState().commit();
  };

  return (
    <>
      <div className="sg mb-sm" role="tablist" aria-label="Media view mode">
        <button
          type="button"
          role="tab"
          aria-selected={view === 'grid'}
          className={view === 'grid' ? 'on' : ''}
          onClick={() => setView('grid')}
        >
          Media grid
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={view === 'tree'}
          className={view === 'tree' ? 'on' : ''}
          onClick={() => setView('tree')}
        >
          Scene tree
        </button>
      </div>

      {view === 'grid' ? (
        <>
          <MediaDropzone />
          <OrderControls />
          <MediaGrid />
          <LibraryPanel />
          <BuiltinPhotosPreview />
        </>
      ) : (
        <>
          <Section id="tree-layers" title={`Shot Layers (${layers.length})`} subtitle={shot?.name ?? 'Shot 1'} flat>
            {layers.length === 0 ? (
              <p className="hint">No overlay layers yet. Add Text, Shape, Sticker, or Pen paths from the timeline or toolbar.</p>
            ) : (
              <div className="layer-list">
                {layers.map(layer => (
                  <div
                    key={layer.id}
                    className={`layer-row${selectedLayerId === layer.id ? ' on' : ''}`}
                    onClick={() => {
                      useUi.getState().setSelectedLayerId(layer.id);
                      useUi.getState().setCanvasSelection({ kind: 'shot-layer', id: layer.id });
                      useUi.getState().setRightTab('visual');
                    }}
                  >
                    <button
                      type="button"
                      className="ib ghost layer-vis"
                      aria-label={layer.visible ? `Hide ${layer.name}` : `Show ${layer.name}`}
                      title={layer.visible ? 'Hide layer' : 'Show layer'}
                      onClick={e => {
                        e.stopPropagation();
                        toggleLayerProp(layer.id, 'visible');
                      }}
                    >
                      {layer.visible ? <EyeIcon size={12} /> : <EyeOffIcon size={12} />}
                    </button>
                    <span className="layer-name">{layer.name}</span>
                    <span className="layer-kind">{layer.kind === 'shader' ? 'style' : layer.kind}</span>
                    <button
                      type="button"
                      className={`ib ghost layer-act${layer.locked ? ' on' : ''}`}
                      aria-pressed={Boolean(layer.locked)}
                      aria-label={layer.locked ? `Unlock ${layer.name}` : `Lock ${layer.name}`}
                      title={layer.locked ? 'Unlock layer' : 'Lock layer'}
                      onClick={e => {
                        e.stopPropagation();
                        toggleLayerProp(layer.id, 'locked');
                      }}
                    >
                      <LockIcon size={11} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </Section>

          <Section id="tree-cards" title={`${template.name} (${cardCount} slots)`} subtitle="Click a card to inspect" flat>
            <div className="layer-list">
              {Array.from({ length: cardCount }, (_, idx) => {
                const isSel = canvasSelection?.kind === 'card' && canvasSelection.index === idx;
                const pinnedId = state.media.pins?.[idx];
                const media = pinnedId
                  ? state.media.images.find(m => m.id === pinnedId)
                  : state.media.images.length > 0
                    ? state.media.images[idx % state.media.images.length]
                    : null;
                const ov = state.style.cardOverrides?.[idx];
                const isHidden = ov?.opacity === 0;

                return (
                  <div
                    key={idx}
                    className={`layer-row${isSel ? ' on' : ''}`}
                    onClick={() => {
                      useUi.getState().setSelectedLayerId(null);
                      useUi.getState().setCanvasSelection({ kind: 'card', index: idx });
                      useUi.getState().setRightTab('cards');
                    }}
                  >
                    <button
                      type="button"
                      className="ib ghost layer-vis"
                      aria-label={isHidden ? `Show Card ${idx + 1}` : `Hide Card ${idx + 1}`}
                      title={isHidden ? 'Show card' : 'Hide card'}
                      onClick={e => {
                        e.stopPropagation();
                        useProject.getState().mutate(s => ({
                          ...s,
                          style: {
                            ...s.style,
                            cardOverrides: {
                              ...(s.style.cardOverrides ?? {}),
                              [idx]: { ...(s.style.cardOverrides?.[idx] ?? {}), opacity: isHidden ? 1 : 0 },
                            },
                          },
                        }));
                        useProject.getState().commit();
                      }}
                    >
                      {isHidden ? <EyeOffIcon size={12} /> : <EyeIcon size={12} />}
                    </button>
                    <span className="layer-name">
                      Card {String(idx + 1).padStart(2, '0')}
                      {media ? ` · ${media.name}` : ''}
                    </span>
                    {pinnedId && <span className="layer-kind">pin</span>}
                  </div>
                );
              })}
            </div>
          </Section>
        </>
      )}
    </>
  );
}
