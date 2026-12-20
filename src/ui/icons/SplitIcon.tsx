import { IconBase, type IconProps } from './IconBase';

export function SplitIcon(props: IconProps) {
  return (
    <IconBase defaultSize={14} {...props}>
      <line x1="12" y1="3" x2="12" y2="21" />
      <polyline points="8 8 4 12 8 16" />
      <polyline points="16 8 20 12 16 16" />
    </IconBase>
  );
}
