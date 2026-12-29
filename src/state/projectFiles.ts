import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { useProject } from './store';
import { migrate } from './migrate';
import { toast } from './toastStore';
import { newProject } from './defaults';
import { register } from './mediaRegistry';
import type { ProjectState } from './types';

/** Package the current project JSON + referenced IndexedDB media/audio blobs into a single `.align.zip` bundle. */
export async function exportAlignBundle(state: ProjectState): Promise<Blob> {
  const { getMedia } = await import('../media/store');
  const { getUrl } = await import('../media/objectUrls');

  const files: Record<string, [Uint8Array, { level: 0 }]> = {};
  const manifest: Record<string, { kind: 'image' | 'video'; name: string; type: string; width: number; height: number; duration?: number }> = {};

  const allMedia = new Map<string, ProjectState['media']['images'][number]>();
  for (const m of state.media.images) allMedia.set(m.id, m);
  for (const sh of state.shots) {
    for (const m of sh.media.images) allMedia.set(m.id, m);
  }

  for (const [id, m] of allMedia) {
    if (m.libraryPath) continue;
    const rec = await getMedia(id).catch(() => undefined);
    let blob = rec?.blob;
    if (!blob) {
      const url = getUrl(id);
      if (url) blob = await fetch(url).then(r => r.blob()).catch(() => undefined);
    }
    if (!blob) continue;
    files[`media/${id}`] = [new Uint8Array(await blob.arrayBuffer()), { level: 0 }];
    manifest[id] = {
      kind: m.kind,
      name: m.name,
      type: blob.type || (m.kind === 'video' ? 'video/mp4' : 'image/png'),
      width: m.width,
      height: m.height,
      duration: m.duration,
    };
  }

  if (state.audio?.id) {
    const rec = await getMedia(state.audio.id).catch(() => undefined);
    if (rec?.blob) {
      files[`audio/${state.audio.id}`] = [new Uint8Array(await rec.blob.arrayBuffer()), { level: 0 }];
      manifest[state.audio.id] = {
        kind: 'video',
        name: state.audio.name,
        type: rec.blob.type || 'audio/mpeg',
        width: 0,
        height: 0,
        duration: state.audio.duration,
      };
    }
  }

  files['project.json'] = [strToU8(JSON.stringify(state, null, 2)), { level: 0 }];
  files['manifest.json'] = [strToU8(JSON.stringify(manifest, null, 2)), { level: 0 }];

  const zipped = zipSync(files);
  return new Blob([zipped as unknown as BlobPart], { type: 'application/zip' });
}

/** Parse and install a project file (`.json` or `.align.zip` bundle) dropped or picked from disk. */
export async function openProject(file: File): Promise<void> {
  try {
    const { putMedia } = await import('../media/store');
    const { putUrl } = await import('../media/objectUrls');

    const isZip =
      file.name.toLowerCase().endsWith('.zip') ||
      file.type === 'application/zip' ||
      file.type === 'application/x-zip-compressed';

    if (isZip) {
      const entries = unzipSync(new Uint8Array(await file.arrayBuffer()));
      const projBytes = entries['project.json'];
      if (!projBytes) throw new Error('Missing project.json in bundle');
      const parsed = JSON.parse(strFromU8(projBytes)) as unknown;
      const state = migrate(parsed);
      const manifest = entries['manifest.json']
        ? (JSON.parse(strFromU8(entries['manifest.json'])) as Record<string, { kind: 'image' | 'video'; name: string; type: string; width: number; height: number; duration?: number }>)
        : {};

      for (const [entryName, bytes] of Object.entries(entries)) {
        if (!entryName.startsWith('media/') && !entryName.startsWith('audio/')) continue;
        const id = entryName.slice(entryName.indexOf('/') + 1);
        const meta = manifest[id];
        const blob = new Blob([bytes.slice()], { type: meta?.type || 'application/octet-stream' });
        await putMedia({
          id,
          kind: meta?.kind || 'image',
          name: meta?.name || id,
          width: meta?.width || 0,
          height: meta?.height || 0,
          duration: meta?.duration,
          blob,
          createdAt: Date.now(),
        }).catch(() => {});
        if (entryName.startsWith('media/')) {
          putUrl(id, URL.createObjectURL(blob));
        }
      }

      register([
        ...state.media.images,
        ...state.shots.flatMap(sh => sh.media.images),
      ]);
      useProject.getState().replace(state);
      toast(`Opened bundle ${file.name}`);
      return;
    }

    const text = await file.text();
    const parsed = JSON.parse(text) as unknown;
    const state = migrate(parsed);

    // Extract any embedded data URLs into IndexedDB & object URLs
    const { dataURLToBlob } = await import('../media/library');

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
