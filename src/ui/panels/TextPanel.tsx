import { useMemo, useState } from 'react';
import { TitleSection } from './TitleSection';
import { LabelsSection } from './LabelsSection';
import { LogoSection } from './LogoSection';
import { AnimSection } from './AnimSection';
import { BrandSection } from './BrandSection';
import { OverlaysSection } from './OverlaysSection';
import { Section } from '../controls/Section';
import { EffectPreviewCard } from '../controls/EffectPreviewCard';
import { FilterAccordion } from '../controls/FilterAccordion';
import { CategoryHeader } from './CategoryHeader';
import {
  TEXT_PRESETS,
  TEXT_PRESET_CATEGORIES,
  type TextPresetCategoryId,
  type TextPresetDef,
} from '../../templates/textPresets';
import {
  TEXT_PRESET_GROUPS,
  getTextPresetMeta,
  matchesTextPresetQuery,
  type TextPresetGroupId,
} from '../../templates/textPresetMetadata';
import { useProject } from '../../state/store';
import { useUi } from '../../state/uiStore';
import { getActiveShotIndex } from '../../state/shots';
import { createDefaultAnimator, createTextLayer } from '../../state/layerDefaults';
import type { ParamValue } from '../../state/types';
import { toast } from '../../state/toastStore';

/** Everything drawn on top of the frame: text presets, title, corner labels, logo. */
export function TextPanel() {
  const selectedLayerId = useUi(s => s.selectedLayerId);
  const state = useProject(s => s.state);
  const activeShot = state.shots[getActiveShotIndex(state)];
  const selectedTextLayer = (activeShot?.layers ?? []).find(
    l => l.id === selectedLayerId && l.kind === 'text',
  );
  const [presetQuery, setPresetQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState<'all' | TextPresetGroupId>('all');
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

  const toggleGroup = (id: TextPresetCategoryId) =>
    setOpenGroups(prev => ({ ...prev, [id]: !prev[id] }));

  const applyLayerTextPreset = (preset: TextPresetDef) => {
    const initParams: Record<string, ParamValue> = {};
    for (const p of preset.params) initParams[p.key] = p.def;
    const nextAnimators = (preset.animators ?? []).map(a => createDefaultAnimator(a));

    let targetId = selectedTextLayer?.id ?? null;
    useProject.getState().mutate(s => {
      const idx = getActiveShotIndex(s);
      const curShot = s.shots[idx];
      const curLayers = curShot?.layers ?? [];
      const existing = curLayers.find(l => l.id === targetId && l.kind === 'text');

      if (existing && existing.text) {
        const clean = createTextLayer(existing.text.content);
        const nextLayers = curLayers.map(l =>
          l.id === existing.id
            ? {
                ...l,
                animators: nextAnimators,
                repeater: preset.repeater
                  ? { copies: 4, distribution: 'stack', offsetX: 0.04, offsetY: 0.04, scaleStep: -0.04, rotateStep: 0, skewStep: 0, fadeStep: 0.14, delaySpread: 0.12, mirror: 'none', ...preset.repeater, on: true } as never
                  : undefined,
                movement: preset.movement
                  ? { path: 'none', turnsPerSec: 0.25, radius: 0.2, phase: 0, ...preset.movement } as never
                  : undefined,
                text: {
                  ...clean.text!,
                  content: existing.text!.content,
                  font: existing.text!.font,
                  size: existing.text!.size,
                  weight: existing.text!.weight,
                  lineHeight: existing.text!.lineHeight,
                  letterSpacing: existing.text!.letterSpacing,
                  align: existing.text!.align,
                  color: existing.text!.color,
                  colorEnd: existing.text!.colorEnd,
                  gradient: existing.text!.gradient,
                  gradientAngle: existing.text!.gradientAngle,
                  ...(preset.textPatch ?? {}),
                  presetId: preset.id,
                  presetParams: initParams,
                },
              }
            : l,
        );
        return {
          ...s,
          shots: s.shots.map((sh, i) => (i === idx ? { ...sh, layers: nextLayers } : sh)),
        };
      }

      const created = createTextLayer('Heading');
      created.animators = nextAnimators;
      if (preset.repeater) created.repeater = { copies: 4, distribution: 'stack', offsetX: 0.04, offsetY: 0.04, scaleStep: -0.04, rotateStep: 0, skewStep: 0, fadeStep: 0.14, delaySpread: 0.12, mirror: 'none', ...preset.repeater, on: true };
      if (preset.movement) created.movement = { path: 'none', turnsPerSec: 0.25, radius: 0.2, phase: 0, ...preset.movement };
      if (created.text) {
        created.text = {
          ...created.text,
          ...(preset.textPatch ?? {}),
          presetId: preset.id,
          presetParams: initParams,
        };
      }
      targetId = created.id;
      return {
        ...s,
        shots: s.shots.map((sh, i) => (i === idx ? { ...sh, layers: [...curLayers, created] } : sh)),
      };
    });

    if (targetId) {
      useUi.getState().setSelectedLayerId(targetId);
      useUi.getState().setRightTab('visual');
    }
    useProject.getState().commit();
    toast(`Applied "${preset.name}" preset`);
  };

  const addKineticLayer = () => {
    const layer = createTextLayer('Heading');
    useProject.getState().mutate(s => {
      const idx = getActiveShotIndex(s);
      return {
        ...s,
        shots: s.shots.map((sh, i) => (i === idx ? { ...sh, layers: [...(sh.layers ?? []), layer] } : sh)),
      };
    });
    useProject.getState().commit();
    useUi.getState().setSelectedLayerId(layer.id);
    useUi.getState().setRightTab('visual');
    toast('Added "Heading" text layer');
  };

  const q = presetQuery.trim();
  const totalCount = TEXT_PRESETS.length;

  const visibleCategories = useMemo(() => {
    if (groupFilter === 'all') return TEXT_PRESET_CATEGORIES;
    const allowed = new Set(TEXT_PRESET_GROUPS.find(g => g.id === groupFilter)?.categories ?? []);
    return TEXT_PRESET_CATEGORIES.filter(c => allowed.has(c.id));
  }, [groupFilter]);

  const groupedPresets = useMemo(() => {
    const map = new Map<TextPresetCategoryId, TextPresetDef[]>();
    for (const c of TEXT_PRESET_CATEGORIES) map.set(c.id, []);
    for (const p of TEXT_PRESETS) {
      map.get(p.category)?.push(p);
    }
    return map;
  }, []);

  const searchResults = useMemo(() => {
    if (!q) return [];
    return TEXT_PRESETS.filter(p => {
      if (groupFilter !== 'all' && getTextPresetMeta(p).group !== groupFilter) return false;
      return matchesTextPresetQuery(p, q);
    });
  }, [q, groupFilter]);

  const filteredTotal = useMemo(() => {
    if (groupFilter === 'all') return totalCount;
    return TEXT_PRESETS.filter(p => getTextPresetMeta(p).group === groupFilter).length;
  }, [groupFilter, totalCount]);

  const countLabel = q
    ? `${searchResults.length} / ${filteredTotal}`
    : groupFilter !== 'all'
      ? `${filteredTotal} / ${totalCount}`
      : `${totalCount} presets`;
  const activeGroupLabel =
    groupFilter !== 'all' ? TEXT_PRESET_GROUPS.find(g => g.id === groupFilter)?.label : undefined;

  return (
    <>
      <Section id="t-presets" title="Text & Animation Presets" subtitle={countLabel} flat>
        <button type="button" className="ib panel-full-center mb-xs" onClick={addKineticLayer}>
          + Add Kinetic Text Layer
        </button>
        <div className="search mb-xs">
          <input
            type="search"
            placeholder="Search text presets, moods, tags…"
            aria-label="Search text presets"
            value={presetQuery}
            onChange={e => setPresetQuery(e.target.value)}
          />
        </div>
        <FilterAccordion
          label="Filter"
          summary={activeGroupLabel ?? 'All categories'}
          active={groupFilter !== 'all'}
        >
          <div className="chips tpl-filters" role="group" aria-label="Filter text preset categories">
            <button
              type="button"
              className={`chip${groupFilter === 'all' ? ' on' : ''}`}
              aria-pressed={groupFilter === 'all'}
              onClick={() => setGroupFilter('all')}
            >
              All
            </button>
            {TEXT_PRESET_GROUPS.map(g => (
              <button
                key={g.id}
                type="button"
                className={`chip${groupFilter === g.id ? ' on' : ''}`}
                aria-pressed={groupFilter === g.id}
                onClick={() => setGroupFilter(g.id)}
              >
                {g.label}
              </button>
            ))}
          </div>
        </FilterAccordion>

        {q ? (
          searchResults.length > 0 ? (
            <div className="tgrid">
              {searchResults.map(p => {
                const meta = getTextPresetMeta(p);
                return (
                  <EffectPreviewCard
                    key={p.id}
                    kind="text-preset"
                    id={p.id}
                    label={p.name}
                    subtitle={`${meta.categoryLabel} · ${meta.mood}`}
                    active={selectedTextLayer?.text?.presetId === p.id}
                    onClick={() => applyLayerTextPreset(p)}
                  />
                );
              })}
            </div>
          ) : (
            <div className="hint">No text presets match “{q}”.</div>
          )
        ) : (
          visibleCategories.map(c => {
            const items = groupedPresets.get(c.id) ?? [];
            const isOpen = Boolean(openGroups[c.id]);
            return (
              <div key={c.id}>
                <CategoryHeader
                  id={`tp-${c.id}`}
                  label={c.label}
                  count={items.length}
                  open={isOpen}
                  onToggle={() => toggleGroup(c.id)}
                />
                {isOpen && (
                  <div className="tgrid">
                    {items.map(p => {
                      const meta = getTextPresetMeta(p);
                      return (
                        <EffectPreviewCard
                          key={p.id}
                          kind="text-preset"
                          id={p.id}
                          label={p.name}
                          subtitle={meta.mood}
                          active={selectedTextLayer?.text?.presetId === p.id}
                          onClick={() => applyLayerTextPreset(p)}
                        />
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })
        )}
      </Section>
      <TitleSection />
      <OverlaysSection />
      <LabelsSection />
      <LogoSection />
      <AnimSection />
      <BrandSection />
    </>
  );
}
