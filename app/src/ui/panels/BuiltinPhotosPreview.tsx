import { useState } from 'react';
import { useProject } from '../../state/store';

const PHOTOS = Array.from({ length: 10 }, (_, i) => {
  const num = String(i + 1).padStart(2, '0');
  return {
    id: `photo-${num}`,
    src: `/media/photos/photo-${num}.jpg`,
  };
});

export function BuiltinPhotosPreview() {
  const [open, setOpen] = useState(false);
  const images = useProject(s => s.state.media.images);
  const hasCustomMedia = images.length > 0;

  return (
    <section className={`sec flat${open ? ' open' : ''}`} id="m-sets">
      <div className="sh" onClick={() => setOpen(!open)} style={{ cursor: 'pointer' }}>
        <span className="st">Built-in photos</span>
        <span className="sub">
          {hasCustomMedia ? 'Shown again if you remove your media' : '10 photos active on templates'}
        </span>
        <span className="chev" style={{ transform: open ? 'rotate(90deg)' : 'none' }}>▶</span>
      </div>

      {open && (
        <div className="sb" style={{ marginTop: 8 }}>
          <div className="media-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 4 }}>
            {PHOTOS.map(p => (
              <div
                key={p.id}
                className="mitem"
                style={{ aspectRatio: '1', borderRadius: 4, overflow: 'hidden', background: '#1c1c20' }}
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
        </div>
      )}
    </section>
  );
}
