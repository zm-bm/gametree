import MoveFilters from '@/features/exploration/components/MoveFilters';
import { renderWithProviders } from '@/test/renderWithProviders';
import { act, fireEvent, screen } from '@testing-library/react';
import { exploration } from '@/features/exploration/model';
import { describe, expect, it } from 'vitest';

describe('move filters', () => {
  it('clamps minimum frequency and keeps the all-moves option', () => {
    const { store } = renderWithProviders(<MoveFilters />);
    const minimum = screen.getByRole('spinbutton', { name: 'Minimum play rate percentage' });

    fireEvent.change(minimum, { target: { value: '40' } });
    expect(store.getState().exploration.treeMinFrequencyPct).toBe(20);

    fireEvent.change(minimum, { target: { value: '-3' } });
    expect(store.getState().exploration.treeMinFrequencyPct).toBe(0);

    const limit = screen.getByRole('spinbutton', { name: 'Maximum moves per position' });

    expect(limit).toHaveValue(5);

    fireEvent.change(limit, { target: { value: '0' } });
    expect(store.getState().exploration.treeMoveLimit).toBe(0);

    fireEvent.change(limit, { target: { value: '12.5' } });
    expect(store.getState().exploration.treeMoveLimit).toBe(12);
  });

  it('keeps empty drafts separate from live settings and restores the latest committed value', () => {
    const { store } = renderWithProviders(<MoveFilters />);
    const minimum = screen.getByRole('spinbutton', { name: 'Minimum play rate percentage' });
    const limit = screen.getByRole('spinbutton', { name: 'Maximum moves per position' });
    const before = store.getState().exploration;

    fireEvent.change(minimum, { target: { value: '' } });
    fireEvent.change(limit, { target: { value: '' } });
    expect(store.getState().exploration).toBe(before);
    expect(limit).toHaveValue(null);

    act(() => store.dispatch(exploration.actions.setTreeMoveLimit(8)));
    fireEvent.blur(limit);
    expect(limit).toHaveValue(8);

    fireEvent.keyDown(minimum, { key: 'Escape' });
    expect(minimum).toHaveValue(0.5);

    fireEvent.change(limit, { target: { value: '12.5' } });
    expect(store.getState().exploration.treeMoveLimit).toBe(12);

    fireEvent.keyDown(limit, { key: 'Enter' });
    expect(limit).toHaveValue(12);
  });
});
