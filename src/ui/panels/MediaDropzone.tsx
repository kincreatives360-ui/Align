import { PlusIcon } from '../icons/PlusIcon';

/**
 * The "drop files here" tile. It opens the file picker when clicked; the
 * global drag handlers cover dropping onto the window.
 */
export function MediaDropzone() {
  const openPicker = () => document.getElementById('fileImgs')?.click();

  return (
    <button type="button" className="dropzone" onClick={openPicker}>
      <div className="drop-row">
        <PlusIcon />
        <span>Add images, videos, or ZIP</span>
      </div>
      <div className="hint drop-hint">
        Drop files anywhere, or click to choose
      </div>
    </button>
  );
}
