import { useState } from 'react';
import { useProject } from '../../state/store';
import { useUi } from '../../state/uiStore';
import { getActiveShotIndex } from '../../state/shots';
import { createStyleLayer } from '../../state/layerDefaults';
import { setPath } from '../../state/path';
import { STYLES_SECTIONS } from './sections';
import { SHADER_CATALOG, SHADER_RECIPES } from '../../render/shaderPipeline';
import { MATERIAL_CATALOG } from '../../engine/kineticLayerRenderer';
import type { CardMaterial } from '../../state/types';
import { EffectPreviewCard } from '../controls/EffectPreviewCard';
import { FilterAccordion } from '../controls/FilterAccordion';
import { toast } from '../../state/toastStore';

type StyleFilter = 'all' | 'look' | 'materials' | 'styles' | 'recipes';

/**
 * Left-panel Styles browser: combines Look Styles (moved from RightPanel),
 * 58 procedural Styles (formerly Shaders), and 40 multi-style Recipes with live previews.
 * Applying a style adds/updates a Style Adjustment Layer and opens its parameters on the Right Panel.
 */
export function StylesPanel() {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<StyleFilter>('all');
  const selectedLayerId = useUi(s => s.selectedLayerId);
  const state = useProject(s => s.state);
  const activeShot = state.shots[getActiveShotIndex(state)];
  const selectedStyleLayer = (activeShot?.layers ?? []).find(
    l => l.id === selectedLayerId && (l.kind === 'style' || l.kind === 'shader'),
  ) ?? null;
  const selectedObjectLayer = (activeShot?.layers ?? []).find(
    l => l.id === selectedLayerId && l.kind !== 'style' && l.kind !== 'shader',
  ) ?? null;

  const applyMaterial = (matId: CardMaterial, label: string) => {
    if (selectedObjectLayer) {
      useProject.getState().mutate(s => {
        const idx = getActiveShotIndex(s);
        return {
          ...s,
          shots: s.shots.map((sh, i) =>
            i === idx
              ? { ...sh, layers: (sh.layers ?? []).map(l => (l.id === selectedObjectLayer.id ? { ...l, material: matId } : l)) }
              : sh,
          ),
        };
      });
      toast(`Applied "${label}" to ${selectedObjectLayer.name}`);
    } else {
      useProject.getState().set('style.card.material', matId);
      toast(`Applied "${label}" material to cards`);
    }
    useProject.getState().commit();
  };

  const activeMaterial = selectedObjectLayer ? (selectedObjectLayer.material ?? 'none') : (state.style.card.material ?? 'none');

  const q = query.trim().toLowerCase();

  const applyToAdjustmentLayer = (
    id: string,
    label: string,
    opts: { isRecipe?: boolean; isLookSection?: boolean; togglePath?: string },
  ) => {
    let targetLayerId = selectedStyleLayer?.id ?? null;

    useProject.getState().mutate(s => {
      let next = s;
      const idx = getActiveShotIndex(next);

      if (opts.togglePath) {
        next = setPath(next, opts.togglePath, true);
        // Ensure Look Style toggle persists on shots[idx].style (store.mutate syncs shots -> root when shots change)
        const sec = STYLES_SECTIONS.find(x => x.id === id);
        if (sec) {
          for (const c of sec.controls) {
            if (c.type === 'range' && c.def > 0) {
              const parts = c.path.split('.');
              let curVal: unknown = next;
              for (const p of parts) curVal = (curVal as Record<string, unknown> | undefined)?.[p];
              if (typeof curVal === 'number' && curVal === 0) {
                next = setPath(next, c.path, c.def);
              }
            }
          }
        }
      }

      const curShot = next.shots[idx];
      const curLayers = curShot?.layers ?? [];
      const existing = curLayers.find(l => l.id === targetLayerId && (l.kind === 'style' || l.kind === 'shader'));
      const syncedStyle = opts.togglePath ? next.style : curShot.style;

      if (existing) {
        const curStack = existing.styles ?? (existing.shader ? [existing.shader] : []);
        const already = curStack.some(e => e.id === id && Boolean(e.isRecipe) === Boolean(opts.isRecipe));
        const nextStack = already
          ? curStack
          : [...curStack, { id, isRecipe: opts.isRecipe, isLookSection: opts.isLookSection, intensity: 0.75, speed: 1, params: {} }];
        const nextLayers = curLayers.map(l =>
          l.id === existing.id
            ? {
                ...l,
                name: nextStack.length > 1 ? `Adjustment (${nextStack.length} styles)` : label,
                styles: nextStack,
              }
            : l,
        );
        return {
          ...next,
          shots: next.shots.map((sh, i) => (i === idx ? { ...sh, style: syncedStyle, layers: nextLayers } : sh)),
        };
      }

      const created = createStyleLayer(id, Boolean(opts.isRecipe), label, Boolean(opts.isLookSection));
      targetLayerId = created.id;
      return {
        ...next,
        shots: next.shots.map((sh, i) => (i === idx ? { ...sh, style: syncedStyle, layers: [...curLayers, created] } : sh)),
      };
    });

    if (targetLayerId) {
      useUi.getState().setSelectedLayerId(targetLayerId);
      useUi.getState().setRightOpen(true);
    }
    useProject.getState().commit();
    toast(selectedStyleLayer ? `Stacked "${label}" on adjustment layer` : `Created "${label}" style layer`);
  };

  const lookItems = STYLES_SECTIONS.filter(
    s => !q || s.title.toLowerCase().includes(q) || (s.subtitle ?? '').toLowerCase().includes(q),
  );
  const materialItems = MATERIAL_CATALOG.filter(
    m => !q || m.label.toLowerCase().includes(q) || m.group.toLowerCase().includes(q),
  );
  const styleItems = SHADER_CATALOG.filter(
    s => !q || s.name.toLowerCase().includes(q) || s.category.includes(q),
  );
  const recipeItems = SHADER_RECIPES.filter(
    r => !q || r.name.toLowerCase().includes(q),
  );

  return (
    <>
      <div className="search">
        <input
          type="search"
          placeholder="Search styles & recipes…"
          aria-label="Search styles and recipes"
          value={query}
          onChange={e => setQuery(e.target.value)}
        />
      </div>

      <FilterAccordion
        label="Filter"
        summary={
          filter === 'all'
            ? 'All'
            : filter === 'look'
              ? 'Look'
              : filter === 'materials'
                ? 'Materials'
                : filter === 'styles'
                  ? 'Styles'
                  : 'Recipes'
        }
        active={filter !== 'all'}
      >
        <div className="chips tpl-filters" role="group" aria-label="Filter styles">
          {([
            ['all', 'All'],
            ['look', 'Look'],
            ['materials', 'Materials (32)'],
            ['styles', 'Styles (58)'],
            ['recipes', 'Recipes (40)'],
          ] as const).map(([id, lbl]) => (
            <button
              key={id}
              type="button"
              className={`chip${filter === id ? ' on' : ''}`}
              aria-pressed={filter === id}
              onClick={() => setFilter(id)}
            >
              {lbl}
            </button>
          ))}
        </div>
      </FilterAccordion>

      <div className="style-adj-bar">
        <span className="hint">
          {selectedStyleLayer
            ? `Stacking onto: ${selectedStyleLayer.name}`
            : 'Click any style to create an adjustment layer'}
        </span>
        {selectedStyleLayer && (
          <button
            type="button"
            className="chip"
            onClick={() => useUi.getState().setSelectedLayerId(null)}
          >
            New Layer
          </button>
        )}
      </div>

      {(filter === 'all' || filter === 'look') && lookItems.length > 0 && (
        <>
          <div className="cat-h open cat-h-static">
            <span className="nm">Scene Look Styles</span>
            <span className="ct">{lookItems.length}</span>
          </div>
          <div className="tgrid">
            {lookItems.map(sec => (
              <EffectPreviewCard
                key={sec.id}
                kind="look"
                id={sec.id}
                label={sec.title}
                subtitle={sec.subtitle}
                active={Boolean(selectedStyleLayer?.styles?.some(e => e.id === sec.id))}
                onClick={() => applyToAdjustmentLayer(sec.id, sec.title, { isLookSection: true, togglePath: sec.togglePath })}
              />
            ))}
          </div>
        </>
      )}

      {(filter === 'all' || filter === 'materials') && materialItems.length > 0 && (
        <>
          <div className="cat-h open cat-h-static">
            <span className="nm">Materials</span>
            <span className="ct">{materialItems.length}</span>
          </div>
          <div className="tgrid">
            {materialItems.map(m => (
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
      )}

      {(filter === 'all' || filter === 'recipes') && recipeItems.length > 0 && (
        <>
          <div className="cat-h open cat-h-static">
            <span className="nm">Recipes</span>
            <span className="ct">{recipeItems.length}</span>
          </div>
          <div className="tgrid">
            {recipeItems.map(r => (
              <EffectPreviewCard
                key={r.id}
                kind="recipe"
                id={r.id}
                label={r.name}
                active={Boolean(selectedStyleLayer?.styles?.some(e => e.id === r.id && e.isRecipe))}
                onClick={() => applyToAdjustmentLayer(r.id, r.name, { isRecipe: true })}
              />
            ))}
          </div>
        </>
      )}

      {(filter === 'all' || filter === 'styles') && styleItems.length > 0 && (
        <>
          <div className="cat-h open cat-h-static">
            <span className="nm">Styles</span>
            <span className="ct">{styleItems.length}</span>
          </div>
          <div className="tgrid">
            {styleItems.map(st => (
              <EffectPreviewCard
                key={st.id}
                kind="style"
                id={st.id}
                label={st.name}
                subtitle={st.category}
                active={Boolean(selectedStyleLayer?.styles?.some(e => e.id === st.id && !e.isRecipe))}
                onClick={() => applyToAdjustmentLayer(st.id, st.name, { isRecipe: false })}
              />
            ))}
          </div>
        </>
      )}
    </>
  );
}
