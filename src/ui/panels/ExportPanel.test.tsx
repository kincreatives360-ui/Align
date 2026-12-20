import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { newProject } from '../../state/defaults';
import { useProject } from '../../state/store';
import { ExportPanel } from './ExportPanel';
import { ExportRunButton } from './ExportRunButton';
import { runExport } from '../../export/run';

vi.mock('../../export/run', () => ({ runExport: vi.fn().mockResolvedValue(undefined) }));

describe('ExportPanel reference actions', () => {
  beforeEach(() => {
    useProject.setState({ state: newProject() });
  });

  afterEach(cleanup);

  it('provides a separate action for each output section', () => {
    render(<ExportPanel />);

    expect(screen.getByRole('button', { name: 'Export video' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Export frame' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Export sequence' })).toBeTruthy();
    expect(screen.queryByRole('group', { name: 'Export type' })).toBeNull();
  });

  it.each([
    ['video', 'Export video'],
    ['gif', 'Export GIF'],
    ['image', 'Export frame'],
    ['sequence', 'Export sequence'],
  ] as const)('dispatches the %s output from its own action', async (kind, label) => {
    const state = newProject();
    useProject.setState({ state });
    render(<ExportRunButton kind={kind} label={label} />);
    fireEvent.click(screen.getByRole('button', { name: label }));

    await waitFor(() => expect(runExport).toHaveBeenCalledWith(
      expect.objectContaining({ export: expect.objectContaining({ kind }) }),
    ));
  });
});
