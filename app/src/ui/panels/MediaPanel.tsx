import { MediaDropzone } from './MediaDropzone';
import { OrderControls } from './OrderControls';
import { MediaGrid } from './MediaGrid';
import { ProceduralMediaPicker } from './ProceduralMediaPicker';
import { LibraryPanel } from './LibraryPanel';
import { BuiltinPhotosPreview } from './BuiltinPhotosPreview';

/**
 * Your images, in card order — this list *is* the layer order.
 */
export function MediaPanel() {
  return (
    <>
      <MediaDropzone />
      <OrderControls />
      <ProceduralMediaPicker />
      <MediaGrid />
      <LibraryPanel />
      <BuiltinPhotosPreview />
    </>
  );
}