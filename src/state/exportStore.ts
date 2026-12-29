import { create } from 'zustand';
import type { ExportSettings, ProjectState } from './types';

/**
 * Export progress and background export queue, kept out of project state —
 * transient UI, never saved and never undoable.
 */
export type ExportPhase = 'idle' | 'running' | 'done' | 'error';

export interface ExportQueueJob {
  id: string;
  label: string;
  kind: ExportSettings['kind'];
  aspect: ProjectState['frame']['aspect'];
  status: 'queued' | 'running' | 'done' | 'error' | 'cancelled';
  progress: number;
  error?: string;
  state: ProjectState;
}

interface ExportStore {
  phase: ExportPhase;
  /** 0 → 1 */
  progress: number;
  /** What is being done right now, e.g. "Rendering frame 40 of 300". */
  label: string;
  controller: AbortController | null;
  queue: ExportQueueJob[];
  activeJobId: string | null;
  start: (label?: string) => AbortController;
  update: (progress: number, label?: string) => void;
  cancel: () => void;
  finish: () => void;
  fail: (label: string) => void;
  reset: () => void;
  enqueue: (job: Omit<ExportQueueJob, 'id' | 'status' | 'progress'>) => string;
  updateJob: (id: string, patch: Partial<ExportQueueJob>) => void;
  removeJob: (id: string) => void;
  clearFinishedJobs: () => void;
}

let jobSeq = 0;

export const useExport = create<ExportStore>((set, get) => ({
  phase: 'idle',
  progress: 0,
  label: '',
  controller: null,
  queue: [],
  activeJobId: null,

  start: (label = 'Preparing…') => {
    const controller = new AbortController();
    set({ phase: 'running', progress: 0, label, controller });
    return controller;
  },
  update: (progress, label) =>
    set(s => ({
      progress,
      label: label ?? s.label,
      phase: 'running',
      queue: s.activeJobId
        ? s.queue.map(j => (j.id === s.activeJobId ? { ...j, progress } : j))
        : s.queue,
    })),
  cancel: () => {
    get().controller?.abort();
  },
  finish: () => set(s => ({ phase: 'done', progress: 1, label: s.label, controller: null })),
  fail: label => set({ phase: 'error', label, controller: null }),
  reset: () => set({ phase: 'idle', progress: 0, label: '', controller: null }),

  enqueue: job => {
    jobSeq += 1;
    const id = `exp-${Date.now().toString(36)}-${jobSeq}`;
    set(s => ({
      queue: [...s.queue, { ...job, id, status: 'queued', progress: 0 }],
    }));
    return id;
  },
  updateJob: (id, patch) =>
    set(s => ({
      queue: s.queue.map(j => (j.id === id ? { ...j, ...patch } : j)),
      activeJobId: patch.status === 'running' ? id : (s.activeJobId === id && patch.status ? null : s.activeJobId),
    })),
  removeJob: id =>
    set(s => ({
      queue: s.queue.filter(j => j.id !== id),
    })),
  clearFinishedJobs: () =>
    set(s => ({
      queue: s.queue.filter(j => j.status === 'queued' || j.status === 'running'),
    })),
}));
