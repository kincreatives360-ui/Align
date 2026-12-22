import { toast } from '../state/toastStore';

/** Copy the active canvas frame as a PNG to the system clipboard. */
export async function copyFramePng(): Promise<void> {
  try {
    const canvas = document.getElementById('canvas') as HTMLCanvasElement | null;
    if (!canvas) throw new Error('Canvas not found');
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(b => (b ? resolve(b) : reject(new Error('Failed to copy'))), 'image/png');
    });
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    toast('Copied PNG to clipboard');
  } catch (err) {
    toast(err instanceof Error ? err.message : 'Could not copy frame', 'error');
  }
}
