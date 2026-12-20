import { useProject } from '../../state/store';
import { Section } from '../controls/Section';

const PHOTOS = Array.from({ length: 10 }, (_, i) => {
  const num = String(i + 1).padStart(2, '0');
  return {
    id: `photo-${num}`,
    src: `/media/photos/photo-${num}.jpg`,
  };
});

export function BuiltinPhotosPreview() {
  const images = useProject(s => s.state.media.images);
  const hasCustomMedia = images.length > 0;

  return (
    <Section
      id="m-sets"
      title="Built-in photos"
      subtitle={hasCustomMedia ? 'Shown again if you remove your media' : '10 photos active on templates'}
      flat
    >
      <div className="media-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 4 }}>
        {PHOTOS.map(p => (
          <div
            key={p.id}
            className="mitem"
            style={{ aspectRatio: '1', borderRadius: 6, overflow: 'hidden', background: 'var(--panel2)' }}
          >
            <img
              src={p.src}
              alt=""
              loading="lazy"
              decoding="async"
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          </div>
        ))}
      </div>
    </Section>
  );
}
