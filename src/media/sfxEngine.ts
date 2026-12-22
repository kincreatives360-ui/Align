import type { SfxSettings } from '../state/types';

let sfxCtx: AudioContext | null = null;
let lastTriggerTime = -1;
let duckMultiplier = 1;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!sfxCtx) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    sfxCtx = new Ctor();
  }
  if (sfxCtx.state === 'suspended') {
    void sfxCtx.resume();
  }
  return sfxCtx;
}

/** Synthesize a crisp procedural motion SFX event (whoosh, pop, click, or mechanical key). */
export function triggerProceduralSfx(
  preset: SfxSettings['preset'],
  volume = 0.65,
  pitch = 1,
): void {
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const master = ctx.createGain();
  master.gain.setValueAtTime(Math.max(0.01, Math.min(1, volume)), now);
  master.connect(ctx.destination);

  const kind = preset === 'auto' ? 'whoosh' : preset;
  if (kind === 'click' || kind === 'mechanical') {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = kind === 'mechanical' ? 'square' : 'triangle';
    osc.frequency.setValueAtTime((kind === 'mechanical' ? 1100 : 1600) * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(220 * pitch, now + 0.045);
    g.gain.setValueAtTime(0.35, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(g).connect(master);
    osc.start(now);
    osc.stop(now + 0.055);
  } else if (kind === 'pop') {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(260 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(620 * pitch, now + 0.06);
    g.gain.setValueAtTime(0.45, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g).connect(master);
    osc.start(now);
    osc.stop(now + 0.09);
  } else {
    // Whoosh: filtered noise sweep
    const len = Math.floor(ctx.sampleRate * 0.22);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(320 * pitch, now);
    filter.frequency.exponentialRampToValueAtTime(1800 * pitch, now + 0.14);
    filter.Q.value = 1.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.4, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
    src.connect(filter).connect(g).connect(master);
    src.start(now);
    src.stop(now + 0.22);
  }

  duckMultiplier = 0.35;
}

/**
 * Sync procedural SFX triggers during playback and return current ducking gain multiplier (0..1).
 */
export function syncProceduralSfx(
  sfx: SfxSettings | undefined,
  localTime: number,
  playing: boolean,
  hasActiveMotion: boolean,
): number {
  if (!sfx?.enabled || !playing) {
    lastTriggerTime = -1;
    duckMultiplier = 1;
    return 1;
  }

  if (hasActiveMotion && (lastTriggerTime < 0 || localTime < lastTriggerTime || localTime - lastTriggerTime > 1.2)) {
    lastTriggerTime = localTime;
    triggerProceduralSfx(sfx.preset, sfx.volume, sfx.pitch);
    const db = Math.min(0, sfx.duckingDb ?? -6);
    duckMultiplier = Math.pow(10, db / 20);
  } else {
    duckMultiplier = Math.min(1, duckMultiplier + 0.04);
  }
  return duckMultiplier;
}
