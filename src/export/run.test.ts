import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createShot, newProject } from '../state/defaults';
import { useClock } from '../state/clockStore';
import { useExport } from '../state/exportStore';
import { runExport } from './run';
import { exportVideo } from '../engine/export';

const fakeRenderer = vi.hoisted(() => ({
  canvas: null as HTMLCanvasElement | null,
  render: vi.fn(),
  renderTransition: vi.fn(),
  dispose: vi.fn(),
  snapshot: vi.fn(),
  snapshotTransition: vi.fn(),
}));

vi.mock('../render/Renderer', () => ({
  Renderer: class {
    canvas: HTMLCanvasElement;

    constructor(canvas: HTMLCanvasElement) {
      this.canvas = canvas;
      fakeRenderer.canvas = canvas;
    }

    render = fakeRenderer.render;
    renderTransition = fakeRenderer.renderTransition;
    dispose = fakeRenderer.dispose;
    snapshot = fakeRenderer.snapshot;
    snapshotTransition = fakeRenderer.snapshotTransition;
  },
}));

vi.mock('../engine/buildFrame', () => ({
  buildFrame: vi.fn(() => ({ W: 720, H: 576 })),
}));

vi.mock('../engine/layout', () => ({
  syncLabels: vi.fn(),
}));

vi.mock('../engine/export', () => ({
  exportVideo: vi.fn(async (
    app: { drawExport: (time: number, width: number, height: number) => void },
    options: { W: number; H: number },
  ) => {
    app.drawExport(0, options.W, options.H);
    return { blob: new Blob(), filename: 'test.mp4', mimeType: 'video/mp4' };
  }),
  exportGif: vi.fn(),
  exportImage: vi.fn(async () => ({ blob: new Blob(), filename: 'test.png', mimeType: 'image/png' })),
  exportSequence: vi.fn(),
  download: vi.fn(async () => 'saved'),
}));

describe('runExport', () => {
  beforeEach(() => {
    useExport.getState().reset();
    fakeRenderer.canvas = null;
    fakeRenderer.render.mockClear();
    fakeRenderer.renderTransition.mockClear();
    fakeRenderer.dispose.mockClear();
    fakeRenderer.snapshotTransition.mockClear();
  });

  it('renders video frames on an export-sized canvas without resizing the preview', async () => {
    const preview = document.createElement('canvas');
    preview.id = 'canvas';
    preview.width = 640;
    preview.height = 360;
    document.body.append(preview);

    const state = newProject();
    state.export.res = 720;

    await runExport(state);

    expect(fakeRenderer.canvas).not.toBe(preview);
    expect(fakeRenderer.canvas?.width).toBe(720);
    expect(fakeRenderer.canvas?.height).toBe(576);
    expect(preview.width).toBe(640);
    expect(preview.height).toBe(360);
  });

  it('uses the selected long edge for still exports', async () => {
    const state = newProject();
    state.export.kind = 'image';
    state.export.scale = 1440;
    state.frame.aspect = '4:5';
    state.frame.aspect = '4:5';

    await runExport(state);

    expect(fakeRenderer.canvas?.width).toBe(1152);
    expect(fakeRenderer.canvas?.height).toBe(1440);
  });

  it('exports full multishot sequence duration and composites transitions', async () => {
    const state = newProject();
    state.shots = [
      createShot({ id: 's1', animation: { ...state.animation, duration: 5 } }),
      createShot({
        id: 's2',
        animation: { ...state.animation, duration: 4 },
        transitionIn: { kind: 'crossfade', duration: 1, easing: 'power2.inOut' },
      }),
    ];
    // Total sequence duration = 5 + 4 - 1 = 8s
    vi.mocked(exportVideo).mockImplementationOnce(async (app, options) => {
      app.drawExport(4.5, options.W, options.H); // inside s1 -> s2 join [4, 5)
      return { blob: new Blob(), filename: 'multi.mp4', mimeType: 'video/mp4' };
    });

    await runExport(state);

    expect(vi.mocked(exportVideo)).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ duration: 8 }),
    );
    expect(fakeRenderer.renderTransition).toHaveBeenCalledTimes(1);
  });

  it('uses even long-edge dimensions for portrait 9:16 video exports', async () => {
    const state = newProject();
    state.export.kind = 'video';
    state.export.res = 1920;
    state.frame.aspect = '9:16';

    await runExport(state);

    expect(fakeRenderer.canvas?.width).toBe(1080);
    expect(fakeRenderer.canvas?.height).toBe(1920);
  });

  it('pauses playback during export, restores it after, and wires AbortSignal to cancel()', async () => {
    useClock.getState().play();
    let playingDuringExport = true;
    let signalAbortedAfterCancel = false;

    vi.mocked(exportVideo).mockImplementationOnce(async (_app, options) => {
      playingDuringExport = useClock.getState().playing;
      useExport.getState().cancel();
      signalAbortedAfterCancel = Boolean(options.signal?.aborted);
      return { blob: new Blob(), filename: 'cancel.mp4', mimeType: 'video/mp4' };
    });

    const state = newProject();
    await runExport(state);

    expect(playingDuringExport).toBe(false);
    expect(signalAbortedAfterCancel).toBe(true);
    expect(useClock.getState().playing).toBe(true);
    useClock.getState().pause();
  });
});
