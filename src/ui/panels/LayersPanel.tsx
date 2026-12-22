import { useState } from 'react';
import { useProject } from '../../state/store';
import { useUi } from '../../state/uiStore';
import { getActiveShotIndex } from '../../state/shots';
import {
  createDefaultAnimator,
  createMediaLayer,
  createShaderLayer,
  createShapeLayer,
  createTextLayer,
  DEFAULT_SFX,
} from '../../state/layerDefaults';
import type {
  AnimatorEasing,
  AnimatorSelector,
  AnimatorSplit,
  CardMaterial,
  LayerAnimator,
  LayerBlendMode,
  ShapeKind,
  ShotLayer,
} from '../../state/types';
import { ANIMATOR_CATALOG, EASING_OPTIONS } from '../../engine/layerAnimators';
import { MATERIAL_CATALOG } from '../../engine/kineticLayerRenderer';
import { SHADER_CATALOG, SHADER_RECIPES } from '../../render/shaderPipeline';
import { Section } from '../controls/Section';
import { Slider } from '../controls/Slider';
import { Select } from '../controls/Select';
import { Toggle } from '../controls/Toggle';
import { EyeIcon, EyeOffIcon } from '../icons/EyeIcon';
import { ArrowUpIcon, ArrowDownIcon } from '../icons/ArrowIcons';
import { CloseIcon } from '../icons/CloseIcon';

const BLEND_MODES: Array<{ value: LayerBlendMode; label: string }> = [
  { value: 'normal', label: 'Normal' },
  { value: 'darken', label: 'Darken' },
  { value: 'multiply', label: 'Multiply' },
  { value: 'color-burn', label: 'Color Burn' },
  { value: 'lighten', label: 'Lighten' },
  { value: 'screen', label: 'Screen' },
  { value: 'color-dodge', label: 'Color Dodge' },
  { value: 'overlay', label: 'Overlay' },
  { value: 'soft-light', label: 'Soft Light' },
  { value: 'hard-light', label: 'Hard Light' },
  { value: 'difference', label: 'Difference' },
  { value: 'exclusion', label: 'Exclusion' },
  { value: 'hue', label: 'Hue' },
  { value: 'saturation', label: 'Saturation' },
  { value: 'color', label: 'Color' },
  { value: 'luminosity', label: 'Luminosity' },
];

const SHAPE_KINDS: Array<{ value: ShapeKind; label: string }> = [
  { value: 'rectangle', label: 'Rectangle' },
  { value: 'capsule', label: 'Capsule' },
  { value: 'circle', label: 'Circle' },
  { value: 'triangle', label: 'Triangle' },
  { value: 'diamond', label: 'Diamond' },
  { value: 'pentagon', label: 'Pentagon' },
  { value: 'hexagon', label: 'Hexagon' },
  { value: 'star', label: 'Star' },
];

const SELECTORS: Array<{ value: AnimatorSelector; label: string }> = [
  { value: 'wave', label: 'Wave' },
  { value: 'pulse', label: 'Pulse' },
  { value: 'once', label: 'Once (Cascade)' },
  { value: 'random', label: 'Random' },
  { value: 'wiggle', label: 'Wiggle' },
  { value: 'music', label: 'Music Beat' },
  { value: 'constant', label: 'Constant' },
];

const SPLITS: Array<{ value: AnimatorSplit; label: string }> = [
  { value: 'letters', label: 'Letters' },
  { value: 'words', label: 'Words' },
  { value: 'lines', label: 'Lines' },
  { value: 'whole', label: 'Whole Layer' },
];

const PATH_TYPES = [
  { value: 'none', label: 'None' },
  { value: 'wave', label: 'Wave' },
  { value: 'serpentine', label: 'Serpentine' },
  { value: 'arc', label: 'Arc' },
  { value: 'frame', label: 'Frame' },
];

const DEFORM_TYPES = [
  { value: 'none', label: 'None' },
  { value: 'flag', label: 'Flag' },
  { value: 'arc', label: 'Arc' },
  { value: 'arch', label: 'Arch' },
  { value: 'wedge', label: 'Wedge' },
  { value: 'barrel', label: 'Barrel' },
  { value: 'drip', label: 'Drip Row' },
  { value: 'shear', label: 'Shear' },
];

const TEXT3D_TYPES = [
  { value: 'none', label: 'None' },
  { value: 'ring', label: 'Ring' },
  { value: 'sphere', label: 'Sphere' },
  { value: 'helix', label: 'Helix' },
  { value: 'twisted-bar', label: 'Twisted Bar' },
  { value: 'stack', label: 'Stack' },
  { value: 'cube', label: 'Cube' },
  { value: 'sheet', label: 'Sheet' },
];

const SELECTION_ANNOTS = [
  { value: 'none', label: 'None' },
  { value: 'frame-select', label: 'Frame Select' },
  { value: 'phone-select', label: 'Phone Select' },
  { value: 'corners-select', label: 'Corners Select' },
  { value: 'marching-ants', label: 'Marching Ants' },
  { value: 'transform-select', label: 'Transform Select' },
  { value: 'caret-select', label: 'Caret Select' },
  { value: 'circle-it', label: 'Circle It' },
  { value: 'hand-underline', label: 'Hand Underline' },
  { value: 'scribble-out', label: 'Scribble Out' },
  { value: 'hand-box', label: 'Hand Box' },
  { value: 'brackets', label: 'Brackets' },
  { value: 'marker', label: 'Marker Highlight' },
  { value: 'spotlight', label: 'Spotlight' },
  { value: 'vector-scan', label: 'Vector Scan' },
];

const MOVEMENT_PATHS = [
  { value: 'none', label: 'None' },
  { value: 'circle', label: 'Wide Orbit' },
  { value: 'bounce', label: 'Ping Pong' },
  { value: 's-curve', label: 'S-Curve' },
];

/** Per-shot composited layers: Kinetic Text, Vector Shapes, 58 Shaders, 40 Recipes, Materials & Animators. */
export function LayersPanel() {
  const state = useProject(s => s.state);
  const activeIdx = getActiveShotIndex(state);
  const shot = state.shots[activeIdx];
  const layers = shot?.layers ?? [];
  const selectedId = useUi(s => s.selectedLayerId);
  const setSelectedId = (id: string | null) => useUi.getState().setSelectedLayerId(id);
  const [shaderQuery, setShaderQuery] = useState('');

  const selected = layers.find(l => l.id === selectedId) ?? layers[0] ?? null;

  const updateLayers = (fn: (prev: ShotLayer[]) => ShotLayer[], commitNow = true) => {
    useProject.getState().mutate(s => {
      const idx = getActiveShotIndex(s);
      const nextShots = s.shots.map((sh, i) =>
        i === idx ? { ...sh, layers: fn(sh.layers ?? []) } : sh,
      );
      return { ...s, shots: nextShots };
    });
    if (commitNow) useProject.getState().commit();
  };

  const patchSelected = (patch: Partial<ShotLayer>, commitNow = true) => {
    if (!selected) return;
    updateLayers(prev => prev.map(l => (l.id === selected.id ? { ...l, ...patch } : l)), commitNow);
  };

  const addLayer = (layer: ShotLayer) => {
    updateLayers(prev => [...prev, layer]);
    setSelectedId(layer.id);
  };

  const moveLayer = (id: string, dir: -1 | 1) => {
    updateLayers(prev => {
      const i = prev.findIndex(l => l.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= prev.length) return prev;
      const copy = prev.slice();
      [copy[i], copy[j]] = [copy[j], copy[i]];
      return copy;
    });
  };

  const sfx = state.sfx ?? DEFAULT_SFX;
  const qLower = shaderQuery.trim().toLowerCase();
  const filteredShaders = SHADER_CATALOG.filter(s => !qLower || s.name.toLowerCase().includes(qLower) || s.category.includes(qLower));
  const filteredRecipes = SHADER_RECIPES.filter(r => !qLower || r.name.toLowerCase().includes(qLower));

  return (
    <>
      <div className="layer-add-bar">
        <button type="button" className="chip" onClick={() => addLayer(createTextLayer('Kinetic Type'))}>+ Text</button>
        <button type="button" className="chip" onClick={() => addLayer(createShapeLayer('capsule'))}>+ Shape</button>
        <button type="button" className="chip" onClick={() => addLayer(createShaderLayer('halftone', false, 'Halftone'))}>+ Shader</button>
        <button type="button" className="chip" onClick={() => addLayer(createShaderLayer('grainy-riso', true, 'Grainy Riso'))}>+ Recipe</button>
        {state.media.images[0] && (
          <button
            type="button"
            className="chip"
            onClick={() => addLayer(createMediaLayer(state.media.images[0].id, state.media.images[0].name))}
          >
            + Media
          </button>
        )}
      </div>

      <Section id="l-stack" title={`Shot Layers (${layers.length})`} subtitle={shot?.name ?? 'Shot 1'} flat>
        {layers.length === 0 ? (
          <p className="hint">Add a Text, Shape, Shader, or Recipe layer to stack onto this shot.</p>
        ) : (
          <div className="layer-list">
            {layers.map((layer, idx) => (
              <div
                key={layer.id}
                className={`layer-row${selected?.id === layer.id ? ' on' : ''}`}
                onClick={() => setSelectedId(layer.id)}
              >
                <button
                  type="button"
                  className="ib layer-vis"
                  title={layer.visible ? 'Hide layer' : 'Show layer'}
                  onClick={e => {
                    e.stopPropagation();
                    updateLayers(prev => prev.map(l => (l.id === layer.id ? { ...l, visible: !l.visible } : l)));
                  }}
                >
                  {layer.visible ? <EyeIcon size={13} /> : <EyeOffIcon size={13} />}
                </button>
                <span className="layer-name">{layer.name}</span>
                <span className="layer-kind">{layer.kind}</span>
                <button
                  type="button"
                  className="ib layer-act"
                  title="Move up"
                  disabled={idx === 0}
                  onClick={e => { e.stopPropagation(); moveLayer(layer.id, -1); }}
                >
                  <ArrowUpIcon size={12} />
                </button>
                <button
                  type="button"
                  className="ib layer-act"
                  title="Move down"
                  disabled={idx === layers.length - 1}
                  onClick={e => { e.stopPropagation(); moveLayer(layer.id, 1); }}
                >
                  <ArrowDownIcon size={12} />
                </button>
                <button
                  type="button"
                  className="ib layer-act"
                  title="Delete layer"
                  onClick={e => {
                    e.stopPropagation();
                    updateLayers(prev => prev.filter(l => l.id !== layer.id));
                  }}
                >
                  <CloseIcon size={12} />
                </button>
              </div>
            ))}
          </div>
        )}
      </Section>

      {selected && (
        <>
          <Section id="l-transform" title="Layer Transform & Blend" flat>
            <Slider
              def={{ type: 'range', path: 'l.opacity', label: 'Opacity', min: 0, max: 1, step: 0.01, def: 1, format: 'percent' }}
              value={selected.opacity}
              onChange={v => patchSelected({ opacity: v }, false)}
              onCommit={() => useProject.getState().commit()}
            />
            <Select
              def={{ type: 'select', path: 'l.blendMode', label: 'Blend', options: BLEND_MODES, def: 'normal' }}
              value={selected.blendMode}
              onChange={v => patchSelected({ blendMode: v as LayerBlendMode })}
              onCommit={() => {}}
            />
            <Slider
              def={{ type: 'range', path: 'l.x', label: 'X Offset', min: -0.5, max: 0.5, step: 0.01, def: 0 }}
              value={selected.x}
              onChange={v => patchSelected({ x: v }, false)}
              onCommit={() => useProject.getState().commit()}
            />
            <Slider
              def={{ type: 'range', path: 'l.y', label: 'Y Offset', min: -0.5, max: 0.5, step: 0.01, def: 0 }}
              value={selected.y}
              onChange={v => patchSelected({ y: v }, false)}
              onCommit={() => useProject.getState().commit()}
            />
            <Slider
              def={{ type: 'range', path: 'l.scale', label: 'Scale', min: 0.1, max: 3, step: 0.02, def: 1, format: 'multiplier' }}
              value={selected.scale}
              onChange={v => patchSelected({ scale: v }, false)}
              onCommit={() => useProject.getState().commit()}
            />
            <Slider
              def={{ type: 'range', path: 'l.rotation', label: 'Rotate', min: -180, max: 180, step: 1, def: 0, format: 'degrees' }}
              value={selected.rotation}
              onChange={v => patchSelected({ rotation: v }, false)}
              onCommit={() => useProject.getState().commit()}
            />
            {selected.kind !== 'shader' && (
              <Select
                def={{
                  type: 'select',
                  path: 'l.material',
                  label: 'Material',
                  options: MATERIAL_CATALOG.map(m => ({ value: m.id, label: `${m.label} (${m.group})` })),
                  def: 'none',
                }}
                value={selected.material ?? 'none'}
                onChange={v => patchSelected({ material: v as CardMaterial })}
                onCommit={() => {}}
              />
            )}
          </Section>

          {selected.kind === 'text' && selected.text && (
            <Section id="l-text" title="Kinetic Typography" flat>
              <div className="field">
                <span className="lbl">Text</span>
                <input
                  className="text-in"
                  type="text"
                  value={selected.text.content}
                  onChange={e => patchSelected({ name: e.target.value.slice(0, 22) || 'Text Layer', text: { ...selected.text!, content: e.target.value } }, false)}
                  onBlur={() => useProject.getState().commit()}
                />
              </div>
              <Slider
                def={{ type: 'range', path: 'lt.size', label: 'Size', min: 0.03, max: 0.28, step: 0.005, def: 0.09 }}
                value={selected.text.size}
                onChange={v => patchSelected({ text: { ...selected.text!, size: v } }, false)}
                onCommit={() => useProject.getState().commit()}
              />
              <Slider
                def={{ type: 'range', path: 'lt.wght', label: 'Weight Axis', min: 100, max: 900, step: 25, def: 700 }}
                value={selected.text.axes?.wght ?? selected.text.weight}
                onChange={v => patchSelected({ text: { ...selected.text!, weight: v, axes: { ...(selected.text!.axes ?? {}), wght: v } } }, false)}
                onCommit={() => useProject.getState().commit()}
              />
              <Slider
                def={{ type: 'range', path: 'lt.tracking', label: 'Tracking', min: -0.1, max: 0.3, step: 0.005, def: -0.02 }}
                value={selected.text.letterSpacing}
                onChange={v => patchSelected({ text: { ...selected.text!, letterSpacing: v } }, false)}
                onCommit={() => useProject.getState().commit()}
              />
              <Select
                def={{ type: 'select', path: 'lt.path', label: 'Text Path', options: PATH_TYPES, def: 'none' }}
                value={selected.text.path?.type ?? 'none'}
                onChange={v => patchSelected({ text: { ...selected.text!, path: { ...(selected.text!.path ?? { amplitude: 0.08, frequency: 1.5, offset: 0 }), type: v as never } } })}
                onCommit={() => {}}
              />
              <Select
                def={{ type: 'select', path: 'lt.deform', label: 'Deform', options: DEFORM_TYPES, def: 'none' }}
                value={selected.text.deform?.type ?? 'none'}
                onChange={v => patchSelected({ text: { ...selected.text!, deform: { ...(selected.text!.deform ?? { amount: 0.4, speed: 1 }), type: v as never } } })}
                onCommit={() => {}}
              />
              <Select
                def={{ type: 'select', path: 'lt.shape3d', label: '3D Shape', options: TEXT3D_TYPES, def: 'none' }}
                value={selected.text.shape3d?.type ?? 'none'}
                onChange={v => patchSelected({ text: { ...selected.text!, shape3d: { ...(selected.text!.shape3d ?? { tiltX: 18, tiltY: 0, speed: 0.8, depthTint: 0.45 }), type: v as never } } })}
                onCommit={() => {}}
              />
              <Select
                def={{ type: 'select', path: 'lt.sel', label: 'Annotation', options: SELECTION_ANNOTS, def: 'none' }}
                value={selected.text.selection?.type ?? 'none'}
                onChange={v => patchSelected({ text: { ...selected.text!, selection: { ...(selected.text!.selection ?? { color: '#3b82f6', thickness: 2.5, progress: 1 }), type: v as never } } })}
                onCommit={() => {}}
              />
              <Toggle
                def={{ type: 'toggle', path: 'lt.cycler.on', label: 'Word Cycler', def: false }}
                value={Boolean(selected.text.cycler?.on)}
                onChange={on => patchSelected({ text: { ...selected.text!, cycler: { ...(selected.text!.cycler ?? { preset: 'word-cycler', words: ['Create', 'Animate', 'Align'], hold: 0.8, transition: 0.35 }), on } } })}
                onCommit={() => {}}
              />
              {selected.text.cycler?.on && (
                <div className="field">
                  <span className="lbl">Words</span>
                  <input
                    className="text-in"
                    type="text"
                    value={selected.text.cycler.words.join(', ')}
                    onChange={e => {
                      const words = e.target.value.split(',').map(w => w.trim()).filter(Boolean);
                      patchSelected({ text: { ...selected.text!, cycler: { ...selected.text!.cycler!, words } } }, false);
                    }}
                    onBlur={() => useProject.getState().commit()}
                  />
                </div>
              )}
            </Section>
          )}

          {selected.kind === 'shape' && selected.shape && (
            <Section id="l-shape" title="Vector Shape" flat>
              <Select
                def={{ type: 'select', path: 'ls.kind', label: 'Shape', options: SHAPE_KINDS, def: 'capsule' }}
                value={selected.shape.kind}
                onChange={v => patchSelected({ shape: { ...selected.shape!, kind: v as ShapeKind } })}
                onCommit={() => {}}
              />
              <Slider
                def={{ type: 'range', path: 'ls.w', label: 'Width', min: 0.05, max: 1, step: 0.01, def: 0.36 }}
                value={selected.shape.width}
                onChange={v => patchSelected({ shape: { ...selected.shape!, width: v } }, false)}
                onCommit={() => useProject.getState().commit()}
              />
              <Slider
                def={{ type: 'range', path: 'ls.h', label: 'Height', min: 0.05, max: 1, step: 0.01, def: 0.16 }}
                value={selected.shape.height}
                onChange={v => patchSelected({ shape: { ...selected.shape!, height: v } }, false)}
                onCommit={() => useProject.getState().commit()}
              />
              <Slider
                def={{ type: 'range', path: 'ls.r', label: 'Radius', min: 0, max: 1, step: 0.02, def: 0.25 }}
                value={selected.shape.cornerRadius}
                onChange={v => patchSelected({ shape: { ...selected.shape!, cornerRadius: v } }, false)}
                onCommit={() => useProject.getState().commit()}
              />
            </Section>
          )}

          {selected.kind === 'shader' && selected.shader && (
            <Section id="l-shader" title={selected.shader.isRecipe ? 'Shader Recipe (40)' : 'Shader Layer (58)'} flat>
              <input
                className="text-in mb-xs"
                type="search"
                placeholder="Filter 58 shaders & 40 recipes…"
                value={shaderQuery}
                onChange={e => setShaderQuery(e.target.value)}
              />
              <Select
                def={{
                  type: 'select',
                  path: 'lsh.id',
                  label: selected.shader.isRecipe ? 'Recipe' : 'Shader',
                  options: selected.shader.isRecipe
                    ? filteredRecipes.map(r => ({ value: r.id, label: r.name }))
                    : filteredShaders.map(s => ({ value: s.id, label: `${s.name} · ${s.category}` })),
                  def: selected.shader.isRecipe ? 'grainy-riso' : 'halftone',
                }}
                value={selected.shader.id}
                onChange={v => {
                  const found = selected.shader!.isRecipe
                    ? SHADER_RECIPES.find(r => r.id === v)?.name
                    : SHADER_CATALOG.find(s => s.id === v)?.name;
                  patchSelected({ name: found ?? v, shader: { ...selected.shader!, id: v } });
                }}
                onCommit={() => {}}
              />
              <Slider
                def={{ type: 'range', path: 'lsh.intensity', label: 'Intensity', min: 0, max: 1.5, step: 0.02, def: 0.75, format: 'percent' }}
                value={selected.shader.intensity}
                onChange={v => patchSelected({ shader: { ...selected.shader!, intensity: v } }, false)}
                onCommit={() => useProject.getState().commit()}
              />
              <Slider
                def={{ type: 'range', path: 'lsh.w', label: 'Region W', min: 0.1, max: 1, step: 0.02, def: 1, format: 'percent' }}
                value={selected.shader.region?.w ?? 1}
                onChange={v => patchSelected({ shader: { ...selected.shader!, region: { ...(selected.shader!.region ?? { x: 0.5, y: 0.5, w: 1, h: 1, radius: 0, softEdge: 0 }), w: v } } }, false)}
                onCommit={() => useProject.getState().commit()}
              />
              <Slider
                def={{ type: 'range', path: 'lsh.h', label: 'Region H', min: 0.1, max: 1, step: 0.02, def: 1, format: 'percent' }}
                value={selected.shader.region?.h ?? 1}
                onChange={v => patchSelected({ shader: { ...selected.shader!, region: { ...(selected.shader!.region ?? { x: 0.5, y: 0.5, w: 1, h: 1, radius: 0, softEdge: 0 }), h: v } } }, false)}
                onCommit={() => useProject.getState().commit()}
              />
            </Section>
          )}

          {selected.kind !== 'shader' && (
            <>
              <Section id="l-animators" title={`Animators (${selected.animators.length})`} subtitle="Modular stack" flat>
                <button
                  type="button"
                  className="ib panel-full-center"
                  onClick={() => patchSelected({ animators: [...selected.animators, createDefaultAnimator()] })}
                >
                  + Add Animator
                </button>
                {selected.animators.map((anim: LayerAnimator, aIdx: number) => (
                  <div key={anim.id} className="anim-card">
                    <div className="anim-card-h">
                      <span>Animator {aIdx + 1}</span>
                      <button
                        type="button"
                        className="ib layer-act"
                        title="Remove animator"
                        onClick={() => patchSelected({ animators: selected.animators.filter(x => x.id !== anim.id) })}
                      >
                        <CloseIcon size={12} />
                      </button>
                    </div>
                    <Select
                      def={{
                        type: 'select',
                        path: 'la.type',
                        label: 'Effect',
                        options: ANIMATOR_CATALOG.map(c => ({ value: c.id, label: `${c.label} (${c.category})` })),
                        def: 'move',
                      }}
                      value={anim.type}
                      onChange={v => {
                        const def = ANIMATOR_CATALOG.find(c => c.id === v);
                        patchSelected({
                          animators: selected.animators.map(x => (x.id === anim.id ? { ...x, type: v, category: def?.category ?? x.category } : x)),
                        });
                      }}
                      onCommit={() => {}}
                    />
                    <Select
                      def={{ type: 'select', path: 'la.sel', label: 'Selector', options: SELECTORS, def: 'wave' }}
                      value={anim.selector}
                      onChange={v => patchSelected({ animators: selected.animators.map(x => (x.id === anim.id ? { ...x, selector: v as AnimatorSelector } : x)) })}
                      onCommit={() => {}}
                    />
                    <Select
                      def={{ type: 'select', path: 'la.split', label: 'Split', options: SPLITS, def: 'letters' }}
                      value={anim.split}
                      onChange={v => patchSelected({ animators: selected.animators.map(x => (x.id === anim.id ? { ...x, split: v as AnimatorSplit } : x)) })}
                      onCommit={() => {}}
                    />
                    <Select
                      def={{ type: 'select', path: 'la.ease', label: 'Easing', options: EASING_OPTIONS, def: 'cubic-out' }}
                      value={anim.easing}
                      onChange={v => patchSelected({ animators: selected.animators.map(x => (x.id === anim.id ? { ...x, easing: v as AnimatorEasing } : x)) })}
                      onCommit={() => {}}
                    />
                    <Slider
                      def={{ type: 'range', path: 'la.amt', label: 'Amount', min: 0, max: 2, step: 0.05, def: 0.4 }}
                      value={anim.amount}
                      onChange={v => patchSelected({ animators: selected.animators.map(x => (x.id === anim.id ? { ...x, amount: v } : x)) }, false)}
                      onCommit={() => useProject.getState().commit()}
                    />
                    <Slider
                      def={{ type: 'range', path: 'la.stopMotion', label: 'Stop Motion', min: 0, max: 24, step: 1, def: 0 }}
                      value={anim.stopMotionFps ?? 0}
                      onChange={v => patchSelected({ animators: selected.animators.map(x => (x.id === anim.id ? { ...x, stopMotionFps: v } : x)) }, false)}
                      onCommit={() => useProject.getState().commit()}
                    />
                  </div>
                ))}
              </Section>

              <Section id="l-repeater" title="Repeater & Movement" flat>
                <Toggle
                  def={{ type: 'toggle', path: 'lr.on', label: 'Repeater', def: false }}
                  value={Boolean(selected.repeater?.on)}
                  onChange={on => patchSelected({
                    repeater: {
                      ...(selected.repeater ?? {
                        copies: 4, distribution: 'stack', offsetX: 0.04, offsetY: 0.04,
                        scaleStep: -0.05, rotateStep: 0, skewStep: 0, fadeStep: 0.12, delaySpread: 0.08, mirror: 'none',
                      }),
                      on,
                    },
                  })}
                  onCommit={() => {}}
                />
                {selected.repeater?.on && (
                  <>
                    <Slider
                      def={{ type: 'range', path: 'lr.copies', label: 'Copies', min: 2, max: 16, step: 1, def: 4 }}
                      value={selected.repeater.copies}
                      onChange={v => patchSelected({ repeater: { ...selected.repeater!, copies: v } }, false)}
                      onCommit={() => useProject.getState().commit()}
                    />
                    <Slider
                      def={{ type: 'range', path: 'lr.ox', label: 'Offset X', min: -0.2, max: 0.2, step: 0.005, def: 0.04 }}
                      value={selected.repeater.offsetX}
                      onChange={v => patchSelected({ repeater: { ...selected.repeater!, offsetX: v } }, false)}
                      onCommit={() => useProject.getState().commit()}
                    />
                    <Slider
                      def={{ type: 'range', path: 'lr.oy', label: 'Offset Y', min: -0.2, max: 0.2, step: 0.005, def: 0.04 }}
                      value={selected.repeater.offsetY}
                      onChange={v => patchSelected({ repeater: { ...selected.repeater!, offsetY: v } }, false)}
                      onCommit={() => useProject.getState().commit()}
                    />
                  </>
                )}
                <Select
                  def={{ type: 'select', path: 'lm.path', label: 'Movement', options: MOVEMENT_PATHS, def: 'none' }}
                  value={selected.movement?.path ?? 'none'}
                  onChange={v => patchSelected({
                    movement: {
                      ...(selected.movement ?? { turnsPerSec: 0.4, radius: 0.12, phase: 0, turnAlongPath: false }),
                      path: v as never,
                    },
                  })}
                  onCommit={() => {}}
                />
              </Section>
            </>
          )}
        </>
      )}

      <Section id="l-sfx" title="Motion SFX & Ducking" subtitle="Procedural audio" flat>
        <Toggle
          def={{ type: 'toggle', path: 'sfx.enabled', label: 'Enable Motion SFX', def: false }}
          value={sfx.enabled}
          onChange={enabled => {
            useProject.getState().mutate(s => ({ ...s, sfx: { ...(s.sfx ?? DEFAULT_SFX), enabled } }));
            useProject.getState().commit();
          }}
          onCommit={() => {}}
        />
        {sfx.enabled && (
          <>
            <Select
              def={{
                type: 'select',
                path: 'sfx.preset',
                label: 'Voice',
                options: [
                  { value: 'auto', label: 'Auto' },
                  { value: 'whoosh', label: 'Whoosh' },
                  { value: 'pop', label: 'Pop' },
                  { value: 'click', label: 'Click' },
                  { value: 'mechanical', label: 'Mechanical Key' },
                ],
                def: 'auto',
              }}
              value={sfx.preset}
              onChange={v => {
                useProject.getState().mutate(s => ({ ...s, sfx: { ...(s.sfx ?? DEFAULT_SFX), preset: v as never } }));
                useProject.getState().commit();
              }}
              onCommit={() => {}}
            />
            <Slider
              def={{ type: 'range', path: 'sfx.duck', label: 'Ducking', min: -24, max: 0, step: 1, def: -6 }}
              value={sfx.duckingDb}
              onChange={v => useProject.getState().mutate(s => ({ ...s, sfx: { ...(s.sfx ?? DEFAULT_SFX), duckingDb: v } }))}
              onCommit={() => useProject.getState().commit()}
            />
          </>
        )}
      </Section>
    </>
  );
}
