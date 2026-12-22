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
      <div className="media-grid builtin-grid">
        {PHOTOS.map(p => (
          <div key={p.id} className="mitem builtin-thumb">
            <img
              src={p.src}
              alt={`Built-in photo ${p.id.replace('photo-', '')}`}
              loading="lazy"
              decoding="async"
            />
          </div>
        ))}
      </div>
    </Section>
  );
}
