import { useState } from 'react';
import { useProject } from '../../state/store';
import { useUi } from '../../state/uiStore';
import { getActiveShotIndex } from '../../state/shots';
import type { CardMaterial } from '../../state/types';
import { MATERIAL_CATALOG } from '../../engine/kineticLayerRenderer';
import { EffectPreviewCard } from '../controls/EffectPreviewCard';
import { FilterAccordion } from '../controls/FilterAccordion';
import { toast } from '../../state/toastStore';

/** Left-panel Materials browser: 32 procedural materials with live visual previews. */
export function MaterialsPanel() {
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState('All');
  const state = useProject(s => s.state);
  const selectedLayerId = useUi(s => s.selectedLayerId);
  const activeIdx = getActiveShotIndex(state);
  const shot = state.shots[activeIdx];
  const selectedLayer = (shot?.layers ?? []).find(l => l.id === selectedLayerId && l.kind !== 'style' && l.kind !== 'shader');

  const groups = ['All', ...Array.from(new Set(MATERIAL_CATALOG.map(m => m.group)))];
  const q = query.trim().toLowerCase();
  const items = MATERIAL_CATALOG.filter(
    m => (group === 'All' || m.group === group) && (!q || m.label.toLowerCase().includes(q) || m.group.toLowerCase().includes(q)),
  );

  const applyMaterial = (matId: CardMaterial, label: string) => {
    if (selectedLayer) {
      useProject.getState().mutate(s => {
        const idx = getActiveShotIndex(s);
        return {
          ...s,
          shots: s.shots.map((sh, i) =>
            i === idx
              ? { ...sh, layers: (sh.layers ?? []).map(l => (l.id === selectedLayer.id ? { ...l, material: matId } : l)) }
              : sh,
          ),
        };
      });
      toast(`Applied "${label}" to ${selectedLayer.name}`);
    } else {
      useProject.getState().set('style.card.material', matId);
      toast(`Applied "${label}" material to cards`);
    }
    useProject.getState().commit();
  };

  const activeMaterial = selectedLayer ? (selectedLayer.material ?? 'none') : (state.style.card.material ?? 'none');

  return (
    <>
      <div className="search">
        <input
          type="search"
          placeholder="Search 32 materials…"
          aria-label="Search materials"
          value={query}
          onChange={e => setQuery(e.target.value)}
        />
      </div>
      <FilterAccordion
        label="Filter"
        summary={group}
        active={group !== 'All'}
      >
        <div className="chips tpl-filters" role="group" aria-label="Filter materials">
          {groups.map(g => (
            <button
              key={g}
              type="button"
              className={`chip${group === g ? ' on' : ''}`}
              aria-pressed={group === g}
              onClick={() => setGroup(g)}
            >
              {g}
            </button>
          ))}
        </div>
      </FilterAccordion>
      <div className="cat-h open cat-h-static">
        <span className="nm">Materials</span>
        <span className="ct">{items.length}</span>
      </div>
      <div className="tgrid">
        {items.map(m => (
          <EffectPreviewCard
            key={m.id}
            kind="material"
            id={m.id}
            label={m.label}
            subtitle={m.group}
            active={activeMaterial === m.id}
            onClick={() => applyMaterial(m.id, m.label)}
          />
        ))}
      </div>
    </>
  );
}
