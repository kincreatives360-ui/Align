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
import { getProject } from './media/store';
import { registerFonts } from './brand/brand';

/**
 * Synchronously restore the draft structure from localStorage before first render
 * so the app never flashes the default template on refresh, then re-hydrate media
 * blobs asynchronously from IndexedDB.
 */
function initDraftSync(): ReturnType<typeof migrate> | null {
  const raw = loadDraft();
  if (!raw) return null;
  const state = migrate(raw);
  useProject.setState({
    state,
    rev: useProject.getState().rev + 1,
    dirty: true,
  });
  return state;
}

async function hydrateDraftMedia(state: ReturnType<typeof migrate>): Promise<void> {
  const { kept, missingCount } = await restoreMedia(state);
  const keptIds = new Set(kept.map(m => m.id));
  const missingIds = new Set(
    state.media.images.filter(m => !keptIds.has(m.id)).map(m => m.id),
  );

  useProject.setState(prev => ({
    state: {
      ...prev.state,
      media: {
        ...prev.state.media,
        images: prev.state.media.images.filter(m => !missingIds.has(m.id)),
      },
    },
    rev: prev.rev + 1,
    dirty: true,
  }));

  if (missingCount > 0) {
    setTimeout(() => toast(`Restored session. ${missingCount} media file${missingCount > 1 ? 's are' : ' is'} missing.`, 'info', 4200), 400);
  }
}

async function restoreFromIndexedDbFallback(): Promise<void> {
  try {
    const stored = await getProject('current');
    if (!stored?.data) return;
    // Do not clobber if the user already started editing the fresh project.
    if (useProject.getState().rev > 0) return;
    const state = migrate(JSON.parse(stored.data));
    useProject.setState(prev => ({
      state,
      rev: prev.rev + 1,
      dirty: true,
    }));
    seedHistory();
    await hydrateDraftMedia(state);
  } catch {
    /* ignore unavailable IndexedDB */
  }
}

const restoredState = initDraftSync();
seedHistory();
if (restoredState) {
  void hydrateDraftMedia(restoredState);
} else {
  void restoreFromIndexedDbFallback();
}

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
