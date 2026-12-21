import { useProject } from '../../state/store';
import { useUi } from '../../state/uiStore';
import type { BgMode } from '../../state/types';
import { ColorPickerTrigger, type GradientShape, type GradientValue } from '../controls/color-picker';

const GRADIENT_MODES = new Set<BgMode>(['linear', 'radial', 'reflected', 'diamond', 'conic', 'mesh']);

function mapShapeToBgMode(shape: GradientShape | undefined): BgMode {
  return shape ?? 'linear';
}

function mapBgModeToShape(mode: BgMode): GradientShape {
  if (GRADIENT_MODES.has(mode)) return mode as GradientShape;
  return 'linear';
}

/**
 * Background colour & gradient button in the stage toolbar:
 * shares the exact same `style.bg` gradient shapes, stops, and angle as the
 * right-hand Visual inspector so both stay 100% synchronized on the canvas.
 */
export function BackgroundColourButton() {
  const bg = useProject(s => s.state.style.bg);
  const grain = useProject(s => s.state.style.fx.grain);
  const customPalette = useUi(s => s.customPalette);

  const isGradient = GRADIENT_MODES.has(bg.mode);
  const stopCount = bg.mode === 'mesh' ? 4 : Math.max(2, Math.min(4, bg.stopCount ?? 2));
  const currentGradient: GradientValue | null = isGradient
    ? {
        g: true,
        c1: bg.c[0] || '#f4f4f4',
        c2: bg.c[1] || '#e6e8ee',
        ang: bg.angle ?? 34,
        shape: mapBgModeToShape(bg.mode),
        noise: grain,
        stops: bg.c.slice(0, stopCount).map((c, idx) => ({
          id: `bg-${idx}`,
          color: c,
          position: bg.stops?.[idx] ?? (stopCount > 1 ? idx / (stopCount - 1) : 0),
          opacity: 1,
        })),
      }
    : null;

  return (
    <ColorPickerTrigger
      value={bg.c[0] || '#f4f4f4'}
      gradient={currentGradient}
      activeTab={isGradient ? 'gradient' : 'solid'}
      allowGradient
      swatches={customPalette}
      noise={grain}
      title="Background colour & gradient"
      className={bg.transparent ? 'cp-trigger-checker' : ''}
      onChangeSolid={hex => {
        useProject.getState().mutate(s => ({
          ...s,
          style: {
            ...s.style,
            bg: { ...s.style.bg, mode: 'solid', c: [hex, ...s.style.bg.c.slice(1)], transparent: false },
          },
        }));
      }}
      onChangeGradient={grad => {
        const stopList = grad.stops ?? [
          { id: '0', color: grad.c1, position: 0 },
          { id: '1', color: grad.c2, position: 1 },
        ];
        const clamped = stopList.slice(0, 4);
        const colors = clamped.map(s => s.color);
        while (colors.length < 4) colors.push(colors[colors.length - 1] ?? '#1a1a1e');
        const stops = clamped.map(s => s.position);
        useProject.getState().mutate(s => ({
          ...s,
          style: {
            ...s.style,
            bg: {
              ...s.style.bg,
              mode: mapShapeToBgMode(grad.shape),
              c: colors,
              stops,
              stopCount: clamped.length,
              angle: grad.ang,
              transparent: false,
            },
            fx: grad.noise !== undefined ? { ...s.style.fx, grain: grad.noise } : s.style.fx,
          },
        }));
      }}
      onChangeNoise={n => {
        useProject.getState().set('style.fx.grain', n);
      }}
      onCommit={() => useProject.getState().commit()}
    />
  );
}
