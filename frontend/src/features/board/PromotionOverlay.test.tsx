import { act, fireEvent, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import PromotionOverlay from './PromotionOverlay';
import { workspace } from '@/features/workspace/model';
import { PROMOTION_ROUTE, routeFixture } from '@/test/chessFixtures';
import { renderWithProviders } from '@/test/renderWithProviders';

it.each([
  {
    side: 'white',
    moves: PROMOTION_ROUTE,
    from: 'b7',
    to: 'a8',
    piece: 'knight',
    uci: 'b7a8n',
    san: 'bxa8=N',
  },
  {
    side: 'black',
    moves: [...PROMOTION_ROUTE, 'bxa8=N'],
    from: 'g2',
    to: 'h1',
    piece: 'queen',
    uci: 'g2h1q',
    san: 'gxh1=Q',
  },
] as const)(
  'offers named choices for $side and commits only the chosen promotion',
  ({ side, moves, from, to, piece, uci, san }) => {
    const fixture = routeFixture(moves);
    const { store } = renderWithProviders(<PromotionOverlay />, {
      preloadedState: { exploration: fixture, workspace: { boardPromotionTarget: [from, to] } },
    });

    expect(screen.getByRole('dialog', { name: 'Promote pawn' })).toHaveAttribute(
      'aria-modal',
      'true',
    );

    for (const name of ['queen', 'rook', 'bishop', 'knight']) {
      expect(
        screen
          .getByRole('button', { name: `Promote to ${name}` })
          .querySelector(`.piece.${side}.${name}`),
      ).toBeInTheDocument();
    }

    expect(screen.getByRole('button', { name: 'Promote to queen' })).toHaveFocus();

    fireEvent.click(screen.getByRole('button', { name: `Promote to ${piece}` }));

    const state = store.getState();

    expect(state.exploration.currentId).toBe(`${fixture.currentId},${uci}`);
    expect(state.exploration.nodes[state.exploration.currentId].move?.san).toBe(san);
    expect(state.workspace.boardPromotionTarget).toBeNull();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  },
);

it('isolates focus and cancels without committing, restoring the opener', () => {
  const fixture = routeFixture(PROMOTION_ROUTE);
  const { store } = renderWithProviders(
    <>
      <div id="root">
        <button>Board control</button>
      </div>
      <PromotionOverlay />
    </>,
    { preloadedState: { exploration: fixture } },
  );
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

  const opener = screen.getByRole('button', { name: 'Board control' });

  act(() => {
    opener.focus();
    store.dispatch(workspace.actions.setPromotionTarget(['b7', 'a8']));
  });

  const first = screen.getByRole('button', { name: 'Promote to queen' });
  const cancel = screen.getByRole('button', { name: 'Cancel' });

  expect(document.getElementById('root')).toHaveAttribute('inert');

  fireEvent.keyDown(first, { key: 'Tab', shiftKey: true });
  expect(cancel).toHaveFocus();

  fireEvent.keyDown(cancel, { key: 'Tab' });
  expect(first).toHaveFocus();

  fireEvent.keyDown(first, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(store.getState().exploration.currentId).toBe(fixture.currentId);
  expect(opener).toHaveFocus();
  expect(document.getElementById('root')).not.toHaveAttribute('inert');
});
