import { useUi } from '../../state/uiStore';
import { SlidersIcon } from '../icons/SlidersIcon';
import { MotionIcon } from '../icons/MotionIcon';

const RIGHT_SECTIONS = [
  { k: 'look', label: 'Look', Icon: SlidersIcon },
  { k: 'motion', label: 'Motion', Icon: MotionIcon },
] as const;

/** The narrow icon rail down the right edge. Clicking a button toggles its inspector tab. */
export function RightRail() {
  const active = useUi(s => s.rightTab);
  const rightOpen = useUi(s => s.rightOpen);
  const transitionShotId = useUi(s => s.transitionShotId);

  return (
    <nav className="float-rail float-rail-r" aria-label="Inspector sections">
      {RIGHT_SECTIONS.map(({ k, label, Icon }) => {
        const isActive = rightOpen && !transitionShotId && active === k;
        return (
          <button
            key={k}
            type="button"
            data-rk={k}
            className={`ib${isActive ? ' on' : ''}`}
            aria-pressed={isActive}
            aria-label={`${label} inspector`}
            title={isActive ? `Collapse ${label}` : label}
            onClick={() => {
              useUi.getState().setSelectedLayerId(null);
              useUi.getState().setCanvasSelection(null);
              useUi.getState().toggleRightSection(k);
            }}
          >
            <Icon />
          </button>
        );
      })}
    </nav>
  );
}
