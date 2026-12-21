const imgCache = new Map<string, HTMLImageElement>();

export function getImg(src: string, onLoad?: () => void): HTMLImageElement | null {
  if (!src || src.startsWith('builtin:')) return null;
  let im = imgCache.get(src);
  if (!im) {
    im = new Image();
    im.crossOrigin = 'anonymous';
    if (onLoad) {
      im.addEventListener('load', onLoad, { once: true });
    }
    im.src = src;
    imgCache.set(src, im);
    if (imgCache.size > 96) {
      const firstKey = imgCache.keys().next().value;
      if (firstKey) imgCache.delete(firstKey);
    }
  } else if (!im.complete && onLoad) {
    im.addEventListener('load', onLoad, { once: true });
  }
  return im.complete && im.naturalWidth > 0 ? im : null;
}
