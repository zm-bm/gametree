import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TreeZoomControls } from './TreeZoomControls';

const props = () => ({ scale: 1, handleZoom: vi.fn(), onCenterCurrent: vi.fn() });

describe('TreeZoomControls', () => {
  it('exposes only zoom and selection controls', () => {
    render(<TreeZoomControls {...props()} scale={1.3} />);
    expect(screen.getAllByRole('button')).toHaveLength(3);
    expect(screen.getByRole('button', { name: 'Center current' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Zoom in' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Zoom out' })).toBeEnabled();
  });

  it('dispatches each camera action independently', () => {
    const callbacks = props();

    render(<TreeZoomControls {...callbacks} />);
    fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }));
    fireEvent.click(screen.getByRole('button', { name: 'Zoom out' }));
    fireEvent.click(screen.getByRole('button', { name: 'Center current' }));
    expect(callbacks.handleZoom.mock.calls).toEqual([['in'], ['out']]);
    expect(callbacks.onCenterCurrent).toHaveBeenCalledOnce();
  });

  it('disables zoom at each scale limit', () => {
    const callbacks = props();
    const { rerender } = render(<TreeZoomControls {...callbacks} scale={4} />);

    expect(screen.getByRole('button', { name: 'Zoom in' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Zoom out' })).toBeEnabled();

    rerender(<TreeZoomControls {...callbacks} scale={0.5} />);
    expect(screen.getByRole('button', { name: 'Zoom in' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Zoom out' })).toBeDisabled();
  });
});
