import { useProject } from './store';
import { migrate } from './migrate';
import { toast } from './toastStore';
import { newProject } from './defaults';
import { register } from './mediaRegistry';

/** Parse and install a project file dropped or picked from disk. */
export async function openProject(file: File): Promise<void> {
  try {
    const text = await file.text();
    const parsed = JSON.parse(text) as unknown;
    const state = migrate(parsed);

    // Extract any embedded data URLs into IndexedDB & object URLs
    const { dataURLToBlob } = await import('../media/library');
    const { putMedia } = await import('../media/store');
    const { putUrl } = await import('../media/objectUrls');

    for (const m of state.media.images) {
      const src = (m as any).src;
      if (src && typeof src === 'string' && src.startsWith('data:')) {
        try {
          const blob = await dataURLToBlob(src);
          await putMedia({
            id: m.id,
            kind: m.kind || 'image',
            name: m.name || '',
            width: m.width || 0,
            height: m.height || 0,
            duration: m.duration,
            blob,
            createdAt: Date.now(),
          });
          const url = URL.createObjectURL(blob);
          putUrl(m.id, url);
          delete (m as any).src;
        } catch {
          /* ignore */
        }
      }
    }

    register(state.media.images);
    useProject.getState().replace(state);
    toast(`Opened ${file.name}`);
  } catch {
    toast('That file is not a valid project');
  }
}

/** Serialise the current project, ready to write to disk. */
export function projectJson(): string {
  return JSON.stringify(useProject.getState().state, null, 2);
}

/** A brand-new project, replacing whatever is open. */
export function newProjectFile(): void {
  useProject.getState().replace(newProject());
}
