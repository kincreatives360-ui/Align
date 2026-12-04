import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/app.css';
import './styles/mount.css';
import { useProject, seedHistory } from './state/store';
import { loadDraft } from './state/persistence';
import { migrate } from './state/migrate';
import { toast } from './state/toastStore';
import { registerDefaultPhotos } from './media/defaultPhotos';
import { restoreMedia } from './media/restore';
import { registerFonts } from './brand/brand';

/**
 * Restore the draft autosaved in localStorage and re-hydrate media blobs
 * from IndexedDB.
 */
async function restoreDraft(): Promise<void> {
  const raw = loadDraft();
  if (!raw) return;

  const state = migrate(raw);
  const { kept, missingCount } = await restoreMedia(state);

  useProject.setState({
    state: { ...state, media: { ...state.media, images: kept } },
    rev: useProject.getState().rev + 1,
    dirty: true,
  });

  if (missingCount > 0) {
    setTimeout(() => toast(`Restored session. ${missingCount} media file${missingCount > 1 ? 's are' : ' is'} missing.`, 'info', 4200), 400);
  }
}

void restoreDraft();
seedHistory();

// Register default photos from the reference site
registerDefaultPhotos();
registerFonts();

const container = document.getElementById('root');
if (!container) throw new Error('Missing #root element');

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
