import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { newProject } from '../../state/defaults';
import { useProject } from '../../state/store';
import { useUi } from '../../state/uiStore';
import { RightPanel } from './RightPanel';

describe('RightPanel context-aware inspector', () => {
  beforeEach(() => {
    useProject.setState({ state: newProject() });
    useUi.setState({ rightTab: 'look', rightOpen: true, selectedLayerId: null, canvasSelection: null, transitionShotId: null, closedSections: {} });
  });

  afterEach(cleanup);

  it('shows Look and Motion tabs by default for the active scene', () => {
    render(<RightPanel />);
    expect(screen.getAllByRole('tab').map(tab => tab.textContent)).toEqual(['Look', 'Motion']);
  });
});
