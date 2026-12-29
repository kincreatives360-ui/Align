import { useState } from 'react';
import { useProject } from '../../state/store';
import { useUi } from '../../state/uiStore';
import { getActiveShotIndex } from '../../state/shots';
import { createShapeLayer, createVectorLayer } from '../../state/layerDefaults';
import type { ShapeKind, ShotLayer } from '../../state/types';
import { TextPanel } from './TextPanel';
import { Section } from '../controls/Section';
import { PenIcon } from '../icons/PenIcon';
import { toast } from '../../state/toastStore';

const SHAPES: Array<{ kind: ShapeKind; label: string }> = [
  { kind: 'rectangle', label: 'Rectangle' },
  { kind: 'circle', label: 'Circle' },
  { kind: 'capsule', label: 'Capsule' },
  { kind: 'triangle', label: 'Triangle' },
  { kind: 'diamond', label: 'Diamond' },
  { kind: 'pentagon', label: 'Pentagon' },
  { kind: 'hexagon', label: 'Hexagon' },
  { kind: 'star', label: 'Star' },
];

const STICKERS: Array<{ preset: NonNullable<ShotLayer['vector']>['preset']; label: string }> = [
  { preset: 'sparkle', label: 'Sparkle Star' },
  { preset: 'badge-new', label: 'Pill Badge' },
  { preset: 'arrow-burst', label: 'Arrow Burst' },
  { preset: 'vinyl', label: 'Spinning Vinyl' },
  { preset: 'star-seal', label: 'Promo Seal' },
  { preset: 'custom', label: 'Custom SVG' },
];

/**
 * Unified Elements library: insert Text presets, Shapes, Animated Stickers/Vectors,
 * Pen paths, and Frame Title/Labels/Logo.
 */
export function ElementsPanel() {
  const [sub, setSub] = useState<'text' | 'shapes'>('text');

  const insertLayer = (layer: ShotLayer) => {
    useProject.getState().mutate(s => {
      const idx = getActiveShotIndex(s);
      return {
        ...s,
        shots: s.shots.map((sh, i) =>
          i === idx ? { ...sh, layers: [...(sh.layers ?? []), layer] } : sh,
        ),
      };
    });
    useUi.getState().setSelectedLayerId(layer.id);
    useUi.getState().setCanvasSelection({ kind: 'shot-layer', id: layer.id });
    useUi.getState().setRightOpen(true);
    useProject.getState().commit();
    toast(`Added "${layer.name}"`);
  };

  return (
    <>
      <div className="sg mb-sm" role="tablist" aria-label="Element category">
        <button
          type="button"
          role="tab"
          aria-selected={sub === 'text'}
          className={sub === 'text' ? 'on' : ''}
          onClick={() => setSub('text')}
        >
          Text &amp; Chrome
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={sub === 'shapes'}
          className={sub === 'shapes' ? 'on' : ''}
          onClick={() => setSub('shapes')}
        >
          Shapes &amp; Stickers
        </button>
      </div>

      {sub === 'text' ? (
        <TextPanel />
      ) : (
        <>
          <Section id="el-shapes" title="Shapes" subtitle="Add a parametric shape layer" flat>
            <div className="chips">
              {SHAPES.map(s => (
                <button
                  key={s.kind}
                  type="button"
                  className="chip"
                  onClick={() => insertLayer(createShapeLayer(s.kind))}
                >
                  + {s.label}
                </button>
              ))}
            </div>
          </Section>

          <Section id="el-stickers" title="Stickers & Vectors" subtitle="Animated vector badges and SVGs" flat>
            <div className="chips">
              {STICKERS.map(st => (
                <button
                  key={st.preset}
                  type="button"
                  className="chip"
                  onClick={() => insertLayer(createVectorLayer(st.preset, st.label))}
                >
                  + {st.label}
                </button>
              ))}
            </div>
          </Section>

          <Section id="el-pen" title="Custom Vector Path" subtitle="Draw directly on the canvas" flat>
            <button
              type="button"
              className="ib panel-full-center"
              onClick={() => {
                if (!useUi.getState().stagePen) useUi.getState().toggleStagePen();
              }}
            >
              <PenIcon size={14} />
              <span>Start Pen Tool (P)</span>
            </button>
          </Section>
        </>
      )}
    </>
  );
}
