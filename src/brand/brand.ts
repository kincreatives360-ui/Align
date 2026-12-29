import { putMedia, getMedia } from '../media/store';
import type { StyleTree } from '../state/types';

export interface BrandFont {
  id: string;
  name: string;
}

export interface BrandData {
  colors: string[];
  head: string;
  body: string;
  logo: string;
  fonts: BrandFont[];
}

export const BUILT_IN_FONTS = [
  'Inter',
  'Instrument Serif',
  'Space Grotesk',
  'Syne',
  'Unbounded',
  'Poppins',
  'JetBrains Mono',
  'DM Sans',
  'Manrope',
  'Outfit',
  'Sora',
  'Space Mono',
];

const KEY = 'ac-brand';
const EMPTY: BrandData = { colors: [], head: '', body: '', logo: '', fonts: [] };

export function loadBrand(): BrandData {
  try {
    return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {
    return { ...EMPTY };
  }
}

export function saveBrand(b: BrandData): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(b));
  } catch {
    /* ignore */
  }
}

export const brandFonts = (b: BrandData = loadBrand()): string[] => [
  ...BUILT_IN_FONTS,
  ...b.fonts.map(f => f.name),
];

const registered = new Set<string>();

export async function registerFonts(b: BrandData = loadBrand()): Promise<void> {
  for (const f of b.fonts) {
    if (registered.has(f.id)) continue;
    try {
      const rec = await getMedia(f.id);
      if (!rec || !rec.blob) continue;
      const buffer = await rec.blob.arrayBuffer();
      const face = new FontFace(f.name, buffer);
      await face.load();
      document.fonts.add(face);
      registered.add(f.id);
    } catch (e) {
      console.warn('Could not load custom font', f.name, e);
    }
  }
}

export async function addFont(file: File): Promise<string> {
  const name = file.name
    .replace(/\.(ttf|otf|woff2?)$/i, '')
    .replace(/[-_]+/g, ' ')
    .trim() || 'Brand font';
  const buffer = await file.arrayBuffer();
  const face = new FontFace(name, buffer);
  await face.load();
  const id = `font-${Math.random().toString(36).slice(2, 10)}`;
  await putMedia({
    id,
    kind: 'image',
    name: file.name,
    width: 0,
    height: 0,
    blob: file,
    createdAt: Date.now(),
  });
  document.fonts.add(face);
  registered.add(id);

  const b = loadBrand();
  b.fonts = [...b.fonts.filter(f => f.name !== name), { id, name }];
  saveBrand(b);
  return name;
}

export async function addLogo(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 1024 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.width * k));
  c.height = Math.max(1, Math.round(bmp.height * k));
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);

  const blob = await new Promise<Blob>((resolve, reject) => {
    c.toBlob(b => b ? resolve(b) : reject(new Error('Failed to encode logo')), 'image/png');
  });

  const id = `logo-${Math.random().toString(36).slice(2, 10)}`;
  await putMedia({
    id,
    kind: 'image',
    name: file.name,
    width: c.width,
    height: c.height,
    blob,
    createdAt: Date.now(),
  });

  const b = loadBrand();
  b.logo = id;
  saveBrand(b);
  return id;
}

// Relative luminance & contrast
const lum = (hex: string): number => {
  const n = parseInt(hex.replace('#', ''), 16);
  if (isNaN(n)) return 0.5;
  const c = [n >> 16, (n >> 8) & 255, n & 255].map(v => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};

const contrast = (a: string, b: string): number => {
  const x = lum(a);
  const y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

export function inkFor(bg: string, colors: string[]): string {
  return [...colors, '#ffffff', '#111111'].reduce((best, c) => {
    return contrast(c, bg) > contrast(best, bg) + 0.5 ? c : best;
  }, colors[0] || '#ffffff');
}

export function applyBrand(style: StyleTree, b: BrandData = loadBrand()): StyleTree {
  const next = structuredClone(style);
  if (b.colors.length) {
    next.bg.c = [0, 1, 2, 3].map(i => b.colors[i % b.colors.length]);
    next.title.color = inkFor(next.bg.c[0], b.colors.slice(1));
  }
  if (b.head) next.title.font = b.head;
  if (b.body) next.labels.font = b.body;
  if (b.logo) {
    next.logo = { ...next.logo, on: true, id: b.logo };
  }
  return next;
}

const logoCache = new Map<string, HTMLImageElement>();

export async function getLogoElement(id: string): Promise<HTMLImageElement | null> {
  if (logoCache.has(id)) return logoCache.get(id)!;
  const rec = await getMedia(id);
  if (!rec || !rec.blob) return null;
  const url = URL.createObjectURL(rec.blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    logoCache.set(id, img);
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function getCachedLogo(id: string): HTMLImageElement | null {
  return logoCache.get(id) || null;
}
