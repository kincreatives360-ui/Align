import { useProject } from '../../state/store';
import { PRESET_KEYS, STYLE_PRESETS } from '../presets';
import { toast } from '../../state/toastStore';
import { SparkleIcon } from '../icons/SparkleIcon';
import type { BgMode, ProjectState, StyleTree } from '../../state/types';

const BG_MODES: BgMode[] = [
  'solid',
  'mesh',
  'aurora',
  'radial',
  'holo',
  'grid',
  'plasma',
  'spotlight',
  'linear',
];

const PALETTES: string[][] = [
  ['#0b0b0d', '#1b1035', '#3b1d5e', '#ffffff'],
  ['#041018', '#0b3a4a', '#12808f', '#ffffff'],
  ['#16060a', '#4a1220', '#a03040', '#ffffff'],
  ['#0d0d12', '#2a2a3a', '#5a5a7a', '#ffffff'],
  ['#001a12', '#0b4a34', '#16a86a', '#ffffff'],
  ['#1a0f00', '#5a3200', '#c98a1e', '#ffffff'],
  ['#f4f4f4', '#e6e8ee', '#dfe4ff', '#ffe3ee'],
];

const RADII = [0.02, 0.06, 0.1, 0.16, 0.5];

const pick = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];

/**
 * "Surprise me" — picks a random look preset and varies the background,
 * drift, corner radius, and grain while preserving labels, logo, and title.
 */
export function SurpriseButton() {
  const shuffle = () => {
    useProject.getState().mutate((s): ProjectState => {
      const preset = STYLE_PRESETS[pick(PRESET_KEYS)];
      const nextStyle: StyleTree = structuredClone(s.style);

      if (preset) {
        for (const [group, values] of Object.entries(preset.s)) {
          if (!values || typeof values !== 'object' || !(group in nextStyle)) continue;
          if (group === 'title' || group === 'labels' || group === 'logo' || group === 'anim' || group === 'overlays') continue;
          const dst = nextStyle[group as keyof StyleTree];
          if (dst && typeof dst === 'object') Object.assign(dst, structuredClone(values));
        }
      }

      nextStyle.bg.mode = pick(BG_MODES);
      nextStyle.bg.c = pick(PALETTES).slice();
      nextStyle.bg.transparent = false;
      nextStyle.camera.drift = Math.random() < 0.4 ? 0.15 + Math.random() * 0.2 : 0;
      nextStyle.card.radius = pick(RADII);
      nextStyle.fx.grain = Math.random() < 0.4 ? Math.random() * 0.4 : 0;

      return { ...s, style: nextStyle };
    });
    useProject.getState().commit();
    toast('Surprise! Press R for another');
  };

  return (
    <button
      className="ib surprise"
      id="surprise"
      title="Surprise me (R)"
      aria-label="Surprise me"
      onClick={shuffle}
    >
      <SparkleIcon />
    </button>
  );
}
