import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { newProject } from '../../state/defaults';
import { useProject } from '../../state/store';
import { useUi } from '../../state/uiStore';
import { RightPanel } from './RightPanel';

describe('RightPanel shared animation tab', () => {
  beforeEach(() => {
    useProject.setState({ state: newProject() });
    useUi.setState({ rightTab: 'visual', closedSections: {} });
  });

  afterEach(cleanup);

  it('exposes shared project-wide motion settings and persists changes', () => {
    render(<RightPanel />);
    expect(screen.getAllByRole('tab').map(tab => tab.textContent)).toEqual([
      'Visual', 'Composition', 'Animation', 'Export',
    ]);
    fireEvent.click(screen.getByRole('tab', { name: 'Animation' }));

    for (const name of ['Duration', 'Alternate', 'Movement', 'Direction', 'Speed', 'Window', 'Tilt', 'Intensity', 'Curves', 'In/Out', 'FPS']) {
      expect(screen.getByLabelText(name)).toBeTruthy();
    }

    fireEvent.click(screen.getByRole('switch', { name: 'Alternate' }));
    expect(useProject.getState().state.animation.alternate).toBe(true);
  });

  it('exposes shared distribution and displacement settings', () => {
    render(<RightPanel />);
    fireEvent.click(screen.getByRole('tab', { name: 'Composition' }));

    expect(screen.getByLabelText('Distribution')).toBeTruthy();
    expect(screen.getByLabelText('Columns')).toBeTruthy();
    expect(screen.getByLabelText('Displacement mode')).toBeTruthy();
    fireEvent.click(screen.getByRole('switch', { name: 'Distribution' }));
    expect(useProject.getState().state.composition.distribution.enabled).toBe(true);
  });
});
