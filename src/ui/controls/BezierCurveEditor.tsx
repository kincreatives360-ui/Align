import { useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';

export type CubicCurve = [number, number, number, number];

const PRESETS: Array<{ label: string; curve: CubicCurve }> = [
  { label: 'Linear', curve: [0, 0, 1, 1] },
  { label: 'Ease', curve: [0.25, 0.1, 0.25, 1] },
  { label: 'Ease Out', curve: [0, 0, 0.58, 1] },
  { label: 'Snappy', curve: [0.16, 1, 0.3, 1] },
  { label: 'Smooth', curve: [0.45, 0, 0.55, 1] },
];

interface Props {
  value: CubicCurve;
  onChange: (next: CubicCurve) => void;
  onCommit?: (next: CubicCurve) => void;
  label?: string;
}

const PAD = 18;
const SIZE = 120;
const INNER = SIZE - PAD * 2;

const toSvgX = (x: number) => PAD + x * INNER;
const toSvgY = (y: number) => PAD + (1 - y) * INNER;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function sameCurve(a: CubicCurve, b: CubicCurve): boolean {
  return (
    Math.abs(a[0] - b[0]) < 0.01 &&
    Math.abs(a[1] - b[1]) < 0.01 &&
    Math.abs(a[2] - b[2]) < 0.01 &&
    Math.abs(a[3] - b[3]) < 0.01
  );
}

/** Interactive SVG cubic-bezier [x1, y1, x2, y2] curve editor with presets. */
export function BezierCurveEditor({ value, onChange, onCommit, label }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [dragging, setDragging] = useState<1 | 2 | null>(null);
  const latestRef = useRef<CubicCurve>(value);
  latestRef.current = value;

  const [x1, y1, x2, y2] = value;

  const updateFromPointer = (e: ReactPointerEvent<SVGSVGElement>, handle: 1 | 2) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const svgX = ((e.clientX - rect.left) / rect.width) * SIZE;
    const svgY = ((e.clientY - rect.top) / rect.height) * SIZE;

    const nx = Number(clamp((svgX - PAD) / INNER, 0, 1).toFixed(2));
    const ny = Number(clamp(1 - (svgY - PAD) / INNER, -0.35, 1.35).toFixed(2));

    const cur = latestRef.current;
    const next: CubicCurve = handle === 1 ? [nx, ny, cur[2], cur[3]] : [cur[0], cur[1], nx, ny];
    latestRef.current = next;
    onChange(next);
  };

  const p0x = toSvgX(0);
  const p0y = toSvgY(0);
  const p1x = toSvgX(x1);
  const p1y = toSvgY(y1);
  const p2x = toSvgX(x2);
  const p2y = toSvgY(y2);
  const p3x = toSvgX(1);
  const p3y = toSvgY(1);

  return (
    <div className="bezier-wrap">
      {label && <div className="bezier-head">{label}</div>}
      <div className="bezier-body">
        <svg
          ref={svgRef}
          className="bezier-svg"
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          role="img"
          aria-label="Cubic bezier easing curve"
          onPointerMove={e => {
            if (dragging) updateFromPointer(e, dragging);
          }}
          onPointerUp={e => {
            if (!dragging) return;
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
              e.currentTarget.releasePointerCapture(e.pointerId);
            }
            setDragging(null);
            onCommit?.(latestRef.current);
          }}
          onPointerCancel={() => setDragging(null)}
        >
          <rect
            x={PAD}
            y={PAD}
            width={INNER}
            height={INNER}
            rx={4}
            className="bezier-box"
          />
          <line x1={p0x} y1={p0y} x2={p3x} y2={p3y} className="bezier-diag" />
          <line x1={p0x} y1={p0y} x2={p1x} y2={p1y} className="bezier-arm" />
          <line x1={p3x} y1={p3y} x2={p2x} y2={p2y} className="bezier-arm" />
          <path
            d={`M ${p0x} ${p0y} C ${p1x} ${p1y}, ${p2x} ${p2y}, ${p3x} ${p3y}`}
            className="bezier-path"
          />
          <circle
            cx={p1x}
            cy={p1y}
            r={5.5}
            className={`bezier-handle${dragging === 1 ? ' active' : ''}`}
            onPointerDown={e => {
              e.stopPropagation();
              svgRef.current?.setPointerCapture(e.pointerId);
              setDragging(1);
            }}
          />
          <circle
            cx={p2x}
            cy={p2y}
            r={5.5}
            className={`bezier-handle${dragging === 2 ? ' active' : ''}`}
            onPointerDown={e => {
              e.stopPropagation();
              svgRef.current?.setPointerCapture(e.pointerId);
              setDragging(2);
            }}
          />
        </svg>

        <div className="bezier-side">
          <div className="bezier-presets">
            {PRESETS.map(preset => (
              <button
                key={preset.label}
                type="button"
                className={`bezier-preset${sameCurve(value, preset.curve) ? ' on' : ''}`}
                onClick={() => {
                  onChange(preset.curve);
                  onCommit?.(preset.curve);
                }}
              >
                {preset.label}
              </button>
            ))}
          </div>
          <code className="bezier-code">
            ({x1.toFixed(2)}, {y1.toFixed(2)}, {x2.toFixed(2)}, {y2.toFixed(2)})
          </code>
        </div>
      </div>
    </div>
  );
}
