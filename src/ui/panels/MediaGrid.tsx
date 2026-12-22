import { useProject } from '../../state/store';
import { MediaItemCard } from './MediaItemCard';
import { useDragReorder } from '../../hooks/useDragReorder';
import { CloseIcon } from '../icons/CloseIcon';

const EMPTY_PINS: Record<number, string> = {};

/** The 3-up grid of everything that has been added. */
export function MediaGrid() {
  const images = useProject(s => s.state.media.images);
  const pins = useProject(s => s.state.media.pins) ?? EMPTY_PINS;
  const set = useProject(s => s.set);
  const commit = useProject(s => s.commit);

  const { dragProps, dropProps } = useDragReorder(
    images,
    (from, to) => {
      const next = [...images];
      const [removed] = next.splice(from, 1);
      next.splice(to, 0, removed);
      set('media.images', next);
      commit();
    }
  );

  if (images.length === 0) {
    return (
      <p className="hint">
        No custom media yet — templates use the built-in photos below. Drop images or videos above to replace them.
      </p>
    );
  }

  return (
    <>
      <div className="grp-h">{images.length} item{images.length === 1 ? '' : 's'}</div>
      <div className="media-grid" {...dropProps}>
        {images.map((item, index) => (
          <MediaItemCard
            key={item.id}
            item={item}
            index={index}
            dragProps={dragProps(index)}
          />
        ))}
      </div>
      {Object.keys(pins).length > 0 && (
        <div className="pin-chips" aria-label="Pinned card slots">
          {Object.entries(pins)
            .sort(([a], [b]) => Number(a) - Number(b))
            .map(([slotKey, mediaId]) => {
              const slotIdx = Number(slotKey);
              const item = images.find(m => m.id === mediaId);
              if (!item) return null;
              return (
                <span key={slotKey} className="pin-chip">
                  <span>
                    Card #{slotIdx + 1}: {item.name}
                  </span>
                  <button
                    type="button"
                    aria-label={`Unpin Card #${slotIdx + 1}`}
                    onClick={() => {
                      useProject.getState().mutate(s => {
                        const nextPins = { ...(s.media.pins ?? {}) };
                        delete nextPins[slotIdx];
                        return { ...s, media: { ...s.media, pins: nextPins } };
                      });
                      commit();
                    }}
                  >
                    <CloseIcon size={11} />
                  </button>
                </span>
              );
            })}
        </div>
      )}
      <button
        type="button"
        className="ib ghost panel-full mt-md"
        onClick={() => {
          set('media.images', []);
          commit();
        }}
      >
        Remove all
      </button>
    </>
  );
}
