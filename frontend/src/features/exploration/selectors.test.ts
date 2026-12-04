import { positionSelected } from '@/features/exploration/events';
import { exploration } from '@/features/exploration/model';
import {
  selectTerminalPosition,
  selectCurrentVisibleId,
  selectHoverMove,
  selectSideToMove,
} from '@/features/exploration/selectors';
import { selectTreeLayout } from '@/features/tree/selectors';
import { setupTestStore } from '@/test/renderWithProviders';
import { routeFixture } from '@/test/chessFixtures';
import { describe, expect, it } from 'vitest';

function fixture() {
  return setupTestStore({
    exploration: { ...routeFixture(['e4']), explored: { '': true, e2e4: true } },
  });
}

describe('exploration selectors', () => {
  it('resolves current ancestors without depending on layout calculation or rendering', () => {
    const store = fixture();

    store.dispatch(positionSelected({ id: 'e2e4,e7e5,g1f3' }));

    const count = selectTreeLayout.recomputations();

    expect(selectCurrentVisibleId(store.getState())).toBe('e2e4');
    expect(selectTreeLayout.recomputations()).toBe(count);
    expect(selectSideToMove(store.getState())).toBe('black');

    store.dispatch(exploration.actions.setHover('e2e4,e7e5,g1f3'));
    expect(selectHoverMove(store.getState())).toMatchObject({ lan: 'g1f3' });
  });

  it('handles an empty tree', () => {
    const state = setupTestStore().getState();

    expect(selectCurrentVisibleId(state)).toBe('');
  });
});

it('distinguishes stalemate from checkmate using the canonical position', () => {
  const fixture = routeFixture(['e4']);

  fixture.nodes[fixture.currentId].move!.after = '7k/5K2/6Q1/8/8/8/8/8 b - - 0 1';

  const store = setupTestStore({ exploration: fixture });

  expect(selectTerminalPosition(store.getState())).toBe('Stalemate · Draw');
});
