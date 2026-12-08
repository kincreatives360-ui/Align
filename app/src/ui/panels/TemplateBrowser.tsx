import { useState } from 'react';
import { useUi } from '../../state/uiStore';
import { TEMPLATES } from '../../templates/registry';
import { SearchField } from './SearchField';
import { CategoryList } from './CategoryList';
import { SearchResults } from './SearchResults';

type FilterId = 'all' | 'new' | 'glass' | '3d';

const FILTERS: { id: FilterId; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'new', label: 'New' },
  { id: 'glass', label: 'Glass' },
  { id: '3d', label: '3D' },
];

/** Search box, quick filters, then one accordion per category with its templates inside. */
export function TemplateBrowser() {
  const search = useUi(s => s.search);
  const [filter, setFilter] = useState<FilterId>('all');
  const trimmed = search.trim();
  const lower = trimmed.toLowerCase();

  const filtering = Boolean(trimmed) || filter !== 'all';
  const results = filtering
    ? TEMPLATES.filter(t => {
        if (filter === 'new' && !t.isNew) return false;
        if (filter === 'glass' && t.cat !== 'glass' && !t.style?.glass?.on && !t.style?.lens?.on) return false;
        if (filter === '3d' && t.cat !== '3d' && t.cat !== 'sculpture' && t.cat !== 'ring') return false;
        if (trimmed && !`${t.name} ${t.desc ?? ''}`.toLowerCase().includes(lower)) return false;
        return true;
      })
    : [];

  return (
    <>
      <SearchField value={search} onChange={q => useUi.getState().setSearch(q)} />
      <div className="chips" role="group" aria-label="Filter templates" style={{ display: 'flex', flexWrap: 'wrap', gap: 4, padding: '0 2px 6px' }}>
        {FILTERS.map(f => (
          <button
            key={f.id}
            type="button"
            className={`chip${filter === f.id ? ' on' : ''}`}
            aria-pressed={filter === f.id}
            onClick={() => setFilter(f.id)}
          >
            {f.label}
          </button>
        ))}
      </div>
      {filtering ? <SearchResults items={results} /> : <CategoryList />}
    </>
  );
}
