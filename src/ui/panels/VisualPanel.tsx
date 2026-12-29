import { useState } from 'react';
import { useProject } from '../../state/store';
import { getPath, setPath } from '../../state/path';
import { sectionModified, type ControlSection } from '../../state/controls';
import { BASE_SECTIONS } from './sections';
import { PRESET_KEYS, STYLE_PRESETS, presetBg } from '../presets';
import { CloseIcon } from '../icons/CloseIcon';
import { toast } from '../../state/toastStore';
import { loadCustomLooks, saveCustomLook, deleteCustomLook, type CustomLook } from '../../state/customLooks';
import { Section } from '../controls/Section';
import { ColorInput } from '../controls/ColorInput';
import { ControlRenderer } from '../controls/ControlRenderer';
import { BackgroundSectionControls } from './BackgroundSectionControls';
import { getActiveShotIndex } from '../../state/shots';
import type { ProjectState } from '../../state/types';

function collectSceneColors(state: ProjectState): Array<{ hex: string; label: string }> {
  const seen = new Map<string, string>();
  const add = (hex: string | undefined, label: string) => {
    if (!hex || !/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex)) return;
    const norm = hex.toLowerCase();
    if (!seen.has(norm)) seen.set(norm, label);
  };
  const s = state.style;
  if (!s.bg.transparent) {
    add(s.bg.c[0], 'Background');
    if (s.bg.mode !== 'solid') {
      add(s.bg.c[1], 'BG 2');
      add(s.bg.c[2], 'BG 3');
    }
  }
  if (s.title.on) add(s.title.color, 'Title');
  if (s.card.back === 'solid') add(s.card.backColor, 'Card back');
  if (s.card.tintA > 0) add(s.card.tint, 'Card tint');
  if (s.shadow.on) add(s.shadow.color, 'Shadow');
  for (const ov of s.overlays ?? []) {
    if (!ov.on) continue;
    add(ov.color, ov.label || 'Overlay');
    if (ov.kind !== 'text') add(ov.bgColor, `${ov.label || 'Overlay'} fill`);
  }
  const activeShot = state.shots[getActiveShotIndex(state)];
  for (const l of activeShot?.layers ?? []) {
    if (!l.visible) continue;
    if (l.text) add(l.text.color, l.name);
    if (l.shape) add(l.shape.color, l.name);
    if (l.vector) {
      add(l.vector.color, l.name);
      add(l.vector.accentColor, `${l.name} accent`);
    }
  }
  return Array.from(seen.entries()).map(([hex, label]) => ({ hex, label }));
}

function replaceSceneColor(state: ProjectState, fromHex: string, toHex: string): ProjectState {
  const match = (v?: string) => Boolean(v && v.toLowerCase() === fromHex);
  const swap = (v: string) => (match(v) ? toHex : v);
  const nextStyle = {
    ...state.style,
    bg: { ...state.style.bg, c: state.style.bg.c.map(swap) },
    title: { ...state.style.title, color: swap(state.style.title.color) },
    card: {
      ...state.style.card,
      backColor: swap(state.style.card.backColor),
      tint: swap(state.style.card.tint),
    },
    shadow: { ...state.style.shadow, color: swap(state.style.shadow.color) },
    overlays: (state.style.overlays ?? []).map(ov => ({
      ...ov,
      color: swap(ov.color),
      bgColor: swap(ov.bgColor),
    })),
  };
  const idx = getActiveShotIndex(state);
  const nextShots = state.shots.map((sh, i) =>
    i !== idx
      ? sh
      : {
          ...sh,
          style: nextStyle,
          layers: (sh.layers ?? []).map(l => ({
            ...l,
            ...(l.text ? { text: { ...l.text, color: swap(l.text.color) } } : {}),
            ...(l.shape ? { shape: { ...l.shape, color: swap(l.shape.color) } } : {}),
            ...(l.vector
              ? {
                  vector: {
                    ...l.vector,
                    color: swap(l.vector.color),
                    accentColor: l.vector.accentColor ? swap(l.vector.accentColor) : l.vector.accentColor,
                  },
                }
              : {}),
          })),
        },
  );
  return { ...state, style: nextStyle, shots: nextShots };
}

const CAMERA_PRESETS = [
  { id: 'iso', label: 'Isometric', fov: 28, zoom: 1, orbit: 35, tilt: -22 },
  { id: 'hero', label: 'Low Hero', fov: 36, zoom: 1.15, orbit: -18, tilt: 14 },
  { id: 'flat', label: 'Flatlay', fov: 24, zoom: 1, orbit: 0, tilt: -68 },
  { id: 'close', label: 'Close-Up', fov: 32, zoom: 1.55, orbit: 12, tilt: -6 },
] as const;

/**
 * The look inspector. Base sections (Background, Cards, Camera) sit at top level,
 * while Shadow, Shade, Blur, Glass, Card glass, Liquid lens, and every individual
 * effect live inside the collapsible `Styles` section.
 */
export function VisualPanel() {
  const state = useProject(s => s.state);
  const [customLooks, setCustomLooks] = useState<CustomLook[]>(() => loadCustomLooks());
  const [lookName, setLookName] = useState('');

  const applyCustomLook = (look: CustomLook) => {
    useProject.getState().mutate(s => ({
      ...s,
      style: {
        ...s.style,
        ...structuredClone(look.style),
      },
    }));
    useProject.getState().commit();
  };

  const applyPreset = (key: string) => {
    const preset = STYLE_PRESETS[key];
    if (!preset) return;
    useProject.getState().mutate(s => {
      let next = s;
      for (const [group, values] of Object.entries(preset.s)) {
        for (const [k, value] of Object.entries(values)) {
          if ((group === 'title' && k === 'text')
            || (group === 'labels' && ['tl', 'tr', 'bl', 'br'].includes(k))
            || (group === 'logo' && k === 'id')) continue;
          next = setPath(next, `style.${group}.${k}`, value);
        }
      }
      const fx = next.style.fx;
      next = setPath(next, 'style.fx.grainOn', fx.grain > 0);
      next = setPath(next, 'style.fx.vignetteOn', fx.vignette !== 0);
      next = setPath(next, 'style.fx.bloomOn', fx.bloom > 0);
      next = setPath(next, 'style.fx.chromaOn', fx.chroma !== 0);
      next = setPath(next, 'style.fx.contrastOn', fx.contrast !== 1);
      next = setPath(next, 'style.fx.saturationOn', fx.saturation !== 1 || (fx.vibrance ?? 0) !== 0);
      next = setPath(next, 'style.fx.exposureOn', fx.exposure !== 1 || (fx.gamma ?? 1) !== 1);
      next = setPath(next, 'style.fx.halftoneOn', Boolean(preset.s.fx.halftoneOn));
      next = setPath(next, 'style.fx.scanlinesOn', Boolean(preset.s.fx.scanlinesOn));
      next = setPath(next, 'style.fx.posterizeOn', Boolean(preset.s.fx.posterizeOn));
      next = setPath(next, 'style.fx.pixelateOn', Boolean(preset.s.fx.pixelateOn));
      next = setPath(next, 'style.fx.halationOn', Boolean(preset.s.fx.halationOn));
      next = setPath(next, 'style.fx.gradientMapOn', Boolean(preset.s.fx.gradientMapOn));
      if (preset.s.card.material === undefined) next = setPath(next, 'style.card.material', 'none');
      if (preset.s.card.bodyMode === undefined) next = setPath(next, 'style.card.bodyMode', 'smooth');
      if (preset.s.card.tangent === undefined) next = setPath(next, 'style.card.tangent', 'auto');
      if (preset.s.card.inertia === undefined) next = setPath(next, 'style.card.inertia', 0);
      return next;
    });
    useProject.getState().commit();
  };

  const resetSection = (section: ControlSection) => {
    useProject.getState().mutate(s => {
      let next = s;
      for (const control of section.controls) {
        if (control.type === 'header') continue;
        next = setPath(next, control.path, control.def);
      }
      if (section.togglePath) next = setPath(next, section.togglePath, false);
      return next;
    });
    useProject.getState().commit();
  };

  const renderSection = (section: ControlSection) => {
    const togglePath = section.togglePath;
    const toggleOn = togglePath ? Boolean(getPath(state, togglePath)) : undefined;

    return (
      <Section
        key={section.id}
        id={section.id}
        title={section.title}
        subtitle={section.subtitle}
        flat
        toggleOn={toggleOn}
        onToggle={
          togglePath
            ? next => {
                useProject.getState().set(togglePath, next);
                useProject.getState().commit();
              }
            : undefined
        }
        onReset={() => resetSection(section)}
        modified={sectionModified(section, state)}
      >
        {section.id === 'v-bg' ? (
          <BackgroundSectionControls />
        ) : (
          <>
            {section.id === 'v-cam' && (
              <div className="cam-presets" role="group" aria-label="Camera presets">
                {CAMERA_PRESETS.map(p => (
                  <button
                    key={p.id}
                    type="button"
                    className="cam-preset-btn"
                    onClick={() => {
                      useProject.getState().mutate(s => ({
                        ...s,
                        style: {
                          ...s.style,
                          camera: { ...s.style.camera, fov: p.fov, zoom: p.zoom, orbit: p.orbit, tilt: p.tilt },
                        },
                      }));
                      useProject.getState().commit();
                    }}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            )}
            {section.controls.map((control, i) => (
              <ControlRenderer key={`${section.id}-${i}`} def={control} />
            ))}
          </>
        )}
      </Section>
    );
  };

  return (
    <>
      <div className="look-section">
        <div className="grp-h">One-click looks</div>
        <div className="presets">
          {PRESET_KEYS.map(key => {
            const preset = STYLE_PRESETS[key];
            return (
              <button
                key={key}
                className="preset"
                onClick={() => applyPreset(key)}
                title={preset.name}
              >
                <div className="pv" style={{ background: presetBg(key) }} />
                <span>{preset.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="look-section">
        <div className="grp-h">My looks</div>
        <div className="mylook-save">
          <input
            className="txt"
            type="text"
            aria-label="Look name"
            placeholder="Name this look…"
            value={lookName}
            onChange={e => setLookName(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter') {
                setCustomLooks(saveCustomLook(lookName, state.style));
                setLookName('');
              }
            }}
          />
          <button
            type="button"
            className="ib"
            onClick={() => {
              setCustomLooks(saveCustomLook(lookName, state.style));
              setLookName('');
            }}
          >
            Save
          </button>
        </div>
        {customLooks.length > 0 && (
          <div className="mylook-list">
            {customLooks.map(look => (
              <div key={look.id} className="mylook-chip">
                <button
                  type="button"
                  className="mylook-apply"
                  onClick={() => applyCustomLook(look)}
                  title={`Apply "${look.name}"`}
                >
                  <span className="mylook-dot" style={{ background: look.swatch }} />
                  <span>{look.name}</span>
                </button>
                <button
                  type="button"
                  className="mylook-del"
                  aria-label={`Delete look ${look.name}`}
                  onClick={() => setCustomLooks(deleteCustomLook(look.id))}
                >
                  <CloseIcon size={11} />
                </button>
              </div>
            ))}
          </div>
        )}
        {state.shots.length > 1 && (
          <button
            type="button"
            className="ib ghost sm mt-xs panel-full-center"
            onClick={() => {
              const src = useProject.getState().state.style;
              useProject.getState().mutate(s => ({
                ...s,
                shots: s.shots.map(sh => ({
                  ...sh,
                  style: {
                    ...structuredClone(src),
                    title: { ...structuredClone(src.title), text: sh.style.title.text },
                    labels: {
                      ...structuredClone(src.labels),
                      tl: sh.style.labels.tl,
                      tr: sh.style.labels.tr,
                      bl: sh.style.labels.bl,
                      br: sh.style.labels.br,
                    },
                    logo: { ...structuredClone(src.logo), id: sh.style.logo.id },
                  },
                })),
              }));
              useProject.getState().commit();
              toast(`Copied look to all ${state.shots.length} shots`);
            }}
          >
            Copy look to all {state.shots.length} shots
          </button>
        )}
      </div>

      {BASE_SECTIONS.map(renderSection)}

      {(() => {
        const sceneColors = collectSceneColors(state);
        if (sceneColors.length === 0) return null;
        return (
          <Section
            id="v-colors"
            title="Selected colours"
            subtitle={`${sceneColors.length} active in shot`}
            flat
          >
            {sceneColors.map(({ hex, label }) => (
              <ColorInput
                key={`${hex}-${label}`}
                def={{ type: 'color', path: `scene.color.${hex}`, label, def: hex }}
                value={hex}
                onChange={nextHex => {
                  useProject.getState().mutate(s => replaceSceneColor(s, hex, nextHex));
                }}
                onCommit={() => useProject.getState().commit()}
              />
            ))}
          </Section>
        );
      })()}
    </>
  );
}
