import { useDeferredValue, useMemo, useState } from 'react';
import { useUi } from '../../state/uiStore';
import { TEMPLATES } from '../../templates/registry';
import { indexAllTemplates, matchesTemplateQuery } from '../../templates/metadata';
import { SearchField } from './SearchField';
import { CategoryList } from './CategoryList';
import { SearchResults } from './SearchResults';
import { FilterAccordion } from '../controls/FilterAccordion';

type FilterId = 'all' | 'new' | 'glass' | '3d';

const FILTERS: { id: FilterId; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'new', label: 'New' },
  { id: 'glass', label: 'Glass' },
  { id: '3d', label: '3D' },
];

/** Search box, collapsible Filter accordion, template counter, and category/search results. */
export function TemplateBrowser() {
  const search = useUi(s => s.search);
  const deferredSearch = useDeferredValue(search);
  const [filter, setFilter] = useState<FilterId>('all');
  const trimmed = deferredSearch.trim();

  const filtering = Boolean(trimmed) || filter !== 'all';

  const results = useMemo(() => {
    if (!filtering) return [];
    indexAllTemplates();
    return TEMPLATES.filter(t => {
      if (filter === 'new' && !t.isNew) return false;
      if (filter === 'glass' && t.cat !== 'glass' && !t.style?.glass?.on && !t.style?.lens?.on) return false;
      if (filter === '3d' && t.cat !== '3d' && t.cat !== 'sculpture' && t.cat !== 'ring') return false;
      if (trimmed && !matchesTemplateQuery(t, trimmed)) return false;
      return true;
    });
  }, [filtering, filter, trimmed]);

  const countLabel = filtering
    ? `${results.length} / ${TEMPLATES.length}`
    : `${TEMPLATES.length} templates`;
  const activeFilterLabel = filter !== 'all' ? FILTERS.find(f => f.id === filter)?.label : undefined;

  return (
    <>
      <SearchField value={search} onChange={q => useUi.getState().setSearch(q)} />
      <FilterAccordion
        label="Filter"
        summary={activeFilterLabel ? `${activeFilterLabel} · ${countLabel}` : countLabel}
        active={filter !== 'all'}
      >
        <div className="chips tpl-filters" role="group" aria-label="Filter templates">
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
      </FilterAccordion>
      {filtering ? <SearchResults items={results} /> : <CategoryList />}
    </>
  );
}
