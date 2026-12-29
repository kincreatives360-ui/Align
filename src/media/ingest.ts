import type { MediaItem } from '../state/types';
import { useProject } from '../state/store';
import { register } from '../state/mediaRegistry';
import { putUrl } from './objectUrls';
import { putMedia } from './store';
import { unzipSync } from 'fflate';

const IMAGE = /^image\//;
const VIDEO = /^video\//;
const EXT_MIME: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  avif: 'image/avif',
  svg: 'image/svg+xml',
  mp4: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
};
const nextId = () => `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/** Read a file's pixel size without decoding the whole thing into the page. */
async function measure(file: File, kind: 'image' | 'video'): Promise<{ w: number; h: number; duration?: number }> {
  const url = URL.createObjectURL(file);
  try {
    if (kind === 'image') {
      const img = new Image();
      img.src = url;
      await img.decode();
      return { w: img.naturalWidth, h: img.naturalHeight };
    }

    const video = document.createElement('video');
    video.preload = 'metadata';
    video.src = url;
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error('Could not read video'));
    });
    return { w: video.videoWidth, h: video.videoHeight, duration: video.duration };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function classify(file: File): 'image' | 'video' | null {
  if (IMAGE.test(file.type)) return 'image';
  if (VIDEO.test(file.type)) return 'video';
  return null;
}

const MAX_ZIP_FILES = 100;
const MAX_ZIP_BYTES = 250 * 1024 * 1024;

async function expandZipFiles(files: Iterable<File>): Promise<File[]> {
  const expanded: File[] = [];
  for (const file of files) {
    const isZip =
      file.name.toLowerCase().endsWith('.zip') ||
      file.type === 'application/zip' ||
      file.type === 'application/x-zip-compressed';
    if (!isZip) {
      expanded.push(file);
      continue;
    }
    try {
      let acceptedCount = 0;
      let totalBytes = 0;
      const entries = unzipSync(new Uint8Array(await file.arrayBuffer()), {
        filter(info) {
          if (info.name.endsWith('/') || info.name.includes('__MACOSX/')) return false;
          const base = info.name.split('/').pop() ?? info.name;
          if (!base || base.startsWith('.')) return false;
          const ext = base.split('.').pop()?.toLowerCase() ?? '';
          if (!EXT_MIME[ext]) return false;
          if (acceptedCount >= MAX_ZIP_FILES) return false;
          if (totalBytes + info.originalSize > MAX_ZIP_BYTES) return false;
          acceptedCount += 1;
          totalBytes += info.originalSize;
          return true;
        },
      });
      const names = Object.keys(entries).sort();
      for (const name of names) {
        const base = name.split('/').pop() ?? name;
        const ext = base.split('.').pop()?.toLowerCase() ?? '';
        const mime = EXT_MIME[ext];
        if (!mime) continue;
        const data = entries[name];
        expanded.push(new File([data.slice()], base, { type: mime }));
      }
    } catch {
      /* skip invalid zip */
    }
  }
  return expanded;
}

/**
 * Turn dropped or picked files (including .zip archives) into media items and
 * append them in order. Anything we cannot read is skipped rather than breaking
 * the whole batch.
 */
export async function addFiles(files: Iterable<File>): Promise<number> {
  const accepted: MediaItem[] = [];
  const flatFiles = await expandZipFiles(files);

  for (const file of flatFiles) {
    const kind = classify(file);
    if (!kind) continue;

    try {
      const { w, h, duration } = await measure(file, kind);
      const id = nextId();

      // Store blob in IndexedDB for persistence
      await putMedia({
        id,
        kind,
        name: file.name,
        width: w,
        height: h,
        duration,
        blob: file,
        createdAt: Date.now(),
      });

      // Also create object URL for immediate use
      putUrl(id, URL.createObjectURL(file));

      const item: MediaItem = {
        id,
        kind,
        name: file.name,
        width: w,
        height: h,
      };
      if (duration !== undefined && Number.isFinite(duration)) item.duration = duration;
      accepted.push(item);
    } catch {
      /* unreadable file — skip it and keep going */
    }
  }

  if (accepted.length === 0) return 0;

  register(accepted);

  useProject.getState().mutate(s => ({
    ...s,
    media: { ...s.media, images: [...s.media.images, ...accepted] },
  }));
  useProject.getState().commit();

  return accepted.length;
}
