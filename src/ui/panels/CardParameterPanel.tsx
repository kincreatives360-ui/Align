import { useProject } from '../../state/store';
import { useUi } from '../../state/uiStore';
import type { CardOverride } from '../../state/types';
import { BackIcon } from '../icons/BackIcon';

/** Parameter panel shown when a template card is selected on the canvas. */
export function CardParameterPanel() {
  const sel = useUi(s => s.canvasSelection);
  const state = useProject(s => s.state);

  if (!sel || sel.kind !== 'card') {
    return (
      <div className="card-param-panel">
        <h3>Card Parameters</h3>
        <p style={{ fontSize: 12, opacity: 0.7, margin: 0 }}>
          Click any template card on the canvas to edit its individual position, scale, rotation, opacity, and rim light.
        </p>
      </div>
    );
  }

  const cardIdx = sel.index;
  const ov: CardOverride = state.style.cardOverrides?.[cardIdx] ?? {};

  const updateOverride = (patch: Partial<CardOverride>, commit = false) => {
    useProject.getState().mutate(s => ({
      ...s,
      style: {
        ...s.style,
        cardOverrides: {
          ...(s.style.cardOverrides ?? {}),
          [cardIdx]: {
            ...(s.style.cardOverrides?.[cardIdx] ?? {}),
            ...patch,
          },
        },
      },
    }));
    if (commit) useProject.getState().commit();
  };

  const resetCard = () => {
    useProject.getState().mutate(s => {
      const next = { ...(s.style.cardOverrides ?? {}) };
      delete next[cardIdx];
      return {
        ...s,
        style: {
          ...s.style,
          cardOverrides: next,
        },
      };
    });
    useProject.getState().commit();
  };

  return (
    <div className="card-param-panel">
      <div className="trans-head">
        <button
          type="button"
          className="ib ghost"
          aria-label="Back to scene"
          title="Return to scene inspector"
          onClick={() => useUi.getState().setCanvasSelection(null)}
        >
          <BackIcon />
        </button>
        <div>
          <div className="trans-title">Card {cardIdx + 1}</div>
          <div className="trans-sub">Per-card override</div>
        </div>
        <button type="button" className="ib ghost sm" onClick={resetCard}>
          Reset
        </button>
      </div>

      <div className="param-row">
        <label>Position X</label>
        <input
          type="number"
          step="0.05"
          value={ov.x ?? 0}
          onChange={e => updateOverride({ x: Number(e.target.value) })}
          onBlur={() => useProject.getState().commit()}
        />
      </div>
      <div className="param-row">
        <label>Position Y</label>
        <input
          type="number"
          step="0.05"
          value={ov.y ?? 0}
          onChange={e => updateOverride({ y: Number(e.target.value) })}
          onBlur={() => useProject.getState().commit()}
        />
      </div>
      <div className="param-row">
        <label>Position Z</label>
        <input
          type="number"
          step="0.05"
          value={ov.z ?? 0}
          onChange={e => updateOverride({ z: Number(e.target.value) })}
          onBlur={() => useProject.getState().commit()}
        />
      </div>

      <div className="param-row">
        <label>Scale X</label>
        <input
          type="number"
          step="0.05"
          min="0.1"
          max="5"
          value={ov.sx ?? 1}
          onChange={e => updateOverride({ sx: Number(e.target.value) })}
          onBlur={() => useProject.getState().commit()}
        />
      </div>
      <div className="param-row">
        <label>Scale Y</label>
        <input
          type="number"
          step="0.05"
          min="0.1"
          max="5"
          value={ov.sy ?? 1}
          onChange={e => updateOverride({ sy: Number(e.target.value) })}
          onBlur={() => useProject.getState().commit()}
        />
      </div>

      <div className="param-row">
        <label>Rotation X (°)</label>
        <input
          type="number"
          step="1"
          value={ov.rx ?? 0}
          onChange={e => updateOverride({ rx: Number(e.target.value) })}
          onBlur={() => useProject.getState().commit()}
        />
      </div>
      <div className="param-row">
        <label>Rotation Y (°)</label>
        <input
          type="number"
          step="1"
          value={ov.ry ?? 0}
          onChange={e => updateOverride({ ry: Number(e.target.value) })}
          onBlur={() => useProject.getState().commit()}
        />
      </div>
      <div className="param-row">
        <label>Rotation Z (°)</label>
        <input
          type="number"
          step="1"
          value={ov.rz ?? 0}
          onChange={e => updateOverride({ rz: Number(e.target.value) })}
          onBlur={() => useProject.getState().commit()}
        />
      </div>

      <div className="param-row">
        <label>Opacity</label>
        <input
          type="number"
          step="0.05"
          min="0"
          max="1"
          value={ov.opacity ?? 1}
          onChange={e => updateOverride({ opacity: Math.max(0, Math.min(1, Number(e.target.value))) })}
          onBlur={() => useProject.getState().commit()}
        />
      </div>

      <div className="param-row">
        <label>Rim Light</label>
        <input
          type="number"
          step="0.05"
          min="0"
          max="3"
          value={ov.border ?? state.style.card.border}
          onChange={e => updateOverride({ border: Math.max(0, Number(e.target.value)) })}
          onBlur={() => useProject.getState().commit()}
        />
      </div>
    </div>
  );
}
