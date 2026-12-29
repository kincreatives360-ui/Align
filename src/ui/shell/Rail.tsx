import { useUi } from '../../state/uiStore';
import { CompareIcon } from '../icons/CompareIcon';
import { ImageIcon } from '../icons/ImageIcon';
import { TextIcon } from '../icons/TextIcon';
import { SparkleIcon } from '../icons/SparkleIcon';
import { LayersIcon } from '../icons/LayersIcon';
import { RailButton } from './RailButton';

const SECTIONS = [
  { k: 'templates', label: 'Templates', Icon: CompareIcon },
  { k: 'media', label: 'Media', Icon: ImageIcon },
  { k: 'elements', label: 'Elements', Icon: TextIcon },
  { k: 'styles', label: 'Styles & FX', Icon: SparkleIcon },
  { k: 'layers', label: 'Layers', Icon: LayersIcon },
] as const;

/** The narrow icon rail down the left edge (Create & Organize). */
export function Rail() {
  const active = useUi(s => s.rail);
  const leftOpen = useUi(s => s.leftOpen);

  return (
    <nav className="float-rail float-rail-l" id="rail" aria-label="Library sections">
      {SECTIONS.map(({ k, label, Icon }) => (
        <RailButton
          key={k}
          section={k}
          label={label}
          Icon={Icon}
          active={leftOpen && active === k}
        />
      ))}
    </nav>
  );
}
