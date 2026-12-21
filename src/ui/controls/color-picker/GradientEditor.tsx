import { useRef } from 'react';
import { PlusIcon } from '../../icons/PlusIcon';
import { CloseIcon } from '../../icons/CloseIcon';
import { Select } from '../Select';
import { Slider } from '../Slider';
import { clamp, gradientStopsCss, interpolateHexAt, normalizeGradientStops } from './colorMath';
import type { GradientShape, GradientStopItem, GradientValue } from './types';

const MAX_STOPS = 8;

const GRADIENT_SHAPES: { value: GradientShape; label: string }[] = [
  { value: 'linear', label: 'Linear' },
  { value: 'radial', label: 'Radial' },
  { value: 'reflected', label: 'Reflected' },
  { value: 'diamond', label: 'Diamond' },
  { value: 'conic', label: 'Conic' },
  { value: 'mesh', label: 'Mesh' },
];

interface GradientEditorProps {
  gradState: GradientValue;
  activeStopId: string;
  onSelectStop: (stopId: string) => void;
  onChangeStops: (stops: GradientStopItem[], nextSelectedId?: string) => void;
  onChangeAngle: (angle: number) => void;
  onChangeShape: (shape: GradientShape) => void;
  onChangeNoise: (noise: number) => void;
  onCommit?: () => void;
}

export function GradientEditor({
  gradState,
  activeStopId,
  onSelectStop,
  onChangeStops,
  onChangeAngle,
  onChangeShape,
  onChangeNoise,
  onCommit,
}: GradientEditorProps) {
  const barRef = useRef<HTMLDivElement>(null);
  const stops = normalizeGradientStops(gradState);
  const activeStop = stops.find(s => s.id === activeStopId) ?? stops[0];
  const activeShape: GradientShape = gradState.shape ?? 'linear';

  const posFromClientX = (clientX: number): number => {
    const rect = barRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return 0.5;
    return clamp((clientX - rect.left) / rect.width, 0, 1);
  };

  const addStopAt = (pos: number) => {
    if (stops.length >= MAX_STOPS) return;
    const p = clamp(pos, 0, 1);
    const id = `stop-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const nextColor = interpolateHexAt(stops, p);
    const nextStops = [...stops, { id, color: nextColor, position: p, opacity: 1 }].sort((a, b) => a.position - b.position);
    onChangeStops(nextStops, id);
    onCommit?.();
  };

  const addBetweenActive = () => {
    if (stops.length >= MAX_STOPS) return;
    const idx = stops.findIndex(s => s.id === activeStop.id);
    const nextIdx = idx >= 0 && idx < stops.length - 1 ? idx + 1 : Math.max(0, idx - 1);
    const midPos = (stops[idx].position + stops[nextIdx].position) / 2;
    addStopAt(midPos);
  };

  const removeStop = (id: string) => {
    if (stops.length <= 2) return;
    const idx = stops.findIndex(s => s.id === id);
    const nextStops = stops.filter(s => s.id !== id);
    const fallback = nextStops[Math.max(0, Math.min(idx, nextStops.length - 1))];
    onChangeStops(nextStops, id === activeStop.id ? fallback?.id : undefined);
    onCommit?.();
  };

  const updateStopPos = (id: string, pos: number) => {
    const p = clamp(pos, 0, 1);
    const nextStops = stops
      .map(s => (s.id === id ? { ...s, position: p } : s))
      .sort((a, b) => a.position - b.position);
    onChangeStops(nextStops);
  };

  const updateStopOpacity = (id: string, opacity01: number) => {
    const op = clamp(opacity01, 0, 1);
    const nextStops = stops.map(s => (s.id === id ? { ...s, opacity: op } : s));
    onChangeStops(nextStops);
  };

  return (
    <div className="cp-grad">
      <div className="cp-grad-top">
        <Select
          def={{
            type: 'select',
            path: 'cp.shape',
            label: 'Shape',
            options: GRADIENT_SHAPES,
            def: 'linear',
          }}
          value={activeShape}
          onChange={val => onChangeShape(val as GradientShape)}
          onCommit={() => onCommit?.()}
        />
        <div className="cp-grad-stop-actions">
          <button
            type="button"
            className="ib ghost cp-grad-act-btn"
            onClick={addBetweenActive}
            disabled={stops.length >= MAX_STOPS}
            title={stops.length >= MAX_STOPS ? 'Maximum 8 stops' : 'Add colour stop'}
            aria-label="Add colour stop"
          >
            <PlusIcon />
          </button>
          <button
            type="button"
            className="ib ghost cp-grad-act-btn"
            onClick={() => removeStop(activeStop.id)}
            disabled={stops.length <= 2}
            title={stops.length <= 2 ? 'Minimum 2 stops required' : 'Remove selected stop'}
            aria-label="Remove colour stop"
          >
            <CloseIcon size={11} />
          </button>
        </div>
      </div>

      <div
        ref={barRef}
        className="cp-grad-bar-wrap"
        title="Click to add stop · drag stops to reposition"
        onPointerDown={e => {
          if ((e.target as HTMLElement).closest('.cp-grad-handle')) return;
          addStopAt(posFromClientX(e.clientX));
        }}
      >
        <div
          className="cp-grad-bar"
          style={{ background: `linear-gradient(to right, ${gradientStopsCss(stops)})` }}
        />
        {stops.map(stop => {
          const isSelected = stop.id === activeStop.id;
          return (
            <button
              key={stop.id}
              type="button"
              className={`cp-grad-handle ${isSelected ? 'on' : ''}`}
              style={{ left: `${stop.position * 100}%`, background: stop.color }}
              title={`${stop.color} · ${Math.round((stop.opacity ?? 1) * 100)}% · ${Math.round(stop.position * 100)}%`}
              aria-label={`Gradient stop at ${Math.round(stop.position * 100)}%`}
              onPointerDown={e => {
                e.stopPropagation();
                e.currentTarget.dataset.dragging = '1';
                onSelectStop(stop.id);
                try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
              }}
              onPointerMove={e => {
                if (e.currentTarget.dataset.dragging !== '1') return;
                updateStopPos(stop.id, posFromClientX(e.clientX));
              }}
              onPointerUp={e => {
                if (e.currentTarget.dataset.dragging === '1') onCommit?.();
                delete e.currentTarget.dataset.dragging;
                try { e.currentTarget.releasePointerCapture(e.pointerId); } catch {}
              }}
              onPointerCancel={e => {
                delete e.currentTarget.dataset.dragging;
                try { e.currentTarget.releasePointerCapture(e.pointerId); } catch {}
              }}
            />
          );
        })}
      </div>

      <div className="cp-sliders">
        <Slider
          def={{
            type: 'range',
            path: 'cp.opacity',
            label: 'Opacity',
            min: 0,
            max: 1,
            step: 0.01,
            def: 1,
            format: 'percent',
          }}
          value={activeStop.opacity ?? 1}
          onChange={v => updateStopOpacity(activeStop.id, v)}
          onCommit={() => onCommit?.()}
        />
        <Slider
          def={{
            type: 'range',
            path: 'cp.noise',
            label: 'Noise',
            min: 0,
            max: 1,
            step: 0.01,
            def: 0,
            format: 'percent',
          }}
          value={gradState.noise ?? 0}
          onChange={onChangeNoise}
          onCommit={() => onCommit?.()}
        />
        <Slider
          def={{
            type: 'range',
            path: 'cp.angle',
            label: 'Angle',
            min: 0,
            max: 360,
            step: 1,
            def: 90,
            unit: '°',
          }}
          value={gradState.ang}
          onChange={onChangeAngle}
          onCommit={() => onCommit?.()}
        />
      </div>
    </div>
  );
}
