import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { toast, useToast } from '../../state/toastStore';
import { Toast } from './Toast';

afterEach(() => {
  vi.useRealTimers();
  act(() => {
    useToast.setState({ toasts: [] });
  });
});

describe('Toast', () => {
  it('renders default toasts without crashing', () => {
    act(() => {
      useToast.setState({
        toasts: [{ id: 1, message: 'The image exporter is not built yet.', type: 'default' }],
      });
    });

    render(<Toast />);
    expect(screen.getByRole('status').textContent).toContain('The image exporter is not built yet.');
  });

  it('auto-dismisses every toast independently even when multiple fire back-to-back', () => {
    vi.useFakeTimers();
    act(() => {
      toast('First tip', 'info', 1000);
      toast('Second tip', 'info', 1500);
    });
    expect(useToast.getState().toasts).toHaveLength(2);

    act(() => {
      vi.advanceTimersByTime(1050);
    });
    expect(useToast.getState().toasts).toHaveLength(1);
    expect(useToast.getState().toasts[0].message).toBe('Second tip');

    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(useToast.getState().toasts).toHaveLength(0);
  });
});
