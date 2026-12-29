import { useState } from 'react';
import { useProject } from '../../state/store';
import { useExport } from '../../state/exportStore';
import { enqueueExport, runExport } from '../../export/run';
import { DownloadIcon } from '../icons/DownloadIcon';
import { CloseIcon } from '../icons/CloseIcon';
import { toast } from '../../state/toastStore';
import type { ExportSettings } from '../../state/types';

/** The big Export button, plus live progress bar and export queue. */
export function ExportRunButton({ kind, label }: { kind: ExportSettings['kind']; label: string }) {
  const state = useProject(s => s.state);
  const phase = useExport(s => s.phase);
  const progress = useExport(s => s.progress);
  const progressLabel = useExport(s => s.label);
  const queue = useExport(s => s.queue);
  const [busy, setBusy] = useState(false);

  const running = phase === 'running' || busy;

  const go = async () => {
    const jobState = { ...state, export: { ...state.export, kind } };
    if (running) {
      enqueueExport(jobState, `${label} (${state.frame.aspect})`);
      toast('Added to export queue');
      return;
    }
    setBusy(true);
    try {
      await runExport(jobState);
      toast('Export finished');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Export failed');
    } finally {
      setBusy(false);
      useExport.getState().reset();
    }
  };

  return (
    <>
      <button type="button" className="btn-primary exp-big" onClick={go}>
        <DownloadIcon />
        {running ? `Queue ${label.toLowerCase()}` : label}
      </button>

      {running && (
        <>
          <div className="progress" role="progressbar" aria-valuenow={Math.round(progress * 100)}>
            <i style={{ width: `${Math.round(progress * 100)}%` }} />
          </div>
          <button
            type="button"
            className="ib ghost sm mt-xs"
            onClick={() => useExport.getState().cancel()}
          >
            Cancel export
          </button>
        </>
      )}
      {progressLabel && <div className="hint">{progressLabel}</div>}

      {queue.length > 0 && (
        <div className="exp-queue mt-sm">
          <div className="kf-bar">
            <span className="kf-time">Queue ({queue.length})</span>
            {queue.some(j => j.status !== 'queued' && j.status !== 'running') && (
              <button
                type="button"
                className="ib ghost sm"
                onClick={() => useExport.getState().clearFinishedJobs()}
              >
                Clear done
              </button>
            )}
          </div>
          <div className="rec-list">
            {queue.map(job => (
              <div key={job.id} className="rec-item">
                <div className="rec-meta">
                  <div className="rec-name">{job.label}</div>
                  <div className="hint">
                    {job.status === 'running'
                      ? `Rendering ${Math.round(job.progress * 100)}%`
                      : job.status === 'error'
                        ? (job.error || 'Failed')
                        : job.status}
                  </div>
                </div>
                {job.status !== 'running' && (
                  <button
                    type="button"
                    className="ib ghost sm"
                    aria-label={`Remove ${job.label} from queue`}
                    onClick={() => useExport.getState().removeJob(job.id)}
                  >
                    <CloseIcon size={11} />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
