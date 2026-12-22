import type { AudioTrackState, ProjectState } from '../state/types';
import { getMedia, putMedia } from './store';

let audioEl: HTMLAudioElement | null = null;
let loadedAudioId: string | null = null;
let loadedAudioUrl: string | null = null;

const PEAK_BARS = 120;

/** Estimate BPM from waveform peaks via simple onset autocorrelation. */
function estimateBpm(peaks: number[], duration: number): number {
  if (!peaks.length || duration <= 0.5) return 120;
  const dt = duration / peaks.length;
  let bestBpm = 120;
  let bestScore = -1;
  for (let bpm = 70; bpm <= 170; bpm += 2) {
    const period = 60 / bpm;
    let score = 0;
    for (let t = 0; t < duration; t += period) {
      const idx = Math.min(peaks.length - 1, Math.round(t / dt));
      score += peaks[idx];
    }
    if (score > bestScore) {
      bestScore = score;
      bestBpm = bpm;
    }
  }
  return bestBpm;
}

/** Decode an uploaded audio file, compute waveform peaks & BPM, and store its blob in IndexedDB. */
export async function ingestAudioFile(file: File): Promise<AudioTrackState> {
  const id = `audio-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const buf = await file.arrayBuffer();
  let duration = 10;
  let peaks: number[] = Array.from({ length: PEAK_BARS }, (_, i) =>
    0.25 + 0.55 * Math.abs(Math.sin(i * 0.45)),
  );
  let bass: number[] = peaks.slice();
  let mid: number[] = peaks.map(v => v * 0.7);
  let treble: number[] = peaks.map(v => v * 0.45);

  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      const ctx = new AudioCtx();
      const decoded = await ctx.decodeAudioData(buf.slice(0));
      duration = Math.max(0.5, decoded.duration);
      const ch = decoded.getChannelData(0);
      const blockSize = Math.max(1, Math.floor(ch.length / PEAK_BARS));
      const raw: number[] = [];
      const rawBass: number[] = [];
      const rawMid: number[] = [];
      const rawTreb: number[] = [];
      let maxVal = 1e-4;
      let lp = 0;
      let bp = 0;
      for (let i = 0; i < PEAK_BARS; i++) {
        const start = i * blockSize;
        const end = Math.min(ch.length, start + blockSize);
        let sum = 0;
        let bSum = 0;
        let mSum = 0;
        let tSum = 0;
        for (let j = start; j < end; j++) {
          const x = ch[j];
          lp += 0.04 * (x - lp);
          const hp = x - lp;
          bp += 0.22 * (hp - bp);
          const tr = hp - bp;
          sum += x * x;
          bSum += lp * lp;
          mSum += bp * bp;
          tSum += tr * tr;
        }
        const n = Math.max(1, end - start);
        const rms = Math.sqrt(sum / n);
        raw.push(rms);
        rawBass.push(Math.sqrt(bSum / n));
        rawMid.push(Math.sqrt(mSum / n));
        rawTreb.push(Math.sqrt(tSum / n));
        if (rms > maxVal) maxVal = rms;
      }
      peaks = raw.map(v => Number(Math.min(1, v / maxVal).toFixed(3)));
      bass = rawBass.map(v => Number(Math.min(1, (v * 1.25) / maxVal).toFixed(3)));
      mid = rawMid.map(v => Number(Math.min(1, (v * 1.45) / maxVal).toFixed(3)));
      treble = rawTreb.map(v => Number(Math.min(1, (v * 1.9) / maxVal).toFixed(3)));
      void ctx.close().catch(() => {});
    }
  } catch {
    /* keep fallback peaks if decodeAudioData fails in headless/mock envs */
  }

  await putMedia({
    id,
    kind: 'video', // StoredMediaItem accepts 'image' | 'video'
    name: file.name,
    width: 0,
    height: 0,
    duration,
    blob: file,
    createdAt: Date.now(),
  }).catch(() => {});

  const url = URL.createObjectURL(file);
  if (loadedAudioUrl) URL.revokeObjectURL(loadedAudioUrl);
  loadedAudioId = id;
  loadedAudioUrl = url;
  if (audioEl) {
    audioEl.src = url;
    audioEl.load();
  }

  return {
    id,
    name: file.name,
    duration,
    peaks,
    bass,
    mid,
    treble,
    reactBand: 'bass',
    volume: 0.85,
    offset: 0,
    beatBpm: estimateBpm(peaks, duration),
    beatReact: 0.35,
  };
}

async function ensureAudioElement(track: AudioTrackState): Promise<HTMLAudioElement | null> {
  if (typeof document === 'undefined') return null;
  if (!audioEl) {
    audioEl = document.createElement('audio');
    audioEl.preload = 'auto';
  }
  if (loadedAudioId !== track.id) {
    loadedAudioId = track.id;
    const rec = await getMedia(track.id).catch(() => undefined);
    if (rec?.blob) {
      if (loadedAudioUrl) URL.revokeObjectURL(loadedAudioUrl);
      loadedAudioUrl = URL.createObjectURL(rec.blob);
      audioEl.src = loadedAudioUrl;
    }
  }
  return audioEl;
}

/** Sync the HTMLAudioElement with the composition clock during playback / scrubbing. */
export function syncAudioPlayback(
  track: AudioTrackState | null | undefined,
  t: number,
  playing: boolean,
): void {
  if (!track) {
    if (audioEl && !audioEl.paused) audioEl.pause();
    return;
  }
  void ensureAudioElement(track).then(el => {
    if (!el || !el.src) return;
    el.volume = Math.max(0, Math.min(1, track.volume));
    const targetTime = Math.max(0, t - (track.offset || 0));
    if (targetTime >= track.duration) {
      if (!el.paused) el.pause();
      return;
    }
    if (Math.abs(el.currentTime - targetTime) > (playing ? 0.25 : 0.05)) {
      try {
        el.currentTime = targetTime;
      } catch {
        /* ignore before metadata ready */
      }
    }
    if (playing && el.paused) {
      void el.play().catch(() => {});
    } else if (!playing && !el.paused) {
      el.pause();
    }
  });
}

/** Compute normalized beat/waveform pulse in [0, 1] at composition time `t`. */
export function audioPulseAt(track: AudioTrackState | null | undefined, t: number): number {
  if (!track || track.beatReact <= 0 || track.duration <= 0) return 0;
  const local = t - (track.offset || 0);
  if (local < 0 || local > track.duration) return 0;

  const band = track.reactBand ?? 'bass';
  const series =
    band === 'bass' && track.bass?.length
      ? track.bass
      : band === 'mid' && track.mid?.length
        ? track.mid
        : band === 'treble' && track.treble?.length
          ? track.treble
          : track.peaks;

  let env = 0;
  if (series.length > 0) {
    const idx = Math.min(
      series.length - 1,
      Math.max(0, Math.floor((local / track.duration) * series.length)),
    );
    env = series[idx] ?? 0;
  }
  const bpm = Math.max(40, Math.min(240, track.beatBpm || 120));
  const beatPhase = ((local * bpm) / 60) % 1;
  const beatHit = Math.exp(-beatPhase * 5.5);
  return Math.max(0, Math.min(1, env * 0.55 + beatHit * 0.45));
}

/** Apply audio beat-reactivity onto a `ProjectState` view before `buildFrame`. */
export function applyAudioBeatReact(state: ProjectState, t: number): ProjectState {
  const track = state.audio;
  if (!track || track.beatReact <= 0) return state;
  const pulse = audioPulseAt(track, t) * track.beatReact;
  if (pulse <= 0.002) return state;
  return {
    ...state,
    style: {
      ...state.style,
      camera: {
        ...state.style.camera,
        zoom: state.style.camera.zoom * (1 + pulse * 0.08),
      },
      fx: {
        ...state.style.fx,
        bloomOn: state.style.fx.bloomOn || pulse > 0.05,
        bloom: state.style.fx.bloom + pulse * 0.45,
      },
    },
  };
}
