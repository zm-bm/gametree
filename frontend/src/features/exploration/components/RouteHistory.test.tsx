import RouteHistory from '@/features/exploration/components/RouteHistory';
import { positionSelected } from '@/features/exploration/events';
import { renderWithProviders } from '@/test/renderWithProviders';
import { act, fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { routeFixture } from '@/test/chessFixtures';

function setup() {
  return renderWithProviders(<RouteHistory />, {
    preloadedState: { exploration: routeFixture(['e4', 'c5', 'Nf3', 'd6']) },
  });
}

describe('RouteHistory', () => {
  it('renders the SAN route', () => {
    setup();

    for (const text of ['e4', 'c5', 'Nf3', 'd6']) {
      expect(screen.getByText(text)).toBeInTheDocument();
    }
  });

  it('keeps the selected route available without recorded position metadata', () => {
    const { store } = setup();

    act(() => {
      store.dispatch(positionSelected({ id: 'e2e4,e7e5' }));
    });

    expect(screen.getByRole('button', { name: 'Go to 1... e5' })).toHaveAttribute(
      'aria-current',
      'step',
    );
  });

  it('previews SAN tokens with delays and clears them when navigating, including pending callbacks', () => {
    vi.useFakeTimers();

    const { store } = setup();
    const token = screen.getByText('Nf3').closest('span')!;

    act(() => {
      fireEvent.mouseEnter(token);
      vi.advanceTimersByTime(200);
    });

    expect(store.getState().exploration.hoverId).toBe('e2e4,c7c5,g1f3');

    act(() => {
      fireEvent.mouseLeave(token);
      vi.advanceTimersByTime(199);
    });

    expect(store.getState().exploration.hoverId).toBe('e2e4,c7c5,g1f3');

    act(() => {
      vi.advanceTimersByTime(1);
      fireEvent.mouseEnter(token);
    });

    fireEvent.click(screen.getByRole('button', { name: 'Go to 1. e4' }));

    act(() => {
      vi.runAllTimers();
    });

    expect(store.getState().exploration.currentId).toBe('e2e4');
    expect(store.getState().exploration.hoverId).toBeNull();
  });

  it('navigates ancestors and shows an empty route at the starting position', () => {
    const { store } = setup();

    fireEvent.click(screen.getByRole('button', { name: 'Go to 1. e4' }));
    expect(store.getState().exploration.currentId).toBe('e2e4');

    act(() => {
      store.dispatch(positionSelected({ id: '' }));
    });

    expect(store.getState().exploration.currentId).toBe('');
    expect(screen.getByText('No moves yet')).toBeVisible();
  });
});
