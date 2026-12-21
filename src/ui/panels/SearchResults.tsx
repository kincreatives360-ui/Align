import type { Template } from '../../templates/types';
import { TemplateGrid } from './TemplateGrid';

interface Props {
  items: Template[];
}

/** The flat list shown while the search box has text. */
export function SearchResults({ items }: Props) {
  if (items.length === 0) {
    return <p className="hint search-empty">No templates match.</p>;
  }

  return (
    <>
      <div className="cat-h open cat-h-static">
        <span className="nm">Results</span>
        <span className="ct">{items.length}</span>
      </div>
      <TemplateGrid items={items} />
    </>
  );
}
