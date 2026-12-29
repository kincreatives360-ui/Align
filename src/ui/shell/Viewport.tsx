import { useEffect } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { useProjectState } from '../hooks/useProject';
import { useUi } from '../../state/uiStore';
import { useFitBox } from '../hooks/useFitBox';
import { SafeGuides } from './SafeGuides';
import { SafeZones } from './SafeZones';
import { StageCanvas } from '../canvas/StageCanvas';
import { PenToolOverlay } from '../canvas/PenToolOverlay';
import { VectorEditOverlay } from '../canvas/VectorEditOverlay';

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
  const stageVectorEdit = useUi(s => s.stageVectorEdit);
  const [ref, box] = useFitBox(RATIOS[aspect] ?? 16 / 9);
  const wrapBg = bg.transparent ? undefined : bg.c[0];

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
        {stagePen && <PenToolOverlay />}
        {stageVectorEdit && <VectorEditOverlay />}
      </div>
    </div>
  );
}
