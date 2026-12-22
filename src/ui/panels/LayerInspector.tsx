import { useProject } from '../../state/store';
import { useUi } from '../../state/uiStore';
import { getActiveShotIndex } from '../../state/shots';
import { setPath } from '../../state/path';
import type { ShotLayer, StyleStackEntry } from '../../state/types';
import { STYLES_SECTIONS } from './sections';
import { SHADER_CATALOG, SHADER_RECIPES } from '../../render/shaderPipeline';
import { MATERIAL_CATALOG } from '../../engine/kineticLayerRenderer';
import { Section } from '../controls/Section';
import { Slider } from '../controls/Slider';
import { Select } from '../controls/Select';
import { Toggle } from '../controls/Toggle';
import { ControlRenderer } from '../controls/ControlRenderer';
import { BackIcon } from '../icons/BackIcon';
import { CloseIcon } from '../icons/CloseIcon';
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
    ? (layer.styles && layer.styles.length > 0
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
      </div>

      <Section id="li-base" title="Layer Compositing" flat>
        <Slider
          def={{ type: 'range', path: 'li.opacity', label: 'Opacity', min: 0, max: 1, step: 0.01, def: 1, format: 'percent' }}
          value={layer.opacity}
          onChange={v => updateLayer(l => ({ ...l, opacity: v }), false)}
          onCommit={() => useProject.getState().commit()}
        />
        {!isStyle && (
          <>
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
                      if (lookSection?.togglePath) {
                        useProject.getState().set(lookSection.togglePath, false);
                      }
                      const nextStack = stack.filter((_, i) => i !== idx);
                      updateLayer(l => ({
                        ...l,
                        name: nextStack.length > 0 ? `Adjustment (${nextStack.length})` : l.name,
                        styles: nextStack,
                      }));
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
                  return next;
                });
                useProject.getState().commit();
              }}
            >
              Reset Layer Parameters
            </button>
          )}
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
        <Section id="li-anims" title={`Animators (${layer.animators.length})`} flat>
          <button
            type="button"
            className="ib panel-full-center"
            onClick={() => updateLayer(l => ({ ...l, animators: [...l.animators, createDefaultAnimator()] }))}
          >
            + Add Animator
          </button>
          {layer.animators.map((anim, aIdx) => (
            <div key={anim.id} className="anim-card">
              <div className="anim-card-h">
                <span>Animator {aIdx + 1}</span>
                <button
                  type="button"
                  className="ib layer-act"
                  title="Remove animator"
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
            </div>
          ))}
        </Section>
      )}
    </div>
  );
}
