import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useProject } from '../../state/store';
import { useUi } from '../../state/uiStore';
import { useClock } from '../../state/clockStore';
import { Timeline } from './Timeline';
import { RightPanel } from './RightPanel';

describe('Multishot Timeline UI', () => {
  beforeEach(() => {
    useProject.getState().reset();
    useUi.setState({
      rightTab: 'visual',
      trimShotId: null,
      transitionShotId: null,
      timelineZoom: 1,
      followPlayhead: true,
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
    expect(screen.getAllByRole('tab').map(t => t.textContent)).toEqual(['Visual', 'Export']);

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
});
