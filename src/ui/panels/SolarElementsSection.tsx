import { useEffect, useRef, useState } from 'react';
import { useProject } from '../../state/store';
import { useUi } from '../../state/uiStore';
import { byId } from '../../templates/registry';
import { CloseIcon } from '../icons/CloseIcon';
import {
  applyAlignParamsToDef,
  getMediaImagePool,
  onSurfaceTemplateLoaded,
  resolveSurfaceDefinition,
} from '../../templates/surface/surfaceBridge';
import { generateUniLayers, resolveUniLayers } from '../../templates/surface/solar/layerGeneration';
import { DEFAULT_SOLAR_IMAGES } from '../../templates/surface/solar/constants';
import { SHAPE_BUILTIN } from '../../templates/surface/solar/shapes';
import type { UniLayerSpec } from '../../templates/surface/solar/types';
import { Section } from '../controls/Section';
import { Row } from '../controls/Row';
import { TextInput } from '../controls/TextInput';
import { ColorInput } from '../controls/ColorInput';
import { Segmented } from '../controls/Segmented';
import { Select } from '../controls/Select';
import { Slider } from '../controls/Slider';
import { Toggle } from '../controls/Toggle';

const KIND_LABELS: Record<UniLayerSpec['kind'], string> = {
  pill: 'Pill',
  text: 'Text',
  image: 'Image',
  shape: 'Shape',
  logo: 'Logo',
};

function layerSummary(layer: UniLayerSpec, idx: number): string {
  const o = layer.o ?? {};
  if (layer.kind === 'text' || layer.kind === 'pill') {
    return String(o.text || KIND_LABELS[layer.kind]);
  }
  if (layer.kind === 'shape') {
    return String(o.visualShape || o.src || 'Shape').replace(/^builtin:/i, '');
  }
  if (layer.kind === 'image') {
    return `Image ${idx + 1}`;
  }
  return `Logo ${idx + 1}`;
}

function createLayer(kind: UniLayerSpec['kind'], idx: number, imagePool: string[]): UniLayerSpec {
  const angle = (idx * 1.15) % (Math.PI * 2);
  const px = Number((Math.cos(angle) * 2.2).toFixed(2));
  const py = Number((Math.sin(angle) * 1.4).toFixed(2));
  const o: Record<string, unknown> =
    kind === 'image'
      ? { src: imagePool[(idx + 1) % imagePool.length] || DEFAULT_SOLAR_IMAGES[0], radius: 12 }
      : kind === 'logo'
        ? { src: '/surface-mark.svg' }
        : kind === 'shape'
          ? { visualShape: 'Sparkle', fillColor: '#ffffff', fill: 'solid' }
          : kind === 'pill'
            ? { text: 'Surface', fill: 'glass', color: '#ffffff', radius: 100 }
            : { text: 'MOTION', color: '#ffffff', weight: '600', role: 'headline' };

  return {
    id: `uni-el-${Date.now()}-${idx}`,
    slot: idx,
    kind,
    pos: { x: px, y: py },
    front: true,
    scale: 100,
    zs: 0.65,
    o,
  };
}

export function SolarElementsSection() {
  const state = useProject(s => s.state);
  const canvasSelection = useUi(s => s.canvasSelection);
  const [, setTick] = useState(0);
  const [openId, setOpenId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const uploadTargetRef = useRef<string | null>(null);

  useEffect(() => onSurfaceTemplateLoaded(() => setTick(t => t + 1)), []);

  useEffect(() => {
    if (canvasSelection?.kind === 'solar-layer' && canvasSelection.id) {
      setOpenId(canvasSelection.id);
    }
  }, [canvasSelection]);

  const tpl = byId(state.templateId);
  if (!tpl.surface || tpl.surface.familyId !== 'universe') return null;

  const rawDef = resolveSurfaceDefinition(
    tpl.id,
    tpl.surface.familyId,
    tpl.name,
    tpl.surface.file,
  );
  if (!rawDef) return null;

  const def = applyAlignParamsToDef(rawDef, state);
  const imagePool = getMediaImagePool(state.media);
  const layers = resolveUniLayers(def, imagePool);

  const commitLayers = (nextLayers: UniLayerSpec[], commitNow = true) => {
    useProject.getState().mutate(s => ({
      ...s,
      params: {
        ...s.params,
        uniLayersJson: JSON.stringify(nextLayers),
        uniCount: nextLayers.length,
      },
    }));
    if (commitNow) useProject.getState().commit();
  };

  const updateLayer = (
    id: string,
    updater: (layer: UniLayerSpec) => UniLayerSpec,
    commitNow = false,
  ) => {
    commitLayers(
      layers.map(l => (l.id === id ? updater(l) : l)),
      commitNow,
    );
  };

  const addLayer = (kind: UniLayerSpec['kind']) => {
    const fresh = createLayer(kind, layers.length, imagePool);
    commitLayers([...layers, fresh], true);
    setOpenId(fresh.id);
  };

  const removeLayer = (id: string) => {
    commitLayers(
      layers.filter(l => l.id !== id),
      true,
    );
    if (openId === id) setOpenId(null);
  };

  const handleRegenerate = () => {
    const nextSeed = Number(state.params.uniSeed ?? def.params?.uniSeed?.value ?? 0) + 1;
    const count = Math.max(1, Math.min(20, layers.length || 6));
    const generated = generateUniLayers(def, nextSeed, count, imagePool);
    useProject.getState().mutate(s => ({
      ...s,
      params: {
        ...s.params,
        uniSeed: nextSeed,
        uniLayersJson: JSON.stringify(generated),
        uniCount: generated.length,
      },
    }));
    useProject.getState().commit();
    setOpenId(null);
  };

  const handleReset = () => {
    useProject.getState().mutate(s => {
      const nextParams = { ...s.params };
      delete nextParams.uniLayersJson;
      delete nextParams.uniCount;
      delete nextParams.uniSeed;
      return { ...s, params: nextParams };
    });
    useProject.getState().commit();
    setOpenId(null);
  };

  const mediaPool = getMediaImagePool(state.media);
  const bankThumbs = Array.from(new Set([...mediaPool, ...DEFAULT_SOLAR_IMAGES])).slice(0, 12);

  return (
    <Section
      id="solar-elements"
      title="Orbiting Elements"
      subtitle={`${layers.length}`}
      flat
      modified={typeof state.params.uniLayersJson === 'string'}
      onReset={handleReset}
    >
      <input
        ref={fileRef}
        type="file"
        accept="image/*,.svg"
        hidden
        onChange={e => {
          const file = e.target.files?.[0];
          const targetId = uploadTargetRef.current;
          if (!file || !targetId) return;
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === 'string') {
              const src = reader.result;
              updateLayer(
                targetId,
                l => ({ ...l, o: { ...(l.o ?? {}), src } }),
                true,
              );
            }
          };
          reader.readAsDataURL(file);
          e.target.value = '';
        }}
      />

      <div className="solar-el-add">
        {(['pill', 'text', 'image', 'shape', 'logo'] as const).map(kind => (
          <button
            key={kind}
            type="button"
            className="ib solar-el-add-btn"
            onClick={() => addLayer(kind)}
            title={`Add ${KIND_LABELS[kind]} element`}
          >
            + {KIND_LABELS[kind]}
          </button>
        ))}
      </div>

      <div className="solar-el-list">
        {layers.map((layer, idx) => {
          const isOpen = openId === layer.id;
          const o = layer.o ?? {};
          const frontMode = layer.front === true ? 'front' : layer.front === false ? 'back' : 'auto';
          const pillFill = String(o.fill || 'glass');
          const gradCfg = (o.fillGrad as { g?: boolean; c1?: string; c2?: string } | undefined) ?? {};
          const pillFillMode = pillFill === 'glass' ? 'glass' : gradCfg.g ? 'gradient' : 'solid';

          return (
            <div key={layer.id} className="solar-el-card">
              <div
                className="solar-el-head"
                onClick={() => setOpenId(isOpen ? null : layer.id)}
              >
                <span className="solar-el-kind">
                  {KIND_LABELS[layer.kind]}
                </span>
                <span className="solar-el-name">
                  {layerSummary(layer, idx)}
                </span>
                <span className="solar-el-depth">
                  {frontMode === 'front' ? 'Front' : frontMode === 'back' ? 'Back' : 'Auto'}
                </span>
                <button
                  type="button"
                  className="ib solar-el-del"
                  aria-label={`Delete ${layerSummary(layer, idx)}`}
                  title="Remove element"
                  onClick={e => {
                    e.stopPropagation();
                    removeLayer(layer.id);
                  }}
                >
                  <CloseIcon size={11} />
                </button>
              </div>

              {isOpen && (
                <div className="solar-el-body">
                  {layer.kind === 'image' && (
                    <>
                      <Row label="Replace">
                        <button
                          type="button"
                          className="ib solar-el-full"
                          onClick={() => {
                            uploadTargetRef.current = layer.id;
                            fileRef.current?.click();
                          }}
                        >
                          Upload image…
                        </button>
                      </Row>
                      <div className="solar-el-thumbs">
                        {bankThumbs.map(src => {
                          const active = String(o.src || '') === src;
                          return (
                            <button
                              key={src}
                              type="button"
                              title="Use this image"
                              className={`solar-el-thumb${active ? ' on' : ''}`}
                              onClick={() =>
                                updateLayer(
                                  layer.id,
                                  l => ({ ...l, o: { ...(l.o ?? {}), src } }),
                                  true,
                                )
                              }
                            >
                              <img src={src} alt={`Layer: ${layerSummary(layer, idx)}`} loading="lazy" decoding="async" />
                            </button>
                          );
                        })}
                      </div>
                      <Slider
                        def={{
                          type: 'range',
                          path: '',
                          label: 'Radius',
                          min: 0,
                          max: 100,
                          step: 1,
                          def: 12,
                          format: 'percent',
                        }}
                        value={Number(o.radius ?? 12)}
                        onChange={v =>
                          updateLayer(layer.id, l => ({ ...l, o: { ...(l.o ?? {}), radius: v } }))
                        }
                        onCommit={() => useProject.getState().commit()}
                      />
                    </>
                  )}

                  {layer.kind === 'text' && (
                    <>
                      <TextInput
                        def={{ type: 'text', path: '', label: 'Text', def: 'MOTION' }}
                        value={String(o.text ?? '')}
                        onChange={v =>
                          updateLayer(layer.id, l => ({ ...l, o: { ...(l.o ?? {}), text: v } }))
                        }
                        onCommit={() => useProject.getState().commit()}
                      />
                      <ColorInput
                        def={{ type: 'color', path: '', label: 'Color', def: '#ffffff' }}
                        value={String(o.color ?? '#ffffff')}
                        onChange={v =>
                          updateLayer(layer.id, l => ({ ...l, o: { ...(l.o ?? {}), color: v } }))
                        }
                        onCommit={() => useProject.getState().commit()}
                      />
                      <Segmented
                        def={{
                          type: 'segment',
                          path: '',
                          label: 'Role',
                          def: 'headline',
                          options: [
                            { value: 'hero', label: 'Hero' },
                            { value: 'headline', label: 'Headline' },
                            { value: 'body', label: 'Body' },
                          ],
                        }}
                        value={String(o.role ?? 'headline')}
                        onChange={v =>
                          updateLayer(layer.id, l => ({ ...l, o: { ...(l.o ?? {}), role: v } }))
                        }
                        onCommit={() => useProject.getState().commit()}
                      />
                      <Select
                        def={{
                          type: 'select',
                          path: '',
                          label: 'Weight',
                          def: '600',
                          options: [
                            { value: '400', label: 'Regular (400)' },
                            { value: '500', label: 'Medium (500)' },
                            { value: '600', label: 'SemiBold (600)' },
                            { value: '700', label: 'Bold (700)' },
                          ],
                        }}
                        value={String(o.weight ?? '600')}
                        onChange={v =>
                          updateLayer(layer.id, l => ({ ...l, o: { ...(l.o ?? {}), weight: v } }))
                        }
                        onCommit={() => useProject.getState().commit()}
                      />
                    </>
                  )}

                  {layer.kind === 'pill' && (
                    <>
                      <TextInput
                        def={{ type: 'text', path: '', label: 'Text', def: 'Surface' }}
                        value={String(o.text ?? '')}
                        onChange={v =>
                          updateLayer(layer.id, l => ({ ...l, o: { ...(l.o ?? {}), text: v } }))
                        }
                        onCommit={() => useProject.getState().commit()}
                      />
                      <Segmented
                        def={{
                          type: 'segment',
                          path: '',
                          label: 'Fill',
                          def: 'glass',
                          options: [
                            { value: 'glass', label: 'Glass' },
                            { value: 'solid', label: 'Solid' },
                            { value: 'gradient', label: 'Gradient' },
                          ],
                        }}
                        value={pillFillMode}
                        onChange={v =>
                          updateLayer(layer.id, l => {
                            const nextO = { ...(l.o ?? {}) };
                            if (v === 'glass') {
                              nextO.fill = 'glass';
                              nextO.fillGrad = { ...(gradCfg ?? {}), g: false };
                            } else if (v === 'gradient') {
                              nextO.fill = 'solid';
                              nextO.fillGrad = {
                                g: true,
                                c1: gradCfg.c1 || '#7ee8a2',
                                c2: gradCfg.c2 || '#21bdff',
                              };
                            } else {
                              nextO.fill = 'solid';
                              nextO.fillGrad = { ...(gradCfg ?? {}), g: false };
                            }
                            return { ...l, o: nextO };
                          })
                        }
                        onCommit={() => useProject.getState().commit()}
                      />
                      {pillFillMode === 'solid' && (
                        <ColorInput
                          def={{ type: 'color', path: '', label: 'Fill color', def: '#ffffff' }}
                          value={String(o.fillColor ?? '#ffffff')}
                          onChange={v =>
                            updateLayer(layer.id, l => ({ ...l, o: { ...(l.o ?? {}), fillColor: v } }))
                          }
                          onCommit={() => useProject.getState().commit()}
                        />
                      )}
                      {pillFillMode === 'gradient' && (
                        <>
                          <ColorInput
                            def={{ type: 'color', path: '', label: 'Start', def: '#7ee8a2' }}
                            value={String(gradCfg.c1 ?? '#7ee8a2')}
                            onChange={v =>
                              updateLayer(layer.id, l => ({
                                ...l,
                                o: { ...(l.o ?? {}), fillGrad: { ...gradCfg, g: true, c1: v } },
                              }))
                            }
                            onCommit={() => useProject.getState().commit()}
                          />
                          <ColorInput
                            def={{ type: 'color', path: '', label: 'End', def: '#21bdff' }}
                            value={String(gradCfg.c2 ?? '#21bdff')}
                            onChange={v =>
                              updateLayer(layer.id, l => ({
                                ...l,
                                o: { ...(l.o ?? {}), fillGrad: { ...gradCfg, g: true, c2: v } },
                              }))
                            }
                            onCommit={() => useProject.getState().commit()}
                          />
                        </>
                      )}
                      <ColorInput
                        def={{ type: 'color', path: '', label: 'Text color', def: '#ffffff' }}
                        value={String(o.color ?? '#ffffff')}
                        onChange={v =>
                          updateLayer(layer.id, l => ({ ...l, o: { ...(l.o ?? {}), color: v } }))
                        }
                        onCommit={() => useProject.getState().commit()}
                      />
                      <Slider
                        def={{
                          type: 'range',
                          path: '',
                          label: 'Radius',
                          min: 0,
                          max: 100,
                          step: 1,
                          def: 100,
                          format: 'percent',
                        }}
                        value={Number(o.radius ?? 100)}
                        onChange={v =>
                          updateLayer(layer.id, l => ({ ...l, o: { ...(l.o ?? {}), radius: v } }))
                        }
                        onCommit={() => useProject.getState().commit()}
                      />
                      <Toggle
                        def={{ type: 'toggle', path: '', label: 'Mark icon', def: false }}
                        value={Boolean(o.iconOn)}
                        onChange={v =>
                          updateLayer(
                            layer.id,
                            l => ({
                              ...l,
                              o: {
                                ...(l.o ?? {}),
                                iconOn: v,
                                icon: v ? String(o.icon || '/surface-mark.svg') : o.icon,
                              },
                            }),
                            true,
                          )
                        }
                        onCommit={() => useProject.getState().commit()}
                      />
                    </>
                  )}

                  {layer.kind === 'shape' && (
                    <>
                      <Select
                        def={{
                          type: 'select',
                          path: '',
                          label: 'Shape',
                          def: 'Sparkle',
                          options: SHAPE_BUILTIN.map(s => ({ value: s.label, label: s.label })),
                        }}
                        value={String(o.visualShape || String(o.src || 'Sparkle').replace(/^builtin:/i, ''))}
                        onChange={v =>
                          updateLayer(layer.id, l => ({
                            ...l,
                            o: { ...(l.o ?? {}), visualShape: v },
                          }))
                        }
                        onCommit={() => useProject.getState().commit()}
                      />
                      <Segmented
                        def={{
                          type: 'segment',
                          path: '',
                          label: 'Fill',
                          def: 'solid',
                          options: [
                            { value: 'glass', label: 'Glass' },
                            { value: 'solid', label: 'Solid' },
                          ],
                        }}
                        value={String(o.fill ?? 'solid')}
                        onChange={v =>
                          updateLayer(layer.id, l => ({ ...l, o: { ...(l.o ?? {}), fill: v } }))
                        }
                        onCommit={() => useProject.getState().commit()}
                      />
                      <ColorInput
                        def={{ type: 'color', path: '', label: 'Color', def: '#ffffff' }}
                        value={String(o.fillColor ?? '#ffffff')}
                        onChange={v =>
                          updateLayer(layer.id, l => ({ ...l, o: { ...(l.o ?? {}), fillColor: v } }))
                        }
                        onCommit={() => useProject.getState().commit()}
                      />
                    </>
                  )}

                  {layer.kind === 'logo' && (
                    <Row label="Logo">
                      <div className="solar-el-logo-row">
                        <button
                          type="button"
                          className="ib solar-el-logo-upload"
                          onClick={() => {
                            uploadTargetRef.current = layer.id;
                            fileRef.current?.click();
                          }}
                        >
                          Upload…
                        </button>
                        <button
                          type="button"
                          className="ib"
                          onClick={() =>
                            updateLayer(
                              layer.id,
                              l => ({ ...l, o: { ...(l.o ?? {}), src: '/surface-mark.svg' } }),
                              true,
                            )
                          }
                        >
                          Default
                        </button>
                      </div>
                    </Row>
                  )}

                  <Segmented
                    def={{
                      type: 'segment',
                      path: '',
                      label: 'Layer',
                      def: 'auto',
                      options: [
                        { value: 'auto', label: 'Auto' },
                        { value: 'front', label: 'Front' },
                        { value: 'back', label: 'Back' },
                      ],
                    }}
                    value={frontMode}
                    onChange={v =>
                      updateLayer(layer.id, l => ({
                        ...l,
                        front: v === 'front' ? true : v === 'back' ? false : null,
                      }))
                    }
                    onCommit={() => useProject.getState().commit()}
                  />
                  <Slider
                    def={{
                      type: 'range',
                      path: '',
                      label: 'Pos X',
                      min: -4,
                      max: 4,
                      step: 0.05,
                      def: 0,
                    }}
                    value={Number(layer.pos?.x ?? 0)}
                    onChange={v =>
                      updateLayer(layer.id, l => ({
                        ...l,
                        pos: { x: v, y: Number(l.pos?.y ?? 0) },
                      }))
                    }
                    onCommit={() => useProject.getState().commit()}
                  />
                  <Slider
                    def={{
                      type: 'range',
                      path: '',
                      label: 'Pos Y',
                      min: -3,
                      max: 3,
                      step: 0.05,
                      def: 0,
                    }}
                    value={Number(layer.pos?.y ?? 0)}
                    onChange={v =>
                      updateLayer(layer.id, l => ({
                        ...l,
                        pos: { x: Number(l.pos?.x ?? 0), y: v },
                      }))
                    }
                    onCommit={() => useProject.getState().commit()}
                  />
                  <Slider
                    def={{
                      type: 'range',
                      path: '',
                      label: 'Scale',
                      min: 30,
                      max: 200,
                      step: 1,
                      def: 100,
                      format: 'percent',
                    }}
                    value={Number(layer.scale ?? 100)}
                    onChange={v => updateLayer(layer.id, l => ({ ...l, scale: v }))}
                    onCommit={() => useProject.getState().commit()}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>

      <button
        type="button"
        className="ib solar-el-regen"
        onClick={handleRegenerate}
      >
        Regenerate elements
      </button>
    </Section>
  );
}
