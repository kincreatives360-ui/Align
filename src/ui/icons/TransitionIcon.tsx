import { IconBase, type IconProps } from './IconBase';

export function TransitionIcon(props: IconProps) {
  return (
    <IconBase defaultSize={12} {...props}>
      <polyline points="17 3 21 7 17 11" />
      <line x1="3" y1="7" x2="21" y2="7" />
      <polyline points="7 21 3 17 7 13" />
      <line x1="21" y1="17" x2="3" y2="17" />
    </IconBase>
  );
}
