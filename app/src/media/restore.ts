import type { MediaItem, ProjectState } from '../state/types';
import { getMedia } from './store';
import { putUrl } from './objectUrls';
import { register } from '../state/mediaRegistry';

/**
 * Re-hydrate media files from IndexedDB into memory and object URLs.
 * Survives page refreshes and restores local uploads safely.
 */
export async function restoreMedia(state: ProjectState): Promise<{ kept: MediaItem[]; missingCount: number }> {
  const kept: MediaItem[] = [];
  let missingCount = 0;

  for (const item of state.media.images) {
    if (item.libraryPath) {
      kept.push(item);
      continue;
    }

    try {
      const stored = await getMedia(item.id);
      if (stored && stored.blob) {
        const url = URL.createObjectURL(stored.blob);
        putUrl(item.id, url);
        kept.push(item);
      } else {
        missingCount++;
      }
    } catch {
      missingCount++;
    }
  }

  if (kept.length > 0) {
    register(kept);
  }

  return { kept, missingCount };
}
