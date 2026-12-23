import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { newProject } from '../../state/defaults';
import { useProject } from '../../state/store';
import { useUi } from '../../state/uiStore';
import { RightPanel } from './RightPanel';

describe('RightPanel reference tabs', () => {
  beforeEach(() => {
    useProject.setState({ state: newProject() });
    useUi.setState({ rightTab: 'visual', closedSections: {} });
  });

  afterEach(cleanup);

  it('shows Visual, Export, and Cards tabs', () => {
    render(<RightPanel />);
    expect(screen.getAllByRole('tab').map(tab => tab.textContent)).toEqual(['Visual', 'Export', 'Cards']);
  });
});
