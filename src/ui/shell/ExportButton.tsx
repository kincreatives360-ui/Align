import { useModal } from '../../state/modalStore';
import { DownloadIcon } from '../icons/DownloadIcon';

/** Opens the Export dialog from the top bar. */
export function ExportButton() {
  return (
    <button
      id="exportTop"
      className="btn-primary"
      onClick={() => useModal.getState().open('export')}
    >
      <DownloadIcon />
      <span>Export</span>
    </button>
  );
}
