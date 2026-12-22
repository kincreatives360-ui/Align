import type { ProjectState } from './types';
import { putProject, getProject, deleteProject } from '../media/store';

const RECOVERY_INDEX_KEY = 'ac-recovery-v1';
const MAX_SNAPSHOTS = 5;
const MIN_INTERVAL_MS = 30_000;

export interface RecoveryEntry {
  id: string;
  name: string;
  shots: number;
  createdAt: number;
}

let lastSnapshotAt = 0;
let queue: Promise<void> = Promise.resolve();
const listeners = new Set<() => void>();

export function onRecoveryChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

function notify(): void {
  for (const fn of listeners) fn();
}

export function listRecovery(): RecoveryEntry[] {
  try {
    const raw = localStorage.getItem(RECOVERY_INDEX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeIndex(entries: RecoveryEntry[]): void {
  localStorage.setItem(RECOVERY_INDEX_KEY, JSON.stringify(entries.slice(0, MAX_SNAPSHOTS)));
}

/**
 * Save a timestamped recovery snapshot into IndexedDB (up to 5 retained).
 * When `force` is false (autosave), throttled to once every 30s.
 */
export function saveRecovery(state: ProjectState, force = false): Promise<void> {
  const now = Date.now();
  if (!force && now - lastSnapshotAt < MIN_INTERVAL_MS) {
    return Promise.resolve();
  }
  lastSnapshotAt = now;

  queue = queue
    .catch(() => {})
    .then(async () => {
      const id = `recovery:${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      const name = state.name || 'Untitled project';
      await putProject({
        id,
        name,
        data: JSON.stringify(state),
        createdAt: now,
        updatedAt: now,
      });

      const prev = listRecovery();
      const next: RecoveryEntry[] = [
        { id, name, shots: state.shots?.length ?? 1, createdAt: now },
        ...prev,
      ];
      try {
        writeIndex(next);
      } catch (err) {
        await deleteProject(id).catch(() => {});
        throw err;
      }
      await Promise.all(
        next.slice(MAX_SNAPSHOTS).map(old => deleteProject(old.id).catch(() => {})),
      );
      notify();
    });

  return queue;
}

export async function readRecovery(entry: RecoveryEntry): Promise<unknown> {
  const record = await getProject(entry.id);
  if (!record || !record.data) {
    throw new Error('Recovery snapshot is unavailable.');
  }
  return JSON.parse(record.data);
}
