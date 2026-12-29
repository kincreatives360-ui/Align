import { useState } from 'react';
import { useProject } from '../../state/store';
import { useUi } from '../../state/uiStore';
import { loadBrand } from '../../brand/brand';
import { CloseIcon } from '../icons/CloseIcon';
import type {
  OverlayAnchor,
  OverlayAnim,
  OverlayDepth,
  OverlayKind,
  OverlayLayer,
  OverlayShape,
} from '../../state/types';
import { Section } from '../controls/Section';
import { Row } from '../controls/Row';
import { Slider } from '../controls/Slider';
import { Select } from '../controls/Select';
import { ColorInput } from '../controls/ColorInput';
import { Switch } from '../controls/Toggle';

const ANCHORS: OverlayAnchor[] = ['tl', 'tc', 'tr', 'ml', 'mc', 'mr', 'bl', 'bc', 'br'];

const SHAPES: Array<{ value: OverlayShape; label: string }> = [
  { value: 'rect', label: 'Rounded Box' },
  { value: 'circle', label: 'Circle' },
  { value: 'ring', label: 'Ring' },
  { value: 'line', label: 'Line' },
];

const DEPTHS: Array<{ value: OverlayDepth; label: string }> = [
  { value: 'front', label: 'Front' },
  { value: 'center', label: 'Center' },
  { value: 'back', label: 'Back' },
];

const ANIMS: Array<{ value: OverlayAnim; label: string }> = [
  { value: 'none', label: 'Static' },
  { value: 'rise', label: 'Rise' },
  { value: 'fade', label: 'Fade' },
  { value: 'pop', label: 'Pop' },
  { value: 'slide', label: 'Slide' },
  { value: 'float', label: 'Float' },
];

function makeOverlay(kind: OverlayKind, count: number, fallbackLogoId: string): OverlayLayer {
  const id = `ov-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const defaults: Record<OverlayKind, Partial<OverlayLayer>> = {
    text: { label: `Text ${count + 1}`, text: 'New Heading', color: '#ffffff', bgColor: 'transparent', anchor: 'mc' },
    pill: { label: `Pill ${count + 1}`, text: 'Featured', color: '#ffffff', bgColor: '#ffffff', anchor: 'tc' },
    shape: { label: `Shape ${count + 1}`, text: '', color: '#ffffff', bgColor: '#ffffff', shape: 'rect', anchor: 'mc' },
    logo: { label: `Logo ${count + 1}`, text: '', color: '#ffffff', bgColor: 'transparent', logoId: fallbackLogoId, anchor: 'br' },
  };
  return {
    id,
    kind,
    on: true,
    label: defaults[kind].label ?? `Layer ${count + 1}`,
    text: defaults[kind].text ?? '',
    color: defaults[kind].color ?? '#ffffff',
    bgColor: defaults[kind].bgColor ?? '#ffffff',
    shape: defaults[kind].shape,
    logoId: defaults[kind].logoId,
    depth: 'front',
    anchor: defaults[kind].anchor ?? 'mc',
    x: 0,
    y: 0,
    scale: 1,
    opacity: 1,
    anim: 'rise',
  };
}

const EMPTY_OVERLAYS: OverlayLayer[] = [];

/** Multi-layer layout overlay stack: Text, Glass Pills, Vector Shapes, and Logos. */
export function OverlaysSection() {
  const overlays = useProject(s => s.state.style.overlays) ?? EMPTY_OVERLAYS;
  const defaultLogoId = useProject(s => s.state.style.logo.id);
  const mediaImages = useProject(s => s.state.media.images);
  const canvasSelection = useUi(s => s.canvasSelection);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const activeId =
    canvasSelection?.kind === 'overlay'
      ? canvasSelection.id
      : selectedId && overlays.some(o => o.id === selectedId)
        ? selectedId
        : overlays[0]?.id ?? null;

  const active = overlays.find(o => o.id === activeId) ?? null;

  const updateOverlays = (updater: (list: OverlayLayer[]) => OverlayLayer[], commitNow = true) => {
    useProject.getState().mutate(s => ({
      ...s,
      style: { ...s.style, overlays: updater(s.style.overlays ?? []) },
    }));
    if (commitNow) useProject.getState().commit();
  };

  const addLayer = (kind: OverlayKind) => {
    const brandLogo = loadBrand().logo;
    const firstImg = mediaImages.find(m => m.kind === 'image')?.id ?? '';
    const next = makeOverlay(kind, overlays.length, defaultLogoId || brandLogo || firstImg);
    updateOverlays(list => [...list, next], true);
    setSelectedId(next.id);
    useUi.getState().setCanvasSelection({ kind: 'overlay', id: next.id });
  };

  const patchActive = (patch: Partial<OverlayLayer>, commitNow = true) => {
    if (!active) return;
    updateOverlays(list => list.map(o => (o.id === active.id ? { ...o, ...patch } : o)), commitNow);
  };

  const brandLogo = loadBrand().logo;
  const logoOptions: Array<{ value: string; label: string }> = [
    ...(defaultLogoId ? [{ value: defaultLogoId, label: 'Scene Logo' }] : []),
    ...(brandLogo && brandLogo !== defaultLogoId ? [{ value: brandLogo, label: 'Brand Kit Logo' }] : []),
    ...mediaImages
      .filter(m => m.kind === 'image')
      .map(m => ({ value: m.id, label: m.name })),
  ];

  return (
    <Section
      id="layouts-overlays"
      title="Layouts & Overlays"
      subtitle={overlays.length > 0 ? `${overlays.length}` : undefined}
      flat
      modified={overlays.length > 0}
      onReset={() => {
        updateOverlays(() => [], true);
        setSelectedId(null);
      }}
    >
      <div className="ov-add-row">
        <button type="button" className="ib ov-add-btn" onClick={() => addLayer('text')}>+ Text</button>
        <button type="button" className="ib ov-add-btn" onClick={() => addLayer('pill')}>+ Pill</button>
        <button type="button" className="ib ov-add-btn" onClick={() => addLayer('shape')}>+ Shape</button>
        <button type="button" className="ib ov-add-btn" onClick={() => addLayer('logo')}>+ Logo</button>
      </div>

      {overlays.length === 0 ? (
        <p className="hint mt-xs">
          Add unlimited Text, Glass Pill, Shape, or Logo layers with 3×3 anchoring, depth, and direct canvas handles.
        </p>
      ) : (
        <>
          <div className="ov-list">
            {overlays.map(ov => {
              const isSel = ov.id === active?.id;
              return (
                <div
                  key={ov.id}
                  className={`ov-item${isSel ? ' on' : ''}`}
                  onClick={() => {
                    setSelectedId(ov.id);
                    useUi.getState().setCanvasSelection({ kind: 'overlay', id: ov.id });
                  }}
                >
                  <Switch
                    checked={ov.on}
                    label={`Toggle ${ov.label}`}
                    onChange={next =>
                      updateOverlays(list => list.map(x => (x.id === ov.id ? { ...x, on: next } : x)), true)
                    }
                  />
                  <span className="ov-item-kind">{ov.kind}</span>
                  <span className="ov-item-name">{ov.text || ov.label}</span>
                  <button
                    type="button"
                    className="ov-item-del"
                    aria-label={`Delete ${ov.label}`}
                    onClick={e => {
                      e.stopPropagation();
                      updateOverlays(list => list.filter(x => x.id !== ov.id), true);
                    }}
                  >
                    <CloseIcon size={11} />
                  </button>
                </div>
              );
            })}
          </div>

          {active && (
            <div className="ov-editor">
              {(active.kind === 'text' || active.kind === 'pill') && (
                <Row label="Text">
                  <input
                    className="txt"
                    type="text"
                    aria-label="Overlay text"
                    value={active.text}
                    onChange={e => patchActive({ text: e.target.value }, false)}
                    onBlur={() => useProject.getState().commit()}
                  />
                </Row>
              )}

              {active.kind === 'shape' && (
                <Select
                  def={{ type: 'select', path: 'ov.shape', label: 'Shape', options: SHAPES, def: 'rect' }}
                  value={active.shape ?? 'rect'}
                  onChange={v => patchActive({ shape: v as OverlayShape })}
                  onCommit={() => {}}
                />
              )}

              {active.kind === 'logo' && (
                <Select
                  def={{
                    type: 'select',
                    path: 'ov.logoId',
                    label: 'Logo',
                    options: logoOptions.length > 0 ? logoOptions : [{ value: '', label: 'None (add in Brand Kit)' }],
                    def: '',
                  }}
                  value={active.logoId ?? ''}
                  onChange={v => patchActive({ logoId: v })}
                  onCommit={() => {}}
                />
              )}

              <Row label="Anchor">
                <div className="ov-anchor-grid" role="group" aria-label="3x3 anchor grid">
                  {ANCHORS.map(a => (
                    <button
                      key={a}
                      type="button"
                      className={`ov-anchor${active.anchor === a ? ' on' : ''}`}
                      title={`Anchor ${a.toUpperCase()}`}
                      onClick={() => patchActive({ anchor: a, x: 0, y: 0 })}
                    />
                  ))}
                </div>
              </Row>

              <Select
                def={{ type: 'select', path: 'ov.depth', label: 'Depth', options: DEPTHS, def: 'front' }}
                value={active.depth}
                onChange={v => patchActive({ depth: v as OverlayDepth })}
                onCommit={() => {}}
              />

              <Select
                def={{ type: 'select', path: 'ov.anim', label: 'Motion', options: ANIMS, def: 'rise' }}
                value={active.anim}
                onChange={v => patchActive({ anim: v as OverlayAnim })}
                onCommit={() => {}}
              />

              <Slider
                def={{ type: 'range', path: 'ov.scale', label: 'Scale', min: 0.25, max: 3, step: 0.05, def: 1, format: 'percent' }}
                value={active.scale}
                onChange={v => patchActive({ scale: v }, false)}
                onCommit={() => useProject.getState().commit()}
              />

              <Slider
                def={{ type: 'range', path: 'ov.opacity', label: 'Opacity', min: 0, max: 1, step: 0.05, def: 1, format: 'percent' }}
                value={active.opacity}
                onChange={v => patchActive({ opacity: v }, false)}
                onCommit={() => useProject.getState().commit()}
              />

              {active.kind !== 'logo' && (
                <ColorInput
                  def={{ type: 'color', path: 'ov.color', label: 'Ink', def: '#ffffff' }}
                  value={active.color}
                  onChange={v => patchActive({ color: v }, false)}
                  onCommit={() => useProject.getState().commit()}
                />
              )}

              {(active.kind === 'pill' || active.kind === 'shape') && (
                <ColorInput
                  def={{ type: 'color', path: 'ov.bgColor', label: 'Fill', def: '#ffffff' }}
                  value={active.bgColor}
                  onChange={v => patchActive({ bgColor: v }, false)}
                  onCommit={() => useProject.getState().commit()}
                />
              )}
            </div>
          )}
        </>
      )}
    </Section>
  );
}
