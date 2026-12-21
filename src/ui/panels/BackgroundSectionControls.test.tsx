import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useProject } from '../../state/store';
import { BackgroundSectionControls } from './BackgroundSectionControls';

describe('BackgroundSectionControls', () => {
  beforeEach(() => {
    useProject.getState().reset();
  });

  afterEach(cleanup);

  it('switches between Color, Gradient, Image, and Shader and disables them when Transparent is on', () => {
    render(<BackgroundSectionControls />);

    const colorBtn = screen.getByRole('button', { name: 'Color' });
    const gradientBtn = screen.getByRole('button', { name: 'Gradient' });
    const imageBtn = screen.getByRole('button', { name: 'Image' });
    const shaderBtn = screen.getByRole('button', { name: 'Shader' });

    fireEvent.click(gradientBtn);
    expect(useProject.getState().state.style.bg.mode).toBe('linear');
    expect(screen.getByRole('combobox', { name: 'Gradient' })).toBeTruthy();

    fireEvent.click(shaderBtn);
    expect(useProject.getState().state.style.bg.mode).toBe('aurora');
    expect(screen.getByRole('combobox', { name: 'Shader' })).toBeTruthy();

    fireEvent.click(imageBtn);
    expect(useProject.getState().state.style.bg.mode).toBe('image');

    fireEvent.click(screen.getByRole('switch', { name: 'Transparent' }));
    expect(useProject.getState().state.style.bg.transparent).toBe(true);
    expect((colorBtn as HTMLButtonElement).disabled).toBe(true);
    expect((gradientBtn as HTMLButtonElement).disabled).toBe(true);
    expect((imageBtn as HTMLButtonElement).disabled).toBe(true);
    expect((shaderBtn as HTMLButtonElement).disabled).toBe(true);
  });
});
