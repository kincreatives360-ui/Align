import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useProject } from '../../state/store';
import { useUi } from '../../state/uiStore';
import { useClock } from '../../state/clockStore';
import { Timeline } from './Timeline';
import { RightPanel } from './RightPanel';
import { createTextLayer } from '../../state/layerDefaults';

describe('Multishot Timeline UI', () => {
  beforeEach(() => {
    useProject.getState().reset();
    useUi.setState({
      rightTab: 'visual',
      trimShotId: null,
      transitionShotId: null,
      timelineZoom: 1,
      timelineCollapsed: false,
      timelineLayersOpen: false,
      selectedLayerId: null,
      followPlayhead: true,
      snapToGrid: true,
      workArea: { in: null, out: null, enabled: false },
    });
    useClock.setState({ t: 0, playing: false });
  });

  afterEach(cleanup);

  it('adds shots, enters trim mode, zooms, and opens transition inspector', () => {
    render(
      <>
        <Timeline />
        <RightPanel />
      </>,
    );

    expect(useProject.getState().state.shots).toHaveLength(1);

    // Add a second shot
    fireEvent.click(screen.getByRole('button', { name: 'Add a shot' }));
    expect(useProject.getState().state.shots).toHaveLength(2);

    // Join buttons appear when 2+ shots exist; clicking opens TransitionPanel
    const joinBtns = screen.getAllByRole('button', { name: /Edit (loop seam )?transition/i });
    expect(joinBtns).toHaveLength(2);
    fireEvent.click(joinBtns[1]);
    expect(screen.getByRole('radiogroup', { name: 'Transition type' })).toBeTruthy();

    // Switch transition to Crossfade and verify playhead auto-seeks into the join window
    fireEvent.click(screen.getByRole('button', { name: 'Crossfade' }));
    expect(useProject.getState().state.shots[1].transitionIn.kind).toBe('crossfade');
    expect(useClock.getState().t).toBeGreaterThan(9);
    expect(useClock.getState().t).toBeLessThan(10.5);

    // Every timeline action button has a descriptive tooltip
    expect(screen.getByRole('button', { name: 'Add a shot' }).getAttribute('title')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Split shot at playhead' }).getAttribute('title')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Duplicate shot' }).getAttribute('title')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Trim shot' }).getAttribute('title')).toBeTruthy();

    // Close transition back to Visual/Export tabs
    fireEvent.click(screen.getByRole('button', { name: 'Back to scene' }));
    expect(screen.getAllByRole('tab').map(t => t.textContent)).toEqual(['Visual', 'Export', 'Cards']);

    // Zoom timeline in
    fireEvent.click(screen.getByRole('button', { name: 'Zoom in timeline' }));
    expect(useUi.getState().timelineZoom).toBe(1.5);

    // Enter and exit Trim Mode
    fireEvent.click(screen.getByRole('button', { name: 'Trim shot' }));
    expect(screen.getByRole('slider', { name: 'Trim in' })).toBeTruthy();
    expect(screen.getByRole('slider', { name: 'Trim out' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.queryByRole('slider', { name: 'Trim in' })).toBeNull();

    // Delete Shot 2 even when pointerDown bubbles inside the track
    const deleteBtn = screen.getByRole('button', { name: 'Delete Shot 2' });
    fireEvent.pointerDown(deleteBtn);
    fireEvent.click(deleteBtn);
    expect(useProject.getState().state.shots).toHaveLength(1);
  });

  it('expands layer sub-tracks, renders camera/keyframe diamonds, and collapses timeline', () => {
    const layer = createTextLayer('Hero Title');
    useProject.getState().mutate(s => ({
      ...s,
      shots: s.shots.map((sh, i) =>
        i === 0
          ? {
              ...sh,
              layers: [layer],
              cameraStops: [{ id: 'cam-1', time: 0.5, orbit: 20, tilt: 0, zoom: 1, fov: 30 }],
              keyframes: { 'style.bg.angle': [{ time: 0.25, value: 90 }] },
            }
          : sh,
      ),
    }));

    render(<Timeline />);

    // Camera stop & keyframe diamonds appear on the ruler
    const camDiamond = screen.getByRole('button', { name: /Camera stop 1 \(50%\)/i });
    const kfDiamond = screen.getByRole('button', { name: /Keyframe \(bg\.angle\) \(25%\)/i });
    expect(camDiamond).toBeTruthy();
    expect(kfDiamond).toBeTruthy();

    // Clicking a diamond seeks playhead and pressing Delete removes it
    fireEvent.click(kfDiamond);
    expect(useClock.getState().t).toBeCloseTo(2.5, 1);
    fireEvent.keyDown(kfDiamond, { key: 'Delete' });
    expect(useProject.getState().state.shots[0].keyframes?.['style.bg.angle']).toBeUndefined();

    // Double-clicking Shot 1 opens the shot interior showing its Template layer and added layers
    fireEvent.doubleClick(screen.getByText('Shot 1'));
    expect(screen.getByText('Shot Layers (2)')).toBeTruthy();
    expect(screen.getByText('Hero Title')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Hide Hero Title' }));
    expect(useProject.getState().state.shots[0].layers?.[0].visible).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));

    // Collapse and re-expand timeline (mini-bar shows Playhead scrubber)
    fireEvent.click(screen.getByRole('button', { name: 'Collapse timeline' }));
    expect(screen.queryByRole('button', { name: /Camera stop/i })).toBeNull();
    expect(screen.getByRole('slider', { name: 'Playhead' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Expand timeline' }));
    expect(screen.getByRole('button', { name: /Camera stop/i })).toBeTruthy();

    // Toggle Snap to grid and beats
    const snapBtn = screen.getByRole('button', { name: 'Snap to grid and beats' });
    expect(snapBtn.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(snapBtn);
    expect(useUi.getState().snapToGrid).toBe(false);
    fireEvent.click(snapBtn);
    expect(useUi.getState().snapToGrid).toBe(true);

    // Work Area Loop [I] / [O]
    useClock.getState().seek(2.0);
    fireEvent.keyDown(window, { key: 'i' });
    expect(useUi.getState().workArea.in).toBeCloseTo(2.0, 2);

    useClock.getState().seek(5.0);
    fireEvent.keyDown(window, { key: 'o' });
    expect(useUi.getState().workArea.out).toBeCloseTo(5.0, 2);
    expect(useUi.getState().workArea.enabled).toBe(true);

    // Advancing past Out (5.0s) loops back inside [2.0, 5.0)
    useClock.getState().seek(4.9);
    useClock.getState().advance(0.25);
    expect(useClock.getState().t).toBeGreaterThanOrEqual(2.0);
    expect(useClock.getState().t).toBeLessThan(5.0);

    // Clear work area
    fireEvent.click(screen.getByRole('button', { name: 'Clear work area' }));
    expect(useUi.getState().workArea).toEqual({ in: null, out: null, enabled: false });

    // Cycle active shot speed pill (1x -> 0.5x -> 2x -> 1x)
    const speedBtn = screen.getByRole('button', { name: /Shot speed 1x/i });
    fireEvent.click(speedBtn);
    expect(useProject.getState().state.shots[0].animation.speed).toBe(0.5);
    fireEvent.click(screen.getByRole('button', { name: /Shot speed 0\.5x/i }));
    expect(useProject.getState().state.shots[0].animation.speed).toBe(2);
    fireEvent.click(screen.getByRole('button', { name: /Shot speed 2x/i }));
    expect(useProject.getState().state.shots[0].animation.speed).toBe(1);
  });
});
