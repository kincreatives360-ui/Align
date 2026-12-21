import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ColorPickerFooter } from './ColorPickerFooter';
import { clamp, hexToHsv, normalizeGradientStops } from './colorMath';
import { pickColorWithEyedropper } from './eyedropper';
import { GradientEditor } from './GradientEditor';
import { SolidHsvPicker } from './SolidHsvPicker';
import { Slider } from '../Slider';
import type {
  ColorPickerPopoverProps,
  ColorPickerTab,
  GradientShape,
  GradientStopItem,
  GradientValue,
} from './types';

function syncLegacyStops(
  stops: GradientStopItem[],
  ang: number,
  shape: GradientShape = 'linear',
  noise = 0,
): GradientValue {
  const sorted = [...stops].sort((a, b) => a.position - b.position);
  return {
    g: true,
    c1: sorted[0]?.color ?? '#ffffff',
    c2: sorted[sorted.length - 1]?.color ?? '#1a1a1e',
    ang,
    shape,
    noise,
    stops: sorted,
  };
}

export function ColorPickerPopover({
  anchorRect,
  value,
  gradient,
  activeTab,
  allowGradient = false,
  swatches = ['#0c0c0e', '#ffffff', '#eac1ff', '#0055ff'],
  noise,
  onChangeSolid,
  onChangeGradient,
  onChangeNoise,
  onCommit,
  onClose,
}: ColorPickerPopoverProps) {
  const [tab, setTab] = useState<ColorPickerTab>(activeTab ?? (gradient ? 'gradient' : 'solid'));
  const [solidNoise, setSolidNoise] = useState<number>(() => Math.max(0, Math.min(1, noise ?? 0)));
  const [gradState, setGradState] = useState<GradientValue>(() => {
    const base: GradientValue = gradient ?? {
      g: true,
      c1: value || '#ffffff',
      c2: '#1a1a1e',
      ang: 90,
      shape: 'linear',
      noise: 0,
    };
    return syncLegacyStops(normalizeGradientStops(base), base.ang ?? 90, base.shape ?? 'linear', base.noise ?? 0);
  });
  const [activeStopId, setActiveStopId] = useState<string>(() => normalizeGradientStops(gradState)[0].id);

  const stops = normalizeGradientStops(gradState);
  const currentStop = stops.find(s => s.id === activeStopId) ?? stops[0];
  const activeHex = tab === 'gradient' ? currentStop.color : value || '#000000';
  const [hsv, setHsv] = useState<[number, number, number]>(() => hexToHsv(activeHex));
  const [hexDraft, setHexDraft] = useState(activeHex);

  const popRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    setHexDraft(activeHex);
    const next = hexToHsv(activeHex);
    setHsv(prev => (next[1] === 0 ? [prev[0], next[1], next[2]] : next));
  }, [activeHex]);

  useEffect(() => {
    if (activeTab) setTab(activeTab);
  }, [activeTab]);

  useEffect(() => {
    if (gradient) {
      setGradState(syncLegacyStops(normalizeGradientStops(gradient), gradient.ang ?? 90, gradient.shape ?? 'linear', gradient.noise ?? 0));
    }
  }, [gradient?.shape, gradient?.ang, gradient?.c1, gradient?.c2]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (popRef.current?.contains(target)) return;
      if (target.closest('[data-cp-ignore]')) return;
      onCloseRef.current();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const emitHex = (hex: string) => {
    setHexDraft(hex);
    if (tab === 'gradient') {
      const nextStops = stops.map(s => (s.id === currentStop.id ? { ...s, color: hex } : s));
      const next = syncLegacyStops(nextStops, gradState.ang, gradState.shape, gradState.noise);
      setGradState(next);
      onChangeGradient?.(next);
    } else {
      onChangeSolid(hex);
    }
  };

  const handleEyedropper = () => {
    void pickColorWithEyedropper(picked => {
      setHsv(hexToHsv(picked));
      emitHex(picked);
      onCommit?.();
    });
  };

  const popW = Math.min(252, Math.max(208, window.innerWidth - 24));
  const popH = Math.min(tab === 'gradient' ? 392 : onChangeNoise ? 316 : 284, window.innerHeight - 24);
  const left = clamp(anchorRect.left - popW / 2 + anchorRect.width / 2, 12, window.innerWidth - popW - 12);
  const top =
    anchorRect.bottom + 8 + popH <= window.innerHeight - 12
      ? anchorRect.bottom + 8
      : clamp(anchorRect.top - popH - 8, 12, window.innerHeight - popH - 12);

  return createPortal(
    <div
      ref={popRef}
      className={`cp-pop${tab === 'gradient' ? ' is-grad' : ''}`}
      style={{ position: 'fixed', left, top, width: popW, zIndex: 9999 }}
      role="dialog"
      aria-modal="true"
      aria-label="Colour picker"
    >
      {allowGradient && (
        <div className="tabs cp-tabs">
          <button
            type="button"
            className={tab === 'solid' ? 'on' : ''}
            onClick={() => {
              setTab('solid');
              onChangeSolid(value || gradState.c1);
              onCommit?.();
            }}
          >
            Solid
          </button>
          <button
            type="button"
            className={tab === 'gradient' ? 'on' : ''}
            onClick={() => {
              setTab('gradient');
              onChangeGradient?.(gradState);
              onCommit?.();
            }}
          >
            Gradient
          </button>
        </div>
      )}

      <SolidHsvPicker
        hsv={hsv}
        hexDraft={hexDraft}
        onHsvChange={setHsv}
        onHexDraftChange={setHexDraft}
        onEmitHex={emitHex}
        onCommit={onCommit}
      />

      {tab === 'gradient' && allowGradient && (
        <GradientEditor
          gradState={gradState}
          activeStopId={currentStop.id}
          onSelectStop={setActiveStopId}
          onChangeStops={(nextStops, nextSelectedId) => {
            const next = syncLegacyStops(nextStops, gradState.ang, gradState.shape, gradState.noise);
            setGradState(next);
            if (nextSelectedId) setActiveStopId(nextSelectedId);
            onChangeGradient?.(next);
          }}
          onChangeAngle={angle => {
            const next = syncLegacyStops(stops, angle, gradState.shape, gradState.noise);
            setGradState(next);
            onChangeGradient?.(next);
          }}
          onChangeShape={shape => {
            const next = syncLegacyStops(stops, gradState.ang, shape, gradState.noise);
            setGradState(next);
            onChangeGradient?.(next);
          }}
          onChangeNoise={nextNoise => {
            const next = syncLegacyStops(stops, gradState.ang, gradState.shape, nextNoise);
            setGradState(next);
            onChangeGradient?.(next);
          }}
          onCommit={onCommit}
        />
      )}

      {tab === 'solid' && onChangeNoise && (
        <div className="cp-sliders">
          <Slider
            def={{
              type: 'range',
              path: 'cp.grain',
              label: 'Grain',
              min: 0,
              max: 1,
              step: 0.01,
              def: 0,
              format: 'percent',
            }}
            value={solidNoise}
            onChange={n => {
              setSolidNoise(n);
              onChangeNoise(n);
            }}
            onCommit={() => onCommit?.()}
          />
        </div>
      )}

      <ColorPickerFooter
        swatches={swatches}
        activeHex={activeHex}
        onSelectSwatch={c => {
          setHsv(hexToHsv(c));
          emitHex(c);
          onCommit?.();
        }}
        onPickEyedropper={handleEyedropper}
      />
    </div>,
    document.body,
  );
}
