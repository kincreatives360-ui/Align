import type { StyleTree } from './types';

export interface CustomLook {
  id: string;
  name: string;
  swatch: string;
  style: Pick<StyleTree, 'card' | 'shadow' | 'shade' | 'blur' | 'cardGlass' | 'glass' | 'lens' | 'bg' | 'fx' | 'camera'>;
}

const STORAGE_KEY = 'ac-custom-looks';

export function loadCustomLooks(): CustomLook[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function persist(looks: CustomLook[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(looks.slice(0, 16)));
  } catch {
    /* ignore quota errors */
  }
}

export function saveCustomLook(name: string, style: StyleTree): CustomLook[] {
  const clean = name.trim() || `Look ${loadCustomLooks().length + 1}`;
  const entry: CustomLook = {
    id: `look-${Date.now().toString(36)}`,
    name: clean,
    swatch: style.bg.c[0] || '#151518',
    style: structuredClone({
      card: style.card,
      shadow: style.shadow,
      shade: style.shade,
      blur: style.blur,
      cardGlass: style.cardGlass,
      glass: style.glass,
      lens: style.lens,
      bg: style.bg,
      fx: style.fx,
      camera: style.camera,
    }),
  };
  const next = [entry, ...loadCustomLooks()].slice(0, 16);
  persist(next);
  return next;
}

export function deleteCustomLook(id: string): CustomLook[] {
  const next = loadCustomLooks().filter(l => l.id !== id);
  persist(next);
  return next;
}
