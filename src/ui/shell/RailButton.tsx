import { useUi } from '../../state/uiStore';
import type { IconProps } from '../icons/IconBase';
import type { ReactElement } from 'react';

interface Props {
  section: 'motion' | 'text' | 'styles' | 'materials' | 'media' | 'project';
  label: string;
  Icon: (props: IconProps) => ReactElement;
  active: boolean;
}

export function RailButton({ section, label, Icon, active }: Props) {
  const select = () => useUi.getState().toggleRailSection(section);

  return (
    <button
      type="button"
      data-k={section}
      className={`ib${active ? ' on' : ''}`}
      title={active ? `Collapse ${label}` : label}
      aria-label={label}
      aria-pressed={active}
      onClick={select}
    >
      <Icon />
    </button>
  );
}
