import { useMemo, useState } from 'react';
import { TitleSection } from './TitleSection';
import { LabelsSection } from './LabelsSection';
import { LogoSection } from './LogoSection';
import { AnimSection } from './AnimSection';
import { BrandSection } from './BrandSection';
import { OverlaysSection } from './OverlaysSection';
import { Section } from '../controls/Section';
import { EffectPreviewCard } from '../controls/EffectPreviewCard';
import { CategoryHeader } from './CategoryHeader';
import {
  TEXT_PRESETS,
  TEXT_PRESET_CATEGORIES,
  type TextPresetCategoryId,
  type TextPresetDef,
} from '../../templates/textPresets';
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
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    'change-font': true,
    motion: true,
  });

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

  const q = presetQuery.trim().toLowerCase();
  const totalCount = TEXT_PRESETS.length;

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
      const catLabel = TEXT_PRESET_CATEGORIES.find(c => c.id === p.category)?.label.toLowerCase() ?? '';
      return p.name.toLowerCase().includes(q) || p.category.includes(q) || catLabel.includes(q);
    });
  }, [q]);

  const countLabel = q ? `${searchResults.length} / ${totalCount}` : `${totalCount} presets`;

  return (
    <>
      <Section id="t-presets" title="Text & Animation Presets" subtitle={countLabel} flat>
        <button type="button" className="ib panel-full-center mb-xs" onClick={addKineticLayer}>
          + Add Kinetic Text Layer
        </button>
        <div className="search mb-xs">
          <input
            type="search"
            placeholder="Search text presets…"
            aria-label="Search text presets"
            value={presetQuery}
            onChange={e => setPresetQuery(e.target.value)}
          />
        </div>

        {q ? (
          searchResults.length > 0 ? (
            <div className="tgrid">
              {searchResults.map(p => (
                <EffectPreviewCard
                  key={p.id}
                  kind="text-preset"
                  id={p.id}
                  label={p.name}
                  subtitle={p.category}
                  active={selectedTextLayer?.text?.presetId === p.id}
                  onClick={() => applyLayerTextPreset(p)}
                />
              ))}
            </div>
          ) : (
            <div className="hint">No text presets match “{presetQuery.trim()}”.</div>
          )
        ) : (
          TEXT_PRESET_CATEGORIES.map(c => {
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
                    {items.map(p => (
                      <EffectPreviewCard
                        key={p.id}
                        kind="text-preset"
                        id={p.id}
                        label={p.name}
                        subtitle={c.label}
                        active={selectedTextLayer?.text?.presetId === p.id}
                        onClick={() => applyLayerTextPreset(p)}
                      />
                    ))}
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
