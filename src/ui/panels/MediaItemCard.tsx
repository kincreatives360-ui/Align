import type { MediaItem } from '../../state/types';
import { useProject } from '../../state/store';
import { dropUrl, thumbFor } from '../../media/objectUrls';
import { CloseIcon } from '../icons/CloseIcon';
import { VideoPlayIcon } from '../icons/VideoPlayIcon';
import { DragIcon } from '../icons/DragIcon';

interface Props {
  item: MediaItem;
  index: number;
  dragProps?: {
    draggable: boolean;
    onDragStart: (e: React.DragEvent<HTMLDivElement>) => void;
    onDragEnd: () => void;
  };
}

export function MediaItemCard({ item, index, dragProps }: Props) {
  const remove = () => {
    useProject.getState().mutate(s => ({
      ...s,
      media: { ...s.media, images: s.media.images.filter(m => m.id !== item.id) },
    }));
    useProject.getState().commit();
    const after = useProject.getState().state;
    const stillUsed =
      after.media.images.some(m => m.id === item.id) ||
      after.shots.some(sh => sh.media.images.some(m => m.id === item.id));
    if (!stillUsed) dropUrl(item.id);
  };

  const thumb = thumbFor(item);

  const props = dragProps
    ? {
        ...dragProps,
        'data-index': String(index),
        onDragStart: (e: React.DragEvent<HTMLDivElement>) => {
          e.dataTransfer.setData('application/x-align-media', item.id);
          dragProps.onDragStart(e);
        },
      }
    : {};

  return (
    <div
      className={`mitem${thumb ? '' : ' missing'}`}
      title={`${index + 1}. ${item.name}`}
      {...props}
    >
      {thumb ? (
        <img src={thumb} alt={item.name} loading="lazy" decoding="async" />
      ) : (
        <span className="miss">{item.name}</span>
      )}

      {item.kind === 'video' && (
        <span className="mbadge">
          <VideoPlayIcon />
        </span>
      )}

      <button type="button" aria-label={`Remove ${item.name}`} onClick={remove}>
        <CloseIcon />
      </button>

      {dragProps && (
        <span className="drag-handle" aria-label="Drag to reorder">
          <DragIcon />
        </span>
      )}
    </div>
  );
}
