import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { newProject } from '../../state/defaults';
import { useProject } from '../../state/store';
import { ThemeToggle } from './ThemeToggle';

describe('ThemeToggle reference options', () => {
  afterEach(cleanup);

  it('shows only Light and Dark controls', () => {
    useProject.setState({ state: newProject() });
    render(<ThemeToggle />);

    expect(screen.getAllByRole('button').map(button => button.getAttribute('aria-label'))).toEqual([
      'Light theme', 'Dark theme',
    ]);
  });
});
