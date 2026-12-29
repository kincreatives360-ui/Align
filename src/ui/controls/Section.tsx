import { useUi } from '../../state/uiStore';
import { ChevronIcon } from '../icons/ChevronIcon';
import { ResetIcon } from '../icons/ResetIcon';
import { Switch } from './Toggle';
import type { ReactNode } from 'react';

interface Props {
  /** Accordion key — also where open/closed is remembered. */
  id: string;
  title: string;
  subtitle?: string;
  /** Render an on/off switch in the header. `onToggle` must stop propagation. */
  onToggle?: (next: boolean) => void;
  toggleOn?: boolean;
  /** Show a "reset this group" button. */
  onReset?: () => void;
  /** Surface-style: bigger title, accent when open, card body. */
  flat?: boolean;
  /** True when a control inside differs from its default. */
  modified?: boolean;
  children: ReactNode;
}

/**
 * A collapsible group. Open/closed lives in UI state, never in the DOM and
 * never in the project file.
 */
export function Section({
  id,
  title,
  subtitle,
  onToggle,
  toggleOn,
  onReset,
  flat,
  modified,
  children,
}: Props) {
  const open = useUi(s => !s.closedSections[id]);

  const cls = [
    'sec',
    flat && 'flat',
    open && 'open',
    modified && 'mod',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <section className={cls}>
      <div className="sh">
        <button
          type="button"
          className="sh-btn"
          aria-expanded={open}
          onClick={() => useUi.getState().toggleSection(id)}
        >
          <span className="chev" aria-hidden="true">
            <ChevronIcon />
          </span>
          <span className="tt">
            <span className="t1">{title}</span>
            {subtitle && <span className="t2">{subtitle}</span>}
          </span>
        </button>

        {onToggle !== undefined && (
          <Switch checked={!!toggleOn} label={title} onChange={onToggle} />
        )}

        {onReset && (
          <button
            type="button"
            className="ib ghost sm"
            title={`Reset ${title}`}
            aria-label={`Reset ${title}`}
            onClick={() => onReset()}
          >
            <ResetIcon />
          </button>
        )}
      </div>

      {open && <div className="sb">{children}</div>}
    </section>
  );
}
