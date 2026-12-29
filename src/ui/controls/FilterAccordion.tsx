import { useState, type ReactNode } from 'react';
import { ChevronIcon } from '../icons/ChevronIcon';

interface Props {
  /** Label shown on the collapsed header (defaults to "Filter"). */
  label?: string;
  /** Optional summary badge shown on the right (e.g. active filter name or item count). */
  summary?: string;
  /** True when a non-default filter is currently applied. */
  active?: boolean;
  children: ReactNode;
}

/**
 * Reusable Filter accordion — always closed by default to keep side panels uncluttered.
 */
export function FilterAccordion({ label = 'Filter', summary, active = false, children }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <div className="filter-acc">
      <button
        type="button"
        className={`cat-h filter-acc-h${open ? ' open' : ''}${active ? ' is-active' : ''}`}
        aria-expanded={open}
        onClick={() => setOpen(o => !o)}
      >
        <span className="chev">
          <ChevronIcon />
        </span>
        <span className="nm">{label}</span>
        {summary && <span className="ct">{summary}</span>}
      </button>
      {open && <div className="filter-acc-body">{children}</div>}
    </div>
  );
}
