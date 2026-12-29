import { useEffect, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { useProjectState } from '../hooks/useProject';
import { useProject } from '../../state/store';
import { useUi } from '../../state/uiStore';
import { getActiveShotIndex } from '../../state/shots';
import { createVectorLayer } from '../../state/layerDefaults';
import { toast } from '../../state/toastStore';
import { useFitBox } from '../hooks/useFitBox';
import { SafeGuides } from './SafeGuides';
import { SafeZones } from './SafeZones';
import { StageCanvas } from '../canvas/StageCanvas';

const ZOOM_STEPS = [0.5, 0.75, 1, 1.25, 1.5, 2];

/** Frame shape → width ÷ height. */
const RATIOS: Record<string, number> = {
  '16:9': 16 / 9,
  '9:16': 9 / 16,
  '1:1': 1,
  '4:5': 4 / 5,
  '5:4': 5 / 4,
  '4:3': 4 / 3,
  '3:4': 3 / 4,
  '21:9': 21 / 9,
  '2:3': 2 / 3,
};

/** The canvas area: a centred, aspect-correct frame with zoom/pan and overlays. */
export function Viewport() {
  const aspect = useProjectState(s => s.frame.aspect);
  const bg = useProjectState(s => s.style.bg);
  const stageZoom = useUi(s => s.stageZoom);
  const stagePan = useUi(s => s.stagePan);
  const stageHand = useUi(s => s.stageHand);
  const stagePen = useUi(s => s.stagePen);
  const [penPoints, setPenPoints] = useState<Array<{ x: number; y: number }>>([]);
  const [ref, box] = useFitBox(RATIOS[aspect] ?? 16 / 9);
  const wrapBg = bg.transparent ? undefined : bg.c[0];

  const commitPenPath = (pts: Array<{ x: number; y: number }>) => {
    if (pts.length >= 2) {
      const layer = createVectorLayer('path', 'Vector Path');
      layer.scale = 1;
      layer.vector = {
        ...layer.vector!,
        preset: 'path',
        points: pts,
        strokeWidth: 5,
        closed: false,
        spin: 0,
        pulse: 0,
      };
      useProject.getState().mutate(s => {
        const idx = getActiveShotIndex(s);
        return {
          ...s,
          shots: s.shots.map((sh, i) => (i === idx ? { ...sh, layers: [...(sh.layers ?? []), layer] } : sh)),
        };
      });
      useProject.getState().commit();
      useUi.getState().setSelectedLayerId(layer.id);
      useUi.getState().setRightTab('visual');
      toast('Added vector path layer');
    }
    setPenPoints([]);
    useUi.getState().toggleStagePen();
  };

  useEffect(() => {
    if (!stagePen) {
      setPenPoints([]);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPenPoints([]);
        useUi.getState().toggleStagePen();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        commitPenPath(penPoints);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stagePen, penPoints]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const dir = e.deltaY < 0 ? 1 : -1;
      const cur = useUi.getState().stageZoom;
      const effective = cur === 0 ? 1 : cur;
      let idx = ZOOM_STEPS.findIndex(z => z >= effective - 0.001);
      if (idx < 0) idx = ZOOM_STEPS.length - 1;
      const nextIdx = Math.max(0, Math.min(ZOOM_STEPS.length - 1, idx + dir));
      const next = ZOOM_STEPS[nextIdx];
      useUi.getState().setStageZoom(next === 1 && cur !== 0 && dir < 0 ? 0 : next);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [ref]);

  const onPanPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!stageHand) return;
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    const init = useUi.getState().stagePan;
    const onMove = (ev: PointerEvent) => {
      useUi.getState().setStagePan({
        x: Math.round(init.x + (ev.clientX - startX)),
        y: Math.round(init.y + (ev.clientY - startY)),
      });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('blur', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('blur', onUp);
  };

  const hasTransform = stageZoom > 0 || stagePan.x !== 0 || stagePan.y !== 0;
  const transform = hasTransform
    ? `translate(${stagePan.x}px, ${stagePan.y}px)${stageZoom > 0 ? ` scale(${stageZoom})` : ''}`
    : undefined;

  return (
    <div
      className={`view${stageHand ? ' is-pan' : ''}`}
      id="view"
      ref={ref}
      onPointerDown={onPanPointerDown}
      onDoubleClick={() => {
        if (hasTransform) useUi.getState().resetStageView();
      }}
    >
      <div
        className="canvas-wrap"
        id="wrap"
        style={{
          width: box.width,
          height: box.height,
          background: wrapBg,
          transform,
          pointerEvents: stageHand ? 'none' : undefined,
        }}
      >
        <StageCanvas />
        <SafeGuides />
        <SafeZones />
        {stagePen && (
          <svg
            className="pen-overlay"
            viewBox="-0.5 -0.5 1 1"
            preserveAspectRatio="none"
            onPointerDown={e => {
              e.stopPropagation();
              const rect = e.currentTarget.getBoundingClientRect();
              if (rect.width <= 0 || rect.height <= 0) return;
              const x = Number(((e.clientX - rect.left) / rect.width - 0.5).toFixed(4));
              const y = Number(((e.clientY - rect.top) / rect.height - 0.5).toFixed(4));
              setPenPoints(prev => [...prev, { x, y }]);
            }}
            onDoubleClick={e => {
              e.stopPropagation();
              commitPenPath(penPoints);
            }}
          >
            {penPoints.length > 1 && (
              <polyline
                fill="none"
                stroke="var(--accent)"
                strokeWidth="0.008"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={penPoints.map(p => `${p.x},${p.y}`).join(' ')}
              />
            )}
            {penPoints.map((p, i) => (
              <circle key={i} cx={p.x} cy={p.y} r="0.012" fill="var(--panel)" stroke="var(--accent)" strokeWidth="0.004" />
            ))}
          </svg>
        )}
      </div>
    </div>
  );
}
