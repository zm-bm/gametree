import { act, fireEvent, screen } from '@testing-library/react';
import { Chessground } from 'chessground';
import { beforeEach, expect, it, vi } from 'vitest';
import ChessBoard from './ChessBoard';
import { exploration } from '@/features/exploration/model';
import { positionSelected } from '@/features/exploration/events';
import { selectCurrentFen } from '@/features/exploration/selectors';
import { renderWithProviders } from '@/test/renderWithProviders';
import { PROMOTION_ROUTE, routeFixture } from '@/test/chessFixtures';

const api = vi.hoisted(() => ({ set: vi.fn(), redrawAll: vi.fn(), destroy: vi.fn() }));

vi.mock('chessground', () => ({ Chessground: vi.fn(() => api) }));

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(320);
});

it('keeps one Chessground instance while updating selection, fixed perspective, bounds, and disposal', () => {
  const fixture = routeFixture(['e4', 'e5']);
  const { store, rerender, unmount } = renderWithProviders(
    <ChessBoard layoutKey="regular-sidebar" />,
    { preloadedState: { exploration: fixture } },
  );

  expect(Chessground).toHaveBeenCalledExactlyOnceWith(
    expect.any(HTMLDivElement),
    expect.objectContaining({
      animation: { enabled: true, duration: 200 },
      fen: selectCurrentFen(store.getState()),
    }),
  );
  expect(screen.getByTestId('board-wrapper')).toHaveStyle({ width: '320px', height: '320px' });

  act(() => {
    store.dispatch(positionSelected({ id: 'e2e4' }));
  });

  expect(api.set).toHaveBeenLastCalledWith(
    expect.objectContaining({
      fen: selectCurrentFen(store.getState()),
      orientation: 'white',
      turnColor: 'black',
    }),
  );

  api.redrawAll.mockClear();
  rerender(<ChessBoard layoutKey="compact-top" />);
  expect(api.redrawAll).toHaveBeenCalled();
  expect(Chessground).toHaveBeenCalledTimes(1);

  unmount();
  expect(api.destroy).toHaveBeenCalledOnce();
});

it('dismisses active and pending previews at the board boundary before play', () => {
  const { store } = renderWithProviders(<ChessBoard />, {
    preloadedState: { exploration: routeFixture(['e4']) },
  });

  act(() => store.dispatch(exploration.actions.setHover('e2e4,e7e5')));
  expect(api.set.mock.lastCall?.[0].movable.dests.size).toBe(0);
  expect(api.set.mock.lastCall?.[0].fen).toBe(
    'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2',
  );

  fireEvent.pointerEnter(screen.getByTestId('board-wrapper'));
  expect(store.getState().exploration.hoverId).toBeNull();

  const token = { generation: store.getState().exploration.hoverGeneration, owner: 'late' };

  act(() => store.dispatch(exploration.actions.beginHoverIntent(token)));
  fireEvent.pointerDown(screen.getByTestId('board-wrapper'));
  act(() => store.dispatch(exploration.actions.previewHover({ ...token, id: 'e2e4,e7e5' })));
  expect(store.getState().exploration.hoverId).toBeNull();
  expect(api.set.mock.lastCall?.[0].movable.dests.get('e7')).toContain('e5');
});

it('presents the real promotion chooser and updates the board after a choice', () => {
  const fixture = routeFixture(PROMOTION_ROUTE);
  const { store } = renderWithProviders(<ChessBoard />, {
    preloadedState: { exploration: fixture },
  });

  act(() => api.set.mock.lastCall?.[0].events.move('b7', 'a8'));
  expect(store.getState().exploration.currentId).toBe(fixture.currentId);
  expect(screen.getByRole('dialog', { name: 'Promote pawn' })).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Promote to queen' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(store.getState().exploration.currentId).toBe(`${fixture.currentId},b7a8q`);
  expect(api.set).toHaveBeenLastCalledWith(
    expect.objectContaining({ fen: selectCurrentFen(store.getState()) }),
  );
});
