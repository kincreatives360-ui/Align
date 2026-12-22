import { useUi } from '../../state/uiStore';
import { SlidersIcon } from '../icons/SlidersIcon';
import { DownloadIcon } from '../icons/DownloadIcon';

const RIGHT_SECTIONS = [
  { k: 'visual', label: 'Visual', Icon: SlidersIcon },
  { k: 'export', label: 'Export', Icon: DownloadIcon },
] as const;

/** The narrow icon rail down the right edge. Clicking a button toggles its panel. */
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
            aria-label={`${label} panel`}
            title={isActive ? `Collapse ${label}` : label}
            onClick={() => useUi.getState().toggleRightSection(k)}
          >
            <Icon />
          </button>
        );
      })}
    </nav>
  );
}
