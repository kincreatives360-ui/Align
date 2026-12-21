import { useState } from 'react';
import { useProject } from '../../state/store';
import { useExport } from '../../state/exportStore';
import { runBatchExport } from '../../export/run';
import type { FrameState } from '../../state/types';
import { Section } from '../controls/Section';

const BATCH_ASPECTS: FrameState['aspect'][] = ['16:9', '9:16', '1:1', '4:5'];

/** Multi-aspect batch export section with automatic framing zoom compensation. */
export function ExportBatchSection() {
  const state = useProject(s => s.state);
  const busy = useExport(s => s.phase === 'running');
  const [selected, setSelected] = useState<FrameState['aspect'][]>(['16:9', '9:16', '1:1']);

  const toggleAspect = (aspect: FrameState['aspect']) => {
    setSelected(prev =>
      prev.includes(aspect) ? prev.filter(a => a !== aspect) : [...prev, aspect],
    );
  };

  return (
    <Section id="x-batch" title="Batch export" subtitle="Multi-aspect" flat>
      <p className="hint">
        Export multiple aspect ratios in one pass with automatic camera framing compensation.
      </p>
      <div className="batch-grid" role="group" aria-label="Batch export aspects">
        {BATCH_ASPECTS.map(aspect => {
          const on = selected.includes(aspect);
          return (
            <button
              key={aspect}
              type="button"
              className={`batch-pill${on ? ' on' : ''}`}
              aria-pressed={on}
              onClick={() => toggleAspect(aspect)}
            >
              {aspect}
            </button>
          );
        })}
      </div>
      <button
        type="button"
        className="ib panel-full mt-sm"
        disabled={busy || selected.length === 0}
        onClick={() => { void runBatchExport(state, selected); }}
      >
        {busy ? 'Exporting…' : `Batch export ${selected.length} aspect${selected.length === 1 ? '' : 's'}`}
      </button>
    </Section>
  );
}
