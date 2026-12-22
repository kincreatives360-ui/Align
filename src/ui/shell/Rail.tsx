import { useUi } from '../../state/uiStore';
import { MotionIcon } from '../icons/MotionIcon';
import { TextIcon } from '../icons/TextIcon';
import { SparkleIcon } from '../icons/SparkleIcon';
import { LayersIcon } from '../icons/LayersIcon';
import { ImageIcon } from '../icons/ImageIcon';
import { FolderIcon } from '../icons/FolderIcon';
import { RailButton } from './RailButton';

const SECTIONS = [
  { k: 'motion', label: 'Motion', Icon: MotionIcon },
  { k: 'text', label: 'Text', Icon: TextIcon },
  { k: 'styles', label: 'Styles', Icon: SparkleIcon },
  { k: 'materials', label: 'Materials', Icon: LayersIcon },
  { k: 'media', label: 'Media', Icon: ImageIcon },
  { k: 'project', label: 'Project', Icon: FolderIcon },
] as const;

/** The narrow icon rail down the left edge. */
export function Rail() {
  const active = useUi(s => s.rail);
  const leftOpen = useUi(s => s.leftOpen);

  return (
    <nav className="float-rail float-rail-l" aria-label="Sections">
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
