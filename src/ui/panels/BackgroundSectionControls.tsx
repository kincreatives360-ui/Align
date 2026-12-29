import { useRef } from 'react';
import { useProject } from '../../state/store';
import type { BgMode } from '../../state/types';
import { Row } from '../controls/Row';
import { Select } from '../controls/Select';
import { Slider } from '../controls/Slider';
import { ColorInput } from '../controls/ColorInput';
import { Toggle } from '../controls/Toggle';
import { UploadIcon } from '../icons/UploadIcon';
import {
  bgIn,
  bgIsScaled,
  bgUsesFourthColour,
  bgUsesSecondColour,
  bgUsesThirdColour,
} from './sections/helpers';

type BgCategory = 'color' | 'gradient' | 'image' | 'shader';

const GRADIENT_MODES = new Set<BgMode>(['linear', 'radial', 'reflected', 'diamond', 'conic', 'mesh']);

const GRADIENT_OPTIONS = [
  { value: 'linear', label: 'Linear' },
  { value: 'radial', label: 'Radial' },
  { value: 'reflected', label: 'Reflected' },
  { value: 'diamond', label: 'Diamond' },
  { value: 'conic', label: 'Conic' },
  { value: 'mesh', label: 'Mesh' },
];

const SHADER_OPTIONS = [
  { value: 'aurora', label: 'Aurora' },
  { value: 'grid', label: 'Grid' },
  { value: 'dots', label: 'Dots' },
  { value: 'holo', label: 'Holo' },
  { value: 'spotlight', label: 'Spotlight' },
  { value: 'plasma', label: 'Plasma' },
];

const SAMPLE_BG_IMAGES = [
  '/media/photos/photo-01.jpg',
  '/media/photos/photo-02.jpg',
  '/media/photos/photo-03.jpg',
  '/media/photos/photo-04.jpg',
  '/media/photos/photo-05.jpg',
];

function categoryOf(mode: BgMode): BgCategory {
  if (mode === 'solid') return 'color';
  if (mode === 'image') return 'image';
  if (GRADIENT_MODES.has(mode)) return 'gradient';
  return 'shader';
}

const MOTIONAL = bgIn(['mesh', 'aurora', 'holo', 'plasma']);
const INTENSE = bgIn(['aurora', 'grid', 'dots', 'holo', 'spotlight']);
const ANGLED = bgIn(['linear', 'conic', 'reflected']);

/**
 * Background inspector controls:
 * 4 top-level types (Color, Gradient, Image, Shader), Gradient/Shader subtype
 * dropdowns, and disabling other background types when Transparent is enabled.
 */
export function BackgroundSectionControls() {
  const state = useProject(s => s.state);
  const bg = state.style.bg;
  const fileRef = useRef<HTMLInputElement>(null);
  const cat = categoryOf(bg.mode);
  const disabled = bg.transparent;

  const setAndCommit = (path: string, value: unknown) => {
    useProject.getState().set(path, value);
    useProject.getState().commit();
  };

  const selectCategory = (next: BgCategory) => {
    if (disabled) return;
    if (next === 'color') {
      setAndCommit('style.bg.mode', 'solid');
    } else if (next === 'gradient') {
      if (cat !== 'gradient') setAndCommit('style.bg.mode', 'linear');
    } else if (next === 'shader') {
      if (cat !== 'shader') setAndCommit('style.bg.mode', 'aurora');
    } else {
      useProject.getState().mutate(s => ({
        ...s,
        style: {
          ...s.style,
          bg: {
            ...s.style.bg,
            mode: 'image',
            image: s.style.bg.image || SAMPLE_BG_IMAGES[0],
          },
        },
      }));
      useProject.getState().commit();
    }
  };

  const handleUpload = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        useProject.getState().mutate(s => ({
          ...s,
          style: {
            ...s.style,
            bg: { ...s.style.bg, mode: 'image', image: reader.result as string, transparent: false },
          },
        }));
        useProject.getState().commit();
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <>
      <Row label="Type">
        <div className="sg bg-type-grid" role="group" aria-label="Background type">
          {(
            [
              { id: 'color', label: 'Color' },
              { id: 'gradient', label: 'Gradient' },
              { id: 'image', label: 'Image' },
              { id: 'shader', label: 'Shader' },
            ] as const
          ).map(opt => (
            <button
              key={opt.id}
              type="button"
              className={cat === opt.id ? 'on' : ''}
              disabled={disabled}
              aria-pressed={cat === opt.id}
              onClick={() => selectCategory(opt.id)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </Row>

      <div className={disabled ? 'bg-disabled' : 'bg-group'} aria-disabled={disabled}>
        {cat === 'gradient' && (
          <Select
            def={{
              type: 'select',
              path: 'style.bg.mode',
              label: 'Gradient',
              options: GRADIENT_OPTIONS,
              def: 'linear',
            }}
            value={bg.mode}
            disabled={disabled}
            onChange={v => useProject.getState().set('style.bg.mode', v)}
            onCommit={() => useProject.getState().commit()}
          />
        )}

        {cat === 'shader' && (
          <Select
            def={{
              type: 'select',
              path: 'style.bg.mode',
              label: 'Shader',
              options: SHADER_OPTIONS,
              def: 'aurora',
            }}
            value={bg.mode}
            disabled={disabled}
            onChange={v => useProject.getState().set('style.bg.mode', v)}
            onCommit={() => useProject.getState().commit()}
          />
        )}

        {cat === 'image' && (
          <>
            <Row label="Image">
              <div className="ctl">
                <button
                  type="button"
                  className="ib spacer"
                  disabled={disabled}
                  onClick={() => fileRef.current?.click()}
                >
                  <UploadIcon />
                  <span>Upload image</span>
                </button>
                {bg.image && (
                  <button
                    type="button"
                    className="ib ghost"
                    disabled={disabled}
                    onClick={() => setAndCommit('style.bg.image', '')}
                  >
                    Clear
                  </button>
                )}
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={e => handleUpload(e.target.files?.[0])}
                />
              </div>
            </Row>
            <div className="bg-img-picks">
              {SAMPLE_BG_IMAGES.map(src => (
                <button
                  key={src}
                  type="button"
                  className={`bg-img-pick${bg.image === src ? ' on' : ''}`}
                  disabled={disabled}
                  title="Use sample background"
                  onClick={() => setAndCommit('style.bg.image', src)}
                >
                  <img src={src} alt={`Background sample: ${src}`} loading="lazy" decoding="async" />
                </button>
              ))}
            </div>
          </>
        )}

        {cat !== 'image' && (
          <>
            <ColorInput
              def={{ type: 'color', path: 'style.bg.c.0', label: 'Base', def: '#f4f4f4' }}
              value={bg.c[0] ?? '#f4f4f4'}
              onChange={v => useProject.getState().set('style.bg.c.0', v)}
              onCommit={() => useProject.getState().commit()}
            />
            {bgUsesSecondColour(state) && (
              <ColorInput
                def={{ type: 'color', path: 'style.bg.c.1', label: 'Colour 2', def: '#e6e8ee' }}
                value={bg.c[1] ?? '#e6e8ee'}
                onChange={v => useProject.getState().set('style.bg.c.1', v)}
                onCommit={() => useProject.getState().commit()}
              />
            )}
            {bgUsesThirdColour(state) && (
              <ColorInput
                def={{ type: 'color', path: 'style.bg.c.2', label: 'Colour 3', def: '#dfe4ff' }}
                value={bg.c[2] ?? '#dfe4ff'}
                onChange={v => useProject.getState().set('style.bg.c.2', v)}
                onCommit={() => useProject.getState().commit()}
              />
            )}
            {bgUsesFourthColour(state) && (
              <ColorInput
                def={{ type: 'color', path: 'style.bg.c.3', label: 'Colour 4', def: '#ffe3ee' }}
                value={bg.c[3] ?? '#ffe3ee'}
                onChange={v => useProject.getState().set('style.bg.c.3', v)}
                onCommit={() => useProject.getState().commit()}
              />
            )}
          </>
        )}

        {MOTIONAL(state) && (
          <Slider
            def={{
              type: 'range',
              path: 'style.bg.cycles',
              label: 'Motion',
              min: -12,
              max: 12,
              step: 1,
              def: 1,
              format: 'cycles',
            }}
            value={bg.cycles}
            onChange={v => useProject.getState().set('style.bg.cycles', v)}
            onCommit={() => useProject.getState().commit()}
          />
        )}

        {bgIsScaled(state) && (
          <Slider
            def={{
              type: 'range',
              path: 'style.bg.scale',
              label: 'Scale',
              min: 0.05,
              max: 10,
              step: 0.01,
              def: 1,
              format: 'none',
            }}
            value={bg.scale}
            onChange={v => useProject.getState().set('style.bg.scale', v)}
            onCommit={() => useProject.getState().commit()}
          />
        )}

        {INTENSE(state) && (
          <Slider
            def={{
              type: 'range',
              path: 'style.bg.amt',
              label: 'Intensity',
              min: -2,
              max: 6,
              step: 0.01,
              def: 1,
              format: 'none',
            }}
            value={bg.amt}
            onChange={v => useProject.getState().set('style.bg.amt', v)}
            onCommit={() => useProject.getState().commit()}
          />
        )}

        {ANGLED(state) && (
          <Slider
            def={{
              type: 'range',
              path: 'style.bg.angle',
              label: 'Angle',
              min: -360,
              max: 360,
              step: 1,
              def: 34,
              format: 'degrees',
            }}
            value={bg.angle}
            onChange={v => useProject.getState().set('style.bg.angle', v)}
            onCommit={() => useProject.getState().commit()}
          />
        )}
      </div>

      <Toggle
        def={{ type: 'toggle', path: 'style.bg.transparent', label: 'Transparent', def: false }}
        value={bg.transparent}
        onChange={v => {
          useProject.getState().set('style.bg.transparent', v);
        }}
        onCommit={() => useProject.getState().commit()}
      />
    </>
  );
}
