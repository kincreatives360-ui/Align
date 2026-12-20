import { TEXT_ANIMATIONS, isTextAnimation, type TextAnimationId } from '../templates/textAnimations';
import type { ProjectState } from '../state/types';

declare global {
  interface Window {
    gsap?: any;
    SplitText?: any;
    Flip?: any;
  }
}

type Settings = Pick<ProjectState['style'], 'title' | 'anim'>;

const source = '/text-animations';
let scripts: Promise<void> | null = null;
let fonts: Promise<[string, string]> | null = null;

function loadScript(url: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = url;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Could not load text animation dependency: ${url}`));
    document.head.append(script);
  });
}

async function loadRuntime(): Promise<void> {
  if (!scripts) scripts = (async () => {
    await loadScript(`${source}/js/gsap.min.js`);
    await loadScript(`${source}/js/SplitText.min.js`);
    await loadScript(`${source}/js/Flip.min.js`);
    window.gsap.registerPlugin(window.SplitText, window.Flip);
  })();
  await scripts;
}

function base64(data: ArrayBuffer): string {
  const bytes = new Uint8Array(data);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

function loadFonts(): Promise<[string, string]> {
  if (!fonts) fonts = Promise.all([
    fetch(`${source}/fonts/HostGrotesk-Latin.woff2`).then(r => { if (!r.ok) throw new Error('Host Grotesk font could not be loaded.'); return r.arrayBuffer(); }).then(base64),
    fetch(`${source}/fonts/PlusJakartaSans-Latin.woff2`).then(r => { if (!r.ok) throw new Error('Plus Jakarta Sans font could not be loaded.'); return r.arrayBuffer(); }).then(base64),
  ]);
  return fonts;
}

function setComputedStyles(from: Element, to: Element): void {
  const styles = getComputedStyle(from);
  let css = '';
  for (let i = 0; i < styles.length; i++) {
    const key = styles[i];
    css += `${key}:${styles.getPropertyValue(key)};`;
  }
  (to as HTMLElement).style.cssText = css;
}

function cloneLiveTree(from: Element): Element {
  if (from instanceof HTMLCanvasElement) {
    const image = document.createElement('img');
    image.src = from.toDataURL();
    image.width = from.width;
    image.height = from.height;
    setComputedStyles(from, image);
    return image;
  }
  const copy = from.cloneNode(false) as Element;
  setComputedStyles(from, copy);
  for (const child of Array.from(from.children)) copy.append(cloneLiveTree(child));
  for (const pseudo of ['::before', '::after']) {
    const styles = getComputedStyle(from, pseudo);
    const content = styles.content;
    if (content && content !== 'none' && content !== 'normal') {
      const generated = document.createElement('span');
      generated.textContent = content.replace(/^(['"])(.*)\1$/, '$2');
      generated.dataset.pseudo = pseudo;
      generated.style.cssText = Array.from(styles).map(k => `${k}:${styles.getPropertyValue(k)}`).join(';');
      copy.append(generated);
    }
  }
  return copy;
}

async function toCanvas(root: HTMLElement, width: number, height: number): Promise<HTMLCanvasElement> {
  const [hostFont, sansFont] = await loadFonts();
  const copy = cloneLiveTree(root) as HTMLElement;
  copy.style.position = 'relative';
  copy.style.inset = 'auto';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><foreignObject x="0" y="0" width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml"><style>@font-face{font-family:'Host Grotesk';src:url(data:font/woff2;base64,${hostFont}) format('woff2')}@font-face{font-family:'Plus Jakarta Sans';src:url(data:font/woff2;base64,${sansFont}) format('woff2')}*{box-sizing:border-box}html,body{margin:0;padding:0;background:transparent}</style>${copy.outerHTML}</div></foreignObject></svg>`;
  const image = document.createElement('img');
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d')!.drawImage(image, 0, 0, width, height);
  return canvas;
}

export class TextAnimationRenderer {
  private host: HTMLDivElement;
  private block: HTMLDivElement;
  private effect: any = null;
  private activeId = '';
  private contentKey = '';
  private cssLink: HTMLLinkElement | null = null;
  private cssReady: Promise<void> = Promise.resolve();
  private activation: Promise<void> | null = null;

  constructor() {
    this.host = document.createElement('div');
    this.host.className = 'align-text-animation-host';
    this.host.setAttribute('aria-hidden', 'true');
    Object.assign(this.host.style, { position: 'fixed', left: '-10000px', top: '0', pointerEvents: 'none', zIndex: '-1' });
    this.block = document.createElement('div');
    this.host.append(this.block);
    document.body.append(this.host);
  }

  private async activate(id: TextAnimationId, text: string, settings: Settings, W: number, H: number): Promise<void> {
    if (this.activation) await this.activation;
    if (this.contentKey === JSON.stringify([id, text, settings.title.font, settings.title.size, settings.title.color, settings.title.weight, W, H])) return;
    this.activation = this.createEffect(id, text, settings, W, H);
    try {
      await this.activation;
    } finally {
      this.activation = null;
    }
  }

  private async createEffect(id: TextAnimationId, text: string, settings: Settings, W: number, H: number): Promise<void> {
    await loadRuntime();
    this.effect?.reset?.();
    this.cssLink?.remove();
    const meta = TEXT_ANIMATIONS.find(effect => effect.id === id)!;
    this.cssLink = document.createElement('link');
    this.cssLink.rel = 'stylesheet';
    this.cssLink.href = `${source}/css/variations/${meta.css}.css`;
    this.cssReady = new Promise((resolve, reject) => {
      this.cssLink!.onload = () => resolve();
      this.cssLink!.onerror = () => reject(new Error(`Could not load ${meta.name} styles.`));
    });
    document.head.append(this.cssLink);

    this.block.replaceChildren(...text.split(/\r?\n/).map(line => {
      const p = document.createElement('p');
      p.dataset.line = '';
      p.textContent = line || ' ';
      return p;
    }));
    Object.assign(this.block.style, {
      width: `${W}px`, height: `${H}px`, display: 'flex', flexDirection: 'column',
      justifyContent: 'center', alignItems: 'center', textAlign: 'center', position: 'relative',
      overflow: 'visible', color: settings.title.color || '#fff',
      fontFamily: `"${settings.title.font || 'Host Grotesk'}", sans-serif`,
      fontSize: `${Math.min(W, H) * 0.075 * (settings.title.size || 1)}px`,
      lineHeight: '1.15', fontWeight: String(settings.title.weight || 600),
      margin: '0', padding: `${Math.min(W, H) * 0.06}px`,
      '--color-accent': '#e23e1d', '--color-guess': 'rgb(255 255 255 / 40%)',
      '--color-text': 'rgb(255 255 255 / 50%)', '--color-strong': 'rgb(255 255 255 / 88%)',
      '--color-bg': '#0b0b0b',
    } as unknown as CSSStyleDeclaration);
    await this.cssReady;
    await document.fonts.ready;
    const module = await import(/* @vite-ignore */ `${source}/js/variations/${meta.module}.js`);
    const Effect = module[meta.className];
    this.effect = new Effect(this.block);
    this.effect.play();
    if (this.effect.timeline) this.effect.timeline.pause();
    if (this.effect.tween) this.effect.tween.pause();
    this.activeId = id;
    this.contentKey = JSON.stringify([id, text, settings.title.font, settings.title.size, settings.title.color, settings.title.weight, W, H]);
  }

  async render(settings: Settings, T: number, W: number, H: number): Promise<HTMLCanvasElement | null> {
    const id = settings.anim.kind;
    if (!settings.anim.on || !settings.title.on || !isTextAnimation(id) || !settings.title.text) return null;
    const key = JSON.stringify([id, settings.title.text, settings.title.font, settings.title.size, settings.title.color, settings.title.weight, W, H]);
    if (key !== this.contentKey || !this.effect || id !== this.activeId) await this.activate(id, settings.title.text, settings, W, H);
    const timeline = this.effect.timeline ?? this.effect.tween;
    if (timeline?.duration) {
      const duration = Math.max(0.001, timeline.duration());
      const speed = Math.max(0.05, settings.anim.speed || 1);
      const localTime = ((T * speed) % duration + duration) % duration;
      timeline.pause();
      if (timeline.progress() >= 1) timeline.restart().pause();
      timeline.time(Math.min(localTime, duration), false);
    } else {
      this.effect.clock && (this.effect.clock.time = T * Math.max(0.05, settings.anim.speed || 1));
      this.effect.render?.();
    }
    await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
    return toCanvas(this.block, W, H);
  }

  dispose(): void {
    this.effect?.reset?.();
    this.host.remove();
    this.cssLink?.remove();
  }
}
