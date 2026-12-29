import { useProject } from '../../state/store';
import { useUi } from '../../state/uiStore';
import { getActiveShotIndex } from '../../state/shots';
import { setPath } from '../../state/path';
import type { ShotLayer, StyleStackEntry } from '../../state/types';
import { STYLES_SECTIONS } from './sections';
import { SHADER_CATALOG, SHADER_RECIPES } from '../../render/shaderPipeline';
import { MATERIAL_CATALOG } from '../../engine/kineticLayerRenderer';
import { Section } from '../controls/Section';
import { Row } from '../controls/Row';
import { Slider } from '../controls/Slider';
import { Select } from '../controls/Select';
import { Toggle } from '../controls/Toggle';
import { ControlRenderer } from '../controls/ControlRenderer';
import { ColorInput } from '../controls/ColorInput';
import { BackIcon } from '../icons/BackIcon';
import { CopyIcon } from '../icons/CopyIcon';
import { CloseIcon } from '../icons/CloseIcon';
import { toast } from '../../state/toastStore';
import { createDefaultAnimator } from '../../state/layerDefaults';
import { ANIMATOR_CATALOG, EASING_OPTIONS } from '../../engine/layerAnimators';
import { byTextPresetId } from '../../templates/textPresets';

interface Props {
  layer: ShotLayer;
}

/**
 * Context-aware Right Panel inspector for the currently selected ShotLayer
 * (Style/Adjustment layer with stacked styles, Kinetic Text, Shape, or Media).
 */
export function LayerInspector({ layer }: Props) {
  const updateLayer = (fn: (l: ShotLayer) => ShotLayer, commitNow = true) => {
    useProject.getState().mutate(s => {
      const idx = getActiveShotIndex(s);
      return {
        ...s,
        shots: s.shots.map((sh, i) =>
          i === idx
            ? { ...sh, layers: (sh.layers ?? []).map(l => (l.id === layer.id ? fn(l) : l)) }
            : sh,
        ),
      };
    });
    if (commitNow) useProject.getState().commit();
  };

  const isStyle = layer.kind === 'style' || layer.kind === 'shader';
  const stack: StyleStackEntry[] = isStyle
    ? (Array.isArray(layer.styles)
        ? layer.styles
        : layer.shader
          ? [{ ...layer.shader }]
          : [])
    : [];

  return (
    <div className="layer-inspector">
      <div className="trans-head">
        <button
          type="button"
          className="ib ghost"
          aria-label="Back to scene"
          title="Return to scene look"
          onClick={() => useUi.getState().setSelectedLayerId(null)}
        >
          <BackIcon />
        </button>
        <div>
          <div className="trans-title">{layer.name}</div>
          <div className="trans-sub">{isStyle ? 'Style adjustment layer' : `${layer.kind} layer`}</div>
        </div>
        <button
          type="button"
          className="ib ghost sm"
          title="Copy layer to paste into another shot"
          aria-label={`Copy ${layer.name}`}
          onClick={() => {
            useUi.getState().setCopiedLayer(structuredClone(layer));
            toast(`Copied "${layer.name}"`);
          }}
        >
          <CopyIcon size={12} />
        </button>
      </div>

      {layer.kind === 'vector' && layer.vector && (
        <Section id="li-vector" title="Vector & Sticker" flat>
          <Select
            def={{
              type: 'select',
              path: 'li.vector.preset',
              label: 'Preset',
              options: [
                { value: 'sparkle', label: 'Sparkle Star' },
                { value: 'badge-new', label: 'Pill Badge' },
                { value: 'arrow-burst', label: 'Arrow Burst' },
                { value: 'vinyl', label: 'Spinning Vinyl' },
                { value: 'star-seal', label: 'Promo Seal' },
                { value: 'path', label: 'Drawn Path' },
                { value: 'custom', label: 'Custom SVG' },
              ],
              def: 'sparkle',
            }}
            value={layer.vector.preset}
            onChange={v =>
              updateLayer(l => ({
                ...l,
                vector: { ...l.vector!, preset: v as NonNullable<ShotLayer['vector']>['preset'] },
              }))
            }
            onCommit={() => {}}
          />
          {(layer.vector.preset === 'badge-new' || layer.vector.preset === 'star-seal') && (
            <div className="row">
              <label>Label</label>
              <div className="ctl">
                <input
                  className="txt"
                  aria-label="Sticker label"
                  value={layer.vector.label ?? ''}
                  onChange={e => updateLayer(l => ({ ...l, vector: { ...l.vector!, label: e.target.value } }), false)}
                  onBlur={() => useProject.getState().commit()}
                />
              </div>
            </div>
          )}
          {layer.vector.preset === 'path' && (
            <>
              <div className="preset-grid mb-xs">
                <button
                  type="button"
                  className="ib sm"
                  onClick={() => {
                    useUi.getState().setSelectedLayerId(layer.id);
                    if (!useUi.getState().stagePen) useUi.getState().toggleStagePen();
                  }}
                >
                  Draw (Pen)
                </button>
                <button
                  type="button"
                  className="ib sm"
                  onClick={() => {
                    useUi.getState().setSelectedLayerId(layer.id);
                    useUi.getState().setStageVectorEdit(true);
                  }}
                >
                  Edit nodes
                </button>
              </div>
              <Select
                def={{
                  type: 'select',
                  path: 'li.vector.mirroring',
                  label: 'Handles',
                  options: [
                    { value: 'ANGLE_AND_LENGTH', label: 'Mirror angle & length' },
                    { value: 'ANGLE', label: 'Mirror angle' },
                    { value: 'NO_MIRRORING', label: 'Independent' },
                  ],
                  def: 'ANGLE_AND_LENGTH',
                }}
                value={layer.vector.network?.vertices[0]?.handleMirroring ?? 'ANGLE_AND_LENGTH'}
                onChange={v =>
                  updateLayer(l => ({
                    ...l,
                    vector: l.vector?.network
                      ? {
                          ...l.vector,
                          network: {
                            ...l.vector.network,
                            vertices: l.vector.network.vertices.map(vx => ({
                              ...vx,
                              handleMirroring: v as 'NO_MIRRORING' | 'ANGLE' | 'ANGLE_AND_LENGTH',
                            })),
                          },
                        }
                      : l.vector,
                  }))
                }
                onCommit={() => {}}
              />
              <Slider
                def={{ type: 'range', path: 'li.vector.strokeWidth', label: 'Stroke', min: 1, max: 24, step: 0.5, def: 4 }}
                value={layer.vector.strokeWidth ?? 4}
                onChange={v => updateLayer(l => ({ ...l, vector: { ...l.vector!, strokeWidth: v } }), false)}
                onCommit={() => useProject.getState().commit()}
              />
              <Toggle
                def={{ type: 'toggle', path: 'li.vector.closed', label: 'Fill loops', def: false }}
                value={Boolean(layer.vector.closed)}
                onChange={v => updateLayer(l => ({ ...l, vector: { ...l.vector!, closed: v } }))}
                onCommit={() => {}}
              />
            </>
          )}
          {layer.vector.preset === 'custom' && (
            <div className="row">
              <label>SVG</label>
              <div className="ctl">
                <textarea
                  className="txt txt-multiline"
                  aria-label="Custom SVG markup"
                  placeholder='<svg viewBox="0 0 64 64">…</svg>'
                  value={layer.vector.svgMarkup ?? ''}
                  onChange={e => updateLayer(l => ({ ...l, vector: { ...l.vector!, svgMarkup: e.target.value } }), false)}
                  onBlur={() => useProject.getState().commit()}
                />
              </div>
            </div>
          )}
          <ColorInput
            def={{ type: 'color', path: 'li.vector.color', label: 'Primary', def: '#ffffff' }}
            value={layer.vector.color}
            onChange={v => updateLayer(l => ({ ...l, vector: { ...l.vector!, color: v } }), false)}
            onCommit={() => useProject.getState().commit()}
          />
          <ColorInput
            def={{ type: 'color', path: 'li.vector.accentColor', label: 'Accent', def: '#0055ff' }}
            value={layer.vector.accentColor ?? '#0055ff'}
            onChange={v => updateLayer(l => ({ ...l, vector: { ...l.vector!, accentColor: v } }), false)}
            onCommit={() => useProject.getState().commit()}
          />
          <Slider
            def={{ type: 'range', path: 'li.vector.spin', label: 'Spin °/s', min: -180, max: 180, step: 2, def: 0 }}
            value={layer.vector.spin ?? 0}
            onChange={v => updateLayer(l => ({ ...l, vector: { ...l.vector!, spin: v } }), false)}
            onCommit={() => useProject.getState().commit()}
          />
          <Slider
            def={{ type: 'range', path: 'li.vector.pulse', label: 'Pulse', min: 0, max: 0.3, step: 0.01, def: 0.08, format: 'percent' }}
            value={layer.vector.pulse ?? 0}
            onChange={v => updateLayer(l => ({ ...l, vector: { ...l.vector!, pulse: v } }), false)}
            onCommit={() => useProject.getState().commit()}
          />
        </Section>
      )}

      <Section id="li-base" title="Layer Compositing" flat>
        <Slider
          def={{ type: 'range', path: 'li.opacity', label: 'Opacity', min: 0, max: 1, step: 0.01, def: 1, format: 'percent' }}
          value={layer.opacity}
          onChange={v => updateLayer(l => ({ ...l, opacity: v }), false)}
          onCommit={() => useProject.getState().commit()}
        />
        {!isStyle && (
          <>
            <Row label="Align">
              <div className="sg sg-icons" role="group" aria-label="Align layer">
                <button type="button" title="Align left" aria-label="Align left" onClick={() => updateLayer(l => ({ ...l, x: -0.35 }))}>
                  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M2.5 2v12" />
                    <rect x="5" y="4" width="8.5" height="3" rx="0.8" />
                    <rect x="5" y="9" width="5.5" height="3" rx="0.8" />
                  </svg>
                </button>
                <button type="button" title="Center horizontally" aria-label="Center horizontally" onClick={() => updateLayer(l => ({ ...l, x: 0 }))}>
                  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M8 2v2M8 7v2M8 12v2" />
                    <rect x="3" y="4" width="10" height="3" rx="0.8" />
                    <rect x="4.5" y="9" width="7" height="3" rx="0.8" />
                  </svg>
                </button>
                <button type="button" title="Align right" aria-label="Align right" onClick={() => updateLayer(l => ({ ...l, x: 0.35 }))}>
                  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M13.5 2v12" />
                    <rect x="2.5" y="4" width="8.5" height="3" rx="0.8" />
                    <rect x="5.5" y="9" width="5.5" height="3" rx="0.8" />
                  </svg>
                </button>
                <button type="button" title="Align top" aria-label="Align top" onClick={() => updateLayer(l => ({ ...l, y: -0.35 }))}>
                  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M2 2.5h12" />
                    <rect x="4" y="5" width="3" height="8.5" rx="0.8" />
                    <rect x="9" y="5" width="3" height="5.5" rx="0.8" />
                  </svg>
                </button>
                <button type="button" title="Center vertically" aria-label="Center vertically" onClick={() => updateLayer(l => ({ ...l, y: 0 }))}>
                  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M2 8h2M7 8h2M12 8h2" />
                    <rect x="4" y="3" width="3" height="10" rx="0.8" />
                    <rect x="9" y="4.5" width="3" height="7" rx="0.8" />
                  </svg>
                </button>
                <button type="button" title="Align bottom" aria-label="Align bottom" onClick={() => updateLayer(l => ({ ...l, y: 0.35 }))}>
                  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M2 13.5h12" />
                    <rect x="4" y="2.5" width="3" height="8.5" rx="0.8" />
                    <rect x="9" y="5.5" width="3" height="5.5" rx="0.8" />
                  </svg>
                </button>
              </div>
            </Row>
            <Row label="Flip / Turn">
              <div className="sg sg-icons" role="group" aria-label="Flip and rotate layer">
                <button
                  type="button"
                  title="Flip horizontal"
                  aria-label="Flip horizontal"
                  className={layer.flipX ? 'on' : ''}
                  aria-pressed={Boolean(layer.flipX)}
                  onClick={() => updateLayer(l => ({ ...l, flipX: !l.flipX }))}
                >
                  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M8 2v12" strokeDasharray="2 2" />
                    <path d="M5.5 4.5 2.5 8l3 3.5V4.5z" />
                    <path d="M10.5 4.5 13.5 8l-3 3.5V4.5z" />
                  </svg>
                </button>
                <button
                  type="button"
                  title="Flip vertical"
                  aria-label="Flip vertical"
                  className={layer.flipY ? 'on' : ''}
                  aria-pressed={Boolean(layer.flipY)}
                  onClick={() => updateLayer(l => ({ ...l, flipY: !l.flipY }))}
                >
                  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M2 8h12" strokeDasharray="2 2" />
                    <path d="M4.5 5.5 8 2.5l3.5 3h-7z" />
                    <path d="M4.5 10.5 8 13.5l3.5-3h-7z" />
                  </svg>
                </button>
                <button
                  type="button"
                  title="Rotate 90° clockwise"
                  aria-label="Rotate 90 degrees clockwise"
                  onClick={() => updateLayer(l => ({ ...l, rotation: ((l.rotation || 0) + 90) % 360 }))}
                >
                  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M13 8a5 5 0 1 1-1.5-3.5" />
                    <path d="M13 2.5v3h-3" />
                  </svg>
                </button>
              </div>
            </Row>
            <Slider
              def={{ type: 'range', path: 'li.x', label: 'X Offset', min: -0.5, max: 0.5, step: 0.01, def: 0 }}
              value={layer.x}
              onChange={v => updateLayer(l => ({ ...l, x: v }), false)}
              onCommit={() => useProject.getState().commit()}
            />
            <Slider
              def={{ type: 'range', path: 'li.y', label: 'Y Offset', min: -0.5, max: 0.5, step: 0.01, def: 0 }}
              value={layer.y}
              onChange={v => updateLayer(l => ({ ...l, y: v }), false)}
              onCommit={() => useProject.getState().commit()}
            />
            <Slider
              def={{ type: 'range', path: 'li.scale', label: 'Scale', min: 0.1, max: 3, step: 0.02, def: 1, format: 'multiplier' }}
              value={layer.scale}
              onChange={v => updateLayer(l => ({ ...l, scale: v }), false)}
              onCommit={() => useProject.getState().commit()}
            />
            <Select
              def={{
                type: 'select',
                path: 'li.material',
                label: 'Material',
                options: MATERIAL_CATALOG.map(m => ({ value: m.id, label: m.label })),
                def: 'none',
              }}
              value={layer.material ?? 'none'}
              onChange={v => updateLayer(l => ({ ...l, material: v as never }))}
              onCommit={() => {}}
            />
          </>
        )}
      </Section>

      {isStyle && (
        <Section id="li-styles" title={`Stacked Styles (${stack.length})`} flat>
          <button
            type="button"
            className="ib panel-full-center mb-xs"
            onClick={() => useUi.getState().setRail('styles')}
          >
            + Stack Another Style
          </button>

          {stack.map((entry, idx) => {
            const lookSection = entry.isLookSection ? STYLES_SECTIONS.find(s => s.id === entry.id) : null;
            const title = lookSection?.title
              ?? (entry.isRecipe ? SHADER_RECIPES.find(r => r.id === entry.id)?.name : SHADER_CATALOG.find(s => s.id === entry.id)?.name)
              ?? entry.id;

            return (
              <div key={`${entry.id}-${idx}`} className="anim-card">
                <div className="anim-card-h">
                  <span>{title}</span>
                  <button
                    type="button"
                    className="ib layer-act"
                    title="Remove style from layer"
                    onClick={() => {
                      const nextStack = stack.filter((_, i) => i !== idx);
                      useProject.getState().mutate(s => {
                        const shotIdx = getActiveShotIndex(s);
                        let next = s;
                        if (lookSection?.togglePath) {
                          next = setPath(next, lookSection.togglePath, false);
                        }
                        const syncedStyle = lookSection?.togglePath ? next.style : next.shots[shotIdx].style;
                        const curLayers = next.shots[shotIdx]?.layers ?? [];
                        const nextLayers = nextStack.length === 0
                          ? curLayers.filter(l => l.id !== layer.id)
                          : curLayers.map(l =>
                              l.id === layer.id
                                ? {
                                    ...l,
                                    name: nextStack.length > 1 ? `Adjustment (${nextStack.length} styles)` : (
                                      STYLES_SECTIONS.find(sec => sec.id === nextStack[0].id)?.title
                                      ?? (nextStack[0].isRecipe
                                        ? SHADER_RECIPES.find(r => r.id === nextStack[0].id)?.name
                                        : SHADER_CATALOG.find(c => c.id === nextStack[0].id)?.name)
                                      ?? l.name
                                    ),
                                    shader: undefined,
                                    styles: nextStack,
                                  }
                                : l,
                            );
                        return {
                          ...next,
                          shots: next.shots.map((sh, i) =>
                            i === shotIdx ? { ...sh, style: syncedStyle, layers: nextLayers } : sh,
                          ),
                        };
                      });
                      if (nextStack.length === 0) useUi.getState().setSelectedLayerId(null);
                      useProject.getState().commit();
                    }}
                  >
                    <CloseIcon size={12} />
                  </button>
                </div>

                {lookSection ? (
                  lookSection.controls.map((c, ci) => <ControlRenderer key={`${entry.id}-${ci}`} def={c} />)
                ) : (
                  <>
                    <Slider
                      def={{ type: 'range', path: 'ls.intensity', label: 'Intensity', min: 0, max: 1.5, step: 0.02, def: 0.75, format: 'percent' }}
                      value={entry.intensity}
                      onChange={v => updateLayer(l => ({
                        ...l,
                        styles: stack.map((e, i) => (i === idx ? { ...e, intensity: v } : e)),
                      }), false)}
                      onCommit={() => useProject.getState().commit()}
                    />
                    <Slider
                      def={{ type: 'range', path: 'ls.speed', label: 'Speed', min: 0, max: 3, step: 0.05, def: 1, format: 'multiplier' }}
                      value={entry.speed}
                      onChange={v => updateLayer(l => ({
                        ...l,
                        styles: stack.map((e, i) => (i === idx ? { ...e, speed: v } : e)),
                      }), false)}
                      onCommit={() => useProject.getState().commit()}
                    />
                  </>
                )}
              </div>
            );
          })}

          {stack.length > 0 && (
            <button
              type="button"
              className="ib panel-full-center mt-xs"
              onClick={() => {
                useProject.getState().mutate(s => {
                  let next = s;
                  for (const entry of stack) {
                    const sec = STYLES_SECTIONS.find(x => x.id === entry.id);
                    if (sec) {
                      for (const c of sec.controls) {
                        if (c.type !== 'header') next = setPath(next, c.path, c.def);
                      }
                      if (sec.togglePath) next = setPath(next, sec.togglePath, false);
                    }
                  }
                  const shotIdx = getActiveShotIndex(next);
                  const resetStack = stack.map(entry =>
                    entry.isLookSection ? entry : { ...entry, intensity: 0.75, speed: 1, params: {} },
                  );
                  return {
                    ...next,
                    shots: next.shots.map((sh, i) =>
                      i === shotIdx
                        ? {
                            ...sh,
                            style: next.style,
                            layers: (sh.layers ?? []).map(l =>
                              l.id === layer.id ? { ...l, styles: resetStack, shader: undefined } : l,
                            ),
                          }
                        : sh,
                    ),
                  };
                });
                useProject.getState().commit();
              }}
            >
              Reset Layer Parameters
            </button>
          )}
        </Section>
      )}

      {layer.kind === 'shape' && layer.shape && (
        <Section id="li-shape" title="Shape Parameters" flat>
          <Select
            def={{
              type: 'select',
              path: 'li.shape.kind',
              label: 'Shape',
              options: [
                { value: 'rectangle', label: 'Rectangle' },
                { value: 'circle', label: 'Circle' },
                { value: 'capsule', label: 'Capsule' },
                { value: 'triangle', label: 'Triangle' },
                { value: 'diamond', label: 'Diamond' },
                { value: 'pentagon', label: 'Pentagon' },
                { value: 'hexagon', label: 'Hexagon' },
                { value: 'star', label: 'Star' },
              ],
              def: 'rectangle',
            }}
            value={layer.shape.kind}
            onChange={v =>
              updateLayer(l => ({ ...l, shape: { ...l.shape!, kind: v as NonNullable<ShotLayer['shape']>['kind'] } }))
            }
            onCommit={() => {}}
          />
          <ColorInput
            def={{ type: 'color', path: 'li.shape.color', label: 'Fill', def: '#eac1ff' }}
            value={layer.shape.color}
            onChange={v => updateLayer(l => ({ ...l, shape: { ...l.shape!, color: v } }), false)}
            onCommit={() => useProject.getState().commit()}
          />
          <Slider
            def={{ type: 'range', path: 'li.shape.width', label: 'Width', min: 0.05, max: 1.5, step: 0.01, def: 0.32, format: 'percent' }}
            value={layer.shape.width}
            onChange={v => updateLayer(l => ({ ...l, shape: { ...l.shape!, width: v } }), false)}
            onCommit={() => useProject.getState().commit()}
          />
          <Slider
            def={{ type: 'range', path: 'li.shape.height', label: 'Height', min: 0.05, max: 1.5, step: 0.01, def: 0.32, format: 'percent' }}
            value={layer.shape.height}
            onChange={v => updateLayer(l => ({ ...l, shape: { ...l.shape!, height: v } }), false)}
            onCommit={() => useProject.getState().commit()}
          />
          {layer.shape.kind === 'rectangle' && (
            <Slider
              def={{ type: 'range', path: 'li.shape.cornerRadius', label: 'Corners', min: 0, max: 1, step: 0.02, def: 0.12, format: 'percent' }}
              value={layer.shape.cornerRadius}
              onChange={v => updateLayer(l => ({ ...l, shape: { ...l.shape!, cornerRadius: v } }), false)}
              onCommit={() => useProject.getState().commit()}
            />
          )}
        </Section>
      )}

      {layer.kind === 'media' && layer.media && (
        <Section id="li-media" title="Media Parameters" flat>
          <Slider
            def={{ type: 'range', path: 'li.media.cornerRadius', label: 'Corners', min: 0, max: 1, step: 0.02, def: 0.06, format: 'percent' }}
            value={layer.media.cornerRadius}
            onChange={v => updateLayer(l => ({ ...l, media: { ...l.media!, cornerRadius: v } }), false)}
            onCommit={() => useProject.getState().commit()}
          />
        </Section>
      )}

      {layer.kind === 'text' && layer.text && (
        <Section id="li-text" title="Text Parameters" flat>
          <div className="field">
            <span className="lbl">Text</span>
            <input
              className="text-in"
              type="text"
              value={layer.text.content}
              onChange={e => updateLayer(l => ({ ...l, name: e.target.value.slice(0, 22) || 'Text Layer', text: { ...l.text!, content: e.target.value } }), false)}
              onBlur={() => useProject.getState().commit()}
            />
          </div>
          <ColorInput
            def={{ type: 'color', path: 'lt.color', label: 'Colour', def: '#ffffff' }}
            value={layer.text.color}
            onChange={v => updateLayer(l => ({ ...l, text: { ...l.text!, color: v } }), false)}
            onCommit={() => useProject.getState().commit()}
          />
          <Slider
            def={{ type: 'range', path: 'lt.size', label: 'Size', min: 0.03, max: 0.28, step: 0.005, def: 0.09 }}
            value={layer.text.size}
            onChange={v => updateLayer(l => ({ ...l, text: { ...l.text!, size: v } }), false)}
            onCommit={() => useProject.getState().commit()}
          />
          <Toggle
            def={{ type: 'toggle', path: 'lt.cycler.on', label: 'Word Cycler', def: false }}
            value={Boolean(layer.text.cycler?.on)}
            onChange={on => updateLayer(l => ({ ...l, text: { ...l.text!, cycler: { ...(l.text!.cycler ?? { preset: 'word-cycler', words: ['Create', 'Animate', 'Align'], hold: 0.8, transition: 0.35 }), on } } }))}
            onCommit={() => {}}
          />
        </Section>
      )}

      {layer.kind === 'text' && layer.text?.presetId && (() => {
        const preset = byTextPresetId(layer.text.presetId);
        if (!preset || preset.params.length === 0) return null;
        const pValues = layer.text.presetParams ?? {};
        const setPresetParam = (key: string, val: number | string | boolean, commitNow = true) => {
          updateLayer(l => {
            const nextParams = { ...(l.text?.presetParams ?? {}), [key]: val };
            let nextAnimators = l.animators;
            if (nextAnimators.length > 0 && ['selector', 'by', 'easing', 'amount', 'speed', 'period'].includes(key)) {
              nextAnimators = nextAnimators.map((a, i) =>
                i === 0
                  ? {
                      ...a,
                      ...(key === 'selector' ? { selector: val as never } : {}),
                      ...(key === 'by' ? { split: val as never } : {}),
                      ...(key === 'easing' ? { easing: val as never } : {}),
                      ...(key === 'amount' ? { amount: Number(val) } : {}),
                      ...(key === 'speed' ? { speed: Number(val) } : {}),
                      ...(key === 'period' ? { period: Number(val) } : {}),
                    }
                  : a,
              );
            }
            let nextText = { ...l.text!, presetParams: nextParams };
            if (key === 'color' && nextText.selection) {
              nextText = { ...nextText, selection: { ...nextText.selection, color: String(val) } };
            }
            if (key === 'thickness' && nextText.selection) {
              nextText = { ...nextText, selection: { ...nextText.selection, thickness: Number(val) } };
            }
            if (key === 'amplitude' && nextText.path) {
              nextText = { ...nextText, path: { ...nextText.path, amplitude: Number(val) } };
            }
            if (key === 'frequency' && nextText.path) {
              nextText = { ...nextText, path: { ...nextText.path, frequency: Number(val) } };
            }
            if (key === 'tiltX' && nextText.shape3d) {
              nextText = { ...nextText, shape3d: { ...nextText.shape3d, tiltX: Number(val) } };
            }
            if (key === 'depthTint' && nextText.shape3d) {
              nextText = { ...nextText, shape3d: { ...nextText.shape3d, depthTint: Number(val) } };
            }
            if (key === 'hold' && nextText.cycler) {
              nextText = { ...nextText, cycler: { ...nextText.cycler, hold: Number(val) } };
            }
            if (key === 'transition' && nextText.cycler) {
              nextText = { ...nextText, cycler: { ...nextText.cycler, transition: Number(val) } };
            }
            const nextRepeater = l.repeater && key in l.repeater
              ? { ...l.repeater, [key]: val }
              : l.repeater;
            const nextMovement = l.movement && key in l.movement
              ? { ...l.movement, [key]: val }
              : l.movement;
            return {
              ...l,
              animators: nextAnimators,
              repeater: nextRepeater,
              movement: nextMovement,
              text: nextText,
            };
          }, commitNow);
        };

        const effectiveParams: Record<string, number | string | boolean> = {};
        for (const p of preset.params) effectiveParams[p.key] = pValues[p.key] ?? p.def;

        return (
          <Section id="li-preset" title={`Preset: ${preset.name}`} subtitle={preset.category} flat>
            {preset.params.map(p => {
              if (p.when && !p.when(effectiveParams)) return null;
              const cur = effectiveParams[p.key];
              if (p.type === 'text') {
                return (
                  <div key={p.key} className="field">
                    <span className="lbl">{p.label}</span>
                    <input
                      className="text-in"
                      type="text"
                      placeholder={p.placeholder}
                      value={String(cur)}
                      onChange={e => setPresetParam(p.key, e.target.value, false)}
                      onBlur={() => useProject.getState().commit()}
                    />
                  </div>
                );
              }
              if (p.type === 'select' && p.options) {
                return (
                  <Select
                    key={p.key}
                    def={{ type: 'select', path: `tp.${p.key}`, label: p.label, options: p.options, def: String(p.def) }}
                    value={String(cur)}
                    onChange={v => setPresetParam(p.key, v)}
                    onCommit={() => {}}
                  />
                );
              }
              if (p.type === 'toggle') {
                return (
                  <Toggle
                    key={p.key}
                    def={{ type: 'toggle', path: `tp.${p.key}`, label: p.label, def: Boolean(p.def) }}
                    value={Boolean(cur)}
                    onChange={v => setPresetParam(p.key, v)}
                    onCommit={() => {}}
                  />
                );
              }
              if (p.type === 'color') {
                return (
                  <div key={p.key} className="field">
                    <span className="lbl">{p.label}</span>
                    <input
                      type="color"
                      value={String(cur)}
                      onChange={e => setPresetParam(p.key, e.target.value, false)}
                      onBlur={() => useProject.getState().commit()}
                    />
                  </div>
                );
              }
              return (
                <Slider
                  key={p.key}
                  def={{
                    type: 'range',
                    path: `tp.${p.key}`,
                    label: p.label,
                    min: p.min ?? 0,
                    max: p.max ?? 1,
                    step: p.step ?? 0.05,
                    def: Number(p.def),
                  }}
                  value={Number(cur)}
                  onChange={v => setPresetParam(p.key, v, false)}
                  onCommit={() => useProject.getState().commit()}
                />
              );
            })}
          </Section>
        );
      })()}

      {!isStyle && (
        <Section id="li-anims" title={`Motion Stack (${layer.animators.length})`} flat>
          <div className="chips mb-sm" role="group" aria-label="Quick motion presets">
            {([
              { label: '+ Float', type: 'move', selector: 'wave' as const, amount: 0.25, speed: 0.8 },
              { label: '+ Pulse', type: 'scale', selector: 'pulse' as const, amount: 0.2, speed: 1.2 },
              { label: '+ Wave', type: 'rotate', selector: 'wave' as const, amount: 0.35, speed: 1 },
              { label: '+ Reveal', type: 'fade', selector: 'once' as const, amount: 1, speed: 1 },
              { label: '+ Spin', type: 'rotate', selector: 'constant' as const, amount: 0.6, speed: 1 },
              ...(layer.kind === 'text' ? [{ label: '+ Scramble', type: 'scramble', selector: 'once' as const, amount: 1, speed: 1.4 }] : []),
            ]).map(p => (
              <button
                key={p.label}
                type="button"
                className="chip"
                onClick={() =>
                  updateLayer(l => ({
                    ...l,
                    animators: [
                      ...l.animators,
                      createDefaultAnimator({
                        type: p.type,
                        selector: p.selector,
                        amount: p.amount,
                        speed: p.speed,
                      }),
                    ],
                  }))
                }
              >
                {p.label}
              </button>
            ))}
          </div>
          {layer.animators.map((anim, aIdx) => (
            <div key={anim.id} className="anim-card">
              <div className="anim-card-h">
                <span>Motion {aIdx + 1} · {anim.type}</span>
                <button
                  type="button"
                  className="ib layer-act"
                  title="Remove motion"
                  aria-label={`Remove motion ${aIdx + 1}`}
                  onClick={() => updateLayer(l => ({ ...l, animators: l.animators.filter(x => x.id !== anim.id) }))}
                >
                  <CloseIcon size={12} />
                </button>
              </div>
              <Select
                def={{
                  type: 'select',
                  path: 'la.type',
                  label: 'Effect',
                  options: ANIMATOR_CATALOG.map(c => ({ value: c.id, label: c.label })),
                  def: 'move',
                }}
                value={anim.type}
                onChange={v => updateLayer(l => ({ ...l, animators: l.animators.map(x => (x.id === anim.id ? { ...x, type: v } : x)) }))}
                onCommit={() => {}}
              />
              <Select
                def={{ type: 'select', path: 'la.ease', label: 'Easing', options: EASING_OPTIONS, def: 'cubic-out' }}
                value={anim.easing}
                onChange={v => updateLayer(l => ({ ...l, animators: l.animators.map(x => (x.id === anim.id ? { ...x, easing: v as never } : x)) }))}
                onCommit={() => {}}
              />
              <Slider
                def={{ type: 'range', path: 'la.amt', label: 'Amount', min: 0, max: 2, step: 0.05, def: 0.4 }}
                value={anim.amount}
                onChange={v => updateLayer(l => ({ ...l, animators: l.animators.map(x => (x.id === anim.id ? { ...x, amount: v } : x)) }), false)}
                onCommit={() => useProject.getState().commit()}
              />
              <Slider
                def={{ type: 'range', path: 'la.in', label: 'Fade in', min: 0, max: 0.5, step: 0.02, def: 0.15, format: 'percent' }}
                value={anim.blendIn}
                onChange={v => updateLayer(l => ({ ...l, animators: l.animators.map(x => (x.id === anim.id ? { ...x, blendIn: v } : x)) }), false)}
                onCommit={() => useProject.getState().commit()}
              />
              <Slider
                def={{ type: 'range', path: 'la.out', label: 'Fade out', min: 0, max: 0.5, step: 0.02, def: 0.15, format: 'percent' }}
                value={anim.blendOut}
                onChange={v => updateLayer(l => ({ ...l, animators: l.animators.map(x => (x.id === anim.id ? { ...x, blendOut: v } : x)) }), false)}
                onCommit={() => useProject.getState().commit()}
              />
            </div>
          ))}
        </Section>
      )}
    </div>
  );
}
