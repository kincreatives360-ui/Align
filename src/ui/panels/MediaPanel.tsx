import { MediaDropzone } from './MediaDropzone';
import { OrderControls } from './OrderControls';
import { MediaGrid } from './MediaGrid';
import { LibraryPanel } from './LibraryPanel';
import { BuiltinPhotosPreview } from './BuiltinPhotosPreview';

/** Your images and videos, in card order, plus stock media library. */
export function MediaPanel() {
  return (
    <>
      <MediaDropzone />
      <OrderControls />
      <MediaGrid />
      <LibraryPanel />
      <BuiltinPhotosPreview />
    </>
  );
}
