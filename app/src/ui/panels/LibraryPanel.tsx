import { useState, useEffect, useMemo } from 'react';
import { library, libUrl, type LibraryItem } from '../../media/library';
import { useProject } from '../../state/store';
import { register } from '../../state/mediaRegistry';
import { toast } from '../../state/toastStore';
import type { MediaItem } from '../../state/types';

export function LibraryPanel() {
  const [items, setItems] = useState<LibraryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [selectedItems, setSelectedItems] = useState<Map<string, LibraryItem>>(new Map());
  const [open, setOpen] = useState(true);

  const currentMedia = useProject(s => s.state.media.images);
  const set = useProject(s => s.set);
  const commit = useProject(s => s.commit);

  useEffect(() => {
    library().then(res => {
      setItems(res);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const tags = useMemo(() => {
    const s = new Set<string>();
    for (const it of items) {
      if (it.tags) it.tags.forEach(t => s.add(t));
    }
    return Array.from(s).sort();
  }, [items]);

  const usedSrcs = useMemo(() => {
    const set = new Set<string>();
    for (const m of currentMedia) {
      if (m.libraryPath) {
        set.add(m.libraryPath);
      }
    }
    return set;
  }, [currentMedia]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter(it => {
      if (selectedTag && (!it.tags || !it.tags.includes(selectedTag))) return false;
      if (q) {
        const text = `${it.name || ''} ${it.tags?.join(' ') || ''}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [items, selectedTag, search]);

  const toggleSelect = (item: LibraryItem) => {
    setSelectedItems(prev => {
      const next = new Map(prev);
      if (next.has(item.src)) next.delete(item.src);
      else next.set(item.src, item);
      return next;
    });
  };

  const addItemsToProject = (itemsToAdd: LibraryItem[]) => {
    if (itemsToAdd.length === 0) return;
    const newMediaItems: MediaItem[] = itemsToAdd.map(it => {
      const fullUrl = libUrl(it.src);
      return {
        id: `lib-${it.src.replace(/[^\w-]/g, '_')}-${Math.random().toString(36).slice(2, 7)}`,
        kind: it.kind || 'image',
        name: it.name || it.src,
        width: it.w || 1080,
        height: it.h || 1350,
        libraryPath: fullUrl,
      };
    });

    register(newMediaItems);
    set('media.images', [...currentMedia, ...newMediaItems]);
    commit();
    toast(`${itemsToAdd.length} library item${itemsToAdd.length > 1 ? 's' : ''} added`);
  };

  const handleAddSelected = () => {
    addItemsToProject(Array.from(selectedItems.values()));
    setSelectedItems(new Map());
  };

  const handleDoubleClick = (item: LibraryItem) => {
    addItemsToProject([item]);
  };

  return (
    <section className={`sec flat${open ? ' open' : ''}`} id="m-lib">
      <div className="sh" onClick={() => setOpen(!open)} style={{ cursor: 'pointer' }}>
        <span className="st">Library</span>
        <span className="sub">
          {items.length ? `${items.length} images from AlignCanvas` : 'Curated media'}
        </span>
        <span className="chev" style={{ transform: open ? 'rotate(90deg)' : 'none' }}>▶</span>
      </div>

      {open && (
        <div className="sb" style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
          {loading && <div className="hint">Loading the library…</div>}

          {!loading && items.length === 0 && (
            <div className="hint">The library is empty right now.</div>
          )}

          {!loading && items.length > 0 && (
            <>
              <input
                className="txt"
                placeholder="Search the library…"
                value={search}
                onChange={e => setSearch(e.target.value)}
                aria-label="Search the library"
              />

              {tags.length > 0 && (
                <div className="chips lib-tags" style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                  <button
                    type="button"
                    className={`chip${selectedTag === null ? ' on' : ''}`}
                    onClick={() => setSelectedTag(null)}
                  >
                    All
                  </button>
                  {tags.map(tag => (
                    <button
                      key={tag}
                      type="button"
                      className={`chip${selectedTag === tag ? ' on' : ''}`}
                      onClick={() => setSelectedTag(selectedTag === tag ? null : tag)}
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              )}

              <div className="lib-grid" style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: 6,
                maxHeight: 280,
                overflowY: 'auto',
                padding: 2
              }}>
                {filteredItems.map(item => {
                  const isSelected = selectedItems.has(item.src);
                  const isAlreadyAdded = usedSrcs.has(libUrl(item.src));
                  const thumbSrc = libUrl(item.thumb || item.src);

                  return (
                    <button
                      key={item.src}
                      type="button"
                      className={`litem${isSelected ? ' picked' : ''}${isAlreadyAdded ? ' in' : ''}`}
                      onClick={() => toggleSelect(item)}
                      onDoubleClick={() => handleDoubleClick(item)}
                      title={`${item.name || item.src}${isAlreadyAdded ? ' · in project' : ' (double-click to add)'}`}
                      style={{
                        position: 'relative',
                        aspectRatio: '1',
                        borderRadius: 4,
                        overflow: 'hidden',
                        border: isSelected ? '2px solid var(--accent, #3b82f6)' : '1px solid var(--border, #333)',
                        padding: 0,
                        cursor: 'pointer',
                        background: '#1a1a1e'
                      }}
                    >
                      <img
                        src={thumbSrc}
                        alt={item.name || ''}
                        loading="lazy"
                        decoding="async"
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                      {item.kind === 'video' && (
                        <span className="mbadge" style={{ position: 'absolute', bottom: 2, left: 2, fontSize: 10 }}>
                          Video
                        </span>
                      )}
                      {isSelected && (
                        <span style={{
                          position: 'absolute',
                          top: 4,
                          right: 4,
                          width: 16,
                          height: 16,
                          borderRadius: '50%',
                          background: 'var(--accent, #3b82f6)',
                          color: '#fff',
                          fontSize: 10,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }}>✓</span>
                      )}
                    </button>
                  );
                })}
              </div>

              {selectedItems.size > 0 && (
                <div className="lib-bar" style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ flex: 1, justifyContent: 'center' }}
                    onClick={handleAddSelected}
                  >
                    Add {selectedItems.size} to project
                  </button>
                  <button
                    type="button"
                    className="ib"
                    onClick={() => setSelectedItems(new Map())}
                  >
                    Clear
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
