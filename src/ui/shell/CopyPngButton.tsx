import { CopyIcon } from '../icons/CopyIcon';
import { copyFramePng } from '../../export/copyPng';

/** Quick toolbar action to copy the current stage frame as a PNG. */
export function CopyPngButton() {
  return (
    <button
      type="button"
      className="ib"
      title="Copy current frame as PNG"
      aria-label="Copy PNG"
      onClick={() => { void copyFramePng(); }}
    >
      <CopyIcon size={15} />
    </button>
  );
}
