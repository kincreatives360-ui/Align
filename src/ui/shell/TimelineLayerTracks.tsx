import type { PointerEvent as ReactPointerEvent } from 'react';
import { useProject } from '../../state/store';
import { useUi } from '../../state/uiStore';
import { getActiveShotIndex } from '../../state/shots';
import type { ShotSpan } from '../../engine/timing';
import { snapTime } from '../../engine/timelineSnap';
import type { ShotLayer } from '../../state/types';
import { byId } from '../../templates/registry';
import { createShapeLayer, createStyleLayer, createTextLayer, createVectorLayer, nextLayerId } from '../../state/layerDefaults';
import { applyShotLayersWithLookSync } from '../panels/sections';
import { toast } from '../../state/toastStore';
import { EyeIcon, EyeOffIcon } from '../icons/EyeIcon';
import { LockIcon } from '../icons/LockIcon';
import { CloseIcon } from '../icons/CloseIcon';

interface Props {
  activeSpan: ShotSpan | undefined;
  totalDuration: number;
  trackWidthPx: number;
  snapTargets?: number[];
  snapThreshold?: number;
  shotInterior?: boolean;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Expandable per-shot layer sub-tracks (Dope Sheet view) rendered inside
 * the timeline track when `timelineLayersOpen` is enabled.
 */
export function TimelineLayerTracks({
  activeSpan,
  totalDuration,
  trackWidthPx,
  snapTargets = [],
  snapThreshold = 0.08,
  shotInterior = false,
}: Props) {
  const state = useProject(s => s.state);
  const selectedLayerId = useUi(s => s.selectedLayerId);
  const activeIdx = getActiveShotIndex(state);
  const shot = activeSpan?.shot ?? state.shots[activeIdx];
  const layers = shot?.layers ?? [];
  const template = shot ? byId(shot.templateId) : null;

  if (!activeSpan || totalDuration <= 0 || !shot) return null;

  const updateShotLayers = (fn: (prev: ShotLayer[]) => ShotLayer[], commitNow = true) => {
    useProject.getState().mutate(s => {
      const target = s.shots.find(sh => sh.id === shot.id);
      if (!target) return s;
      return applyShotLayersWithLookSync(s, shot.id, fn(target.layers ?? []));
    });
    if (commitNow) useProject.getState().commit();
  };

  const updateLayer = (layerId: string, fn: (l: ShotLayer) => ShotLayer, commitNow = true) => {
    updateShotLayers(prev => prev.map(l => (l.id === layerId ? fn(l) : l)), commitNow);
  };

  const startBarDrag = (
    e: ReactPointerEvent<HTMLDivElement>,
    layer: ShotLayer,
    mode: 'move' | 'in' | 'out',
  ) => {
    e.stopPropagation();
    e.preventDefault();
    useUi.getState().setSelectedLayerId(layer.id);
    if (layer.locked) return;
    const startX = e.clientX;
    const initStart = layer.start;
    const initEnd = layer.end;
    const shotWidthPx = Math.max(20, (activeSpan.duration / totalDuration) * trackWidthPx);

    const onMove = (ev: PointerEvent) => {
      const deltaNorm = (ev.clientX - startX) / shotWidthPx;
      const shouldSnap = useUi.getState().snapToGrid && !ev.shiftKey && snapTargets.length > 0;
      let nextStart = initStart;
      let nextEnd = initEnd;
      if (mode === 'move') {
        const spanLen = initEnd - initStart;
        const rawStart = clamp(initStart + deltaNorm, 0, Math.max(0, 1 - spanLen));
        if (shouldSnap) {
          const seqStart = activeSpan.start + rawStart * activeSpan.duration;
          const snapped = snapTime(seqStart, snapTargets, snapThreshold);
          nextStart = clamp((snapped - activeSpan.start) / Math.max(0.01, activeSpan.duration), 0, Math.max(0, 1 - spanLen));
        } else {
          nextStart = rawStart;
        }
        nextEnd = nextStart + spanLen;
      } else if (mode === 'in') {
        const rawStart = clamp(initStart + deltaNorm, 0, initEnd - 0.05);
        if (shouldSnap) {
          const seqStart = activeSpan.start + rawStart * activeSpan.duration;
          const snapped = snapTime(seqStart, snapTargets, snapThreshold);
          nextStart = clamp((snapped - activeSpan.start) / Math.max(0.01, activeSpan.duration), 0, initEnd - 0.05);
        } else {
          nextStart = rawStart;
        }
      } else {
        const rawEnd = clamp(initEnd + deltaNorm, initStart + 0.05, 1);
        if (shouldSnap) {
          const seqEnd = activeSpan.start + rawEnd * activeSpan.duration;
          const snapped = snapTime(seqEnd, snapTargets, snapThreshold);
          nextEnd = clamp((snapped - activeSpan.start) / Math.max(0.01, activeSpan.duration), initStart + 0.05, 1);
        } else {
          nextEnd = rawEnd;
        }
      }
      updateLayer(
        layer.id,
        l => ({ ...l, start: Number(nextStart.toFixed(3)), end: Number(nextEnd.toFixed(3)) }),
        false,
      );
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('blur', onUp);
      useProject.getState().commit();
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('blur', onUp);
  };

  const copiedLayer = useUi(s => s.copiedLayer);

  const addLayer = (layer: ShotLayer) => {
    updateShotLayers(prev => [...prev, layer]);
    useUi.getState().setSelectedLayerId(layer.id);
    useUi.getState().setRightOpen(true);
  };

  const pasteLayer = () => {
    if (!copiedLayer) return;
    addLayer({
      ...structuredClone(copiedLayer),
      id: nextLayerId(copiedLayer.kind.slice(0, 3)),
      name: `${copiedLayer.name} copy`,
    });
    toast(`Pasted "${copiedLayer.name}"`);
  };

  return (
    <div className="tl-layers" onPointerDown={e => e.stopPropagation()}>
      {shotInterior && (
        <div className="tl-layers-head">
          <span className="tl-layers-title">Shot Layers ({layers.length + 1})</span>
          <div className="tl-layers-add">
            <button type="button" className="chip" onClick={() => addLayer(createTextLayer('Kinetic Type'))}>+ Text</button>
            <button type="button" className="chip" onClick={() => addLayer(createShapeLayer('capsule'))}>+ Shape</button>
            <button type="button" className="chip" onClick={() => addLayer(createVectorLayer('sparkle', 'Sparkle Sticker'))}>+ Sticker</button>
            <button type="button" className="chip" onClick={() => addLayer(createStyleLayer('halftone', false, 'Halftone'))}>+ Style</button>
            {copiedLayer && (
              <button type="button" className="chip on" onClick={pasteLayer} title={`Paste "${copiedLayer.name}"`}>
                Paste
              </button>
            )}
          </div>
        </div>
      )}

      {template && (
        <div className={`tl-layer-row${!selectedLayerId ? ' on' : ''}`}>
          <div
            className={`tl-layer-bar kind-template${!selectedLayerId ? ' on' : ''}`}
            style={{ left: '0%', width: '100%' }}
            title={`Base Template: ${template.name} · Click to edit template controls`}
            onClick={e => {
              e.stopPropagation();
              useUi.getState().setSelectedLayerId(null);
              useUi.getState().setCanvasSelection(null);
              useUi.getState().setRightTab('motion');
            }}
          >
            <span className="tl-layer-lbl">{template.name}</span>
            <span className="tl-layer-tag">template</span>
          </div>
        </div>
      )}

      {layers.map(layer => {
        const leftPct = shotInterior
          ? layer.start * 100
          : ((activeSpan.start + layer.start * activeSpan.duration) / totalDuration) * 100;
        const widthPct = shotInterior
          ? Math.max(4, (layer.end - layer.start) * 100)
          : Math.max(2, (((layer.end - layer.start) * activeSpan.duration) / totalDuration) * 100);
        const isSel = selectedLayerId === layer.id;

        return (
          <div key={layer.id} className={`tl-layer-row${isSel ? ' on' : ''}`}>
            <div
              className={`tl-layer-bar kind-${layer.kind}${isSel ? ' on' : ''}${!layer.visible ? ' muted' : ''}`}
              style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
              title={`${layer.name} (${layer.kind === 'shader' ? 'style' : layer.kind}) · ${Math.round(layer.start * 100)}%–${Math.round(layer.end * 100)}% · Drag to slip or trim`}
              onPointerDown={e => startBarDrag(e, layer, 'move')}
              onClick={e => {
                e.stopPropagation();
                useUi.getState().setSelectedLayerId(layer.id);
                useUi.getState().setRightOpen(true);
              }}
            >
              <div
                className="tl-layer-edge in"
                title="Trim layer start"
                onPointerDown={e => startBarDrag(e, layer, 'in')}
              />
              <button
                type="button"
                className="tl-layer-vis"
                aria-label={layer.visible ? `Hide ${layer.name}` : `Show ${layer.name}`}
                onPointerDown={e => e.stopPropagation()}
                onClick={e => {
                  e.stopPropagation();
                  updateLayer(layer.id, l => ({ ...l, visible: !l.visible }));
                }}
              >
                {layer.visible ? <EyeIcon size={11} /> : <EyeOffIcon size={11} />}
              </button>
              <span className="tl-layer-lbl">{layer.name}</span>
              {layer.animators.length > 0 && (
                <span className="tl-layer-tag">{layer.animators.length} fx</span>
              )}
              {layer.locked && <LockIcon size={10} />}
              <span className="tl-layer-tag">{layer.kind === 'shader' ? 'style' : layer.kind}</span>
              <button
                type="button"
                className="tl-layer-del"
                aria-label={`Delete ${layer.name}`}
                title="Delete layer"
                onPointerDown={e => e.stopPropagation()}
                onClick={e => {
                  e.stopPropagation();
                  updateShotLayers(prev => prev.filter(l => l.id !== layer.id));
                  if (isSel) useUi.getState().setSelectedLayerId(null);
                }}
              >
                <CloseIcon size={10} />
              </button>
              <div
                className="tl-layer-edge out"
                title="Trim layer end"
                onPointerDown={e => startBarDrag(e, layer, 'out')}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
