import { positionSelected } from '@/features/exploration/events';
import { exploration } from '@/features/exploration/model';
import { selectCurrentFen, selectTreeStructure } from '@/features/exploration/selectors';
import { act, fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import NextMoves from './NextMoves';
import { workspace } from '@/features/workspace/model';
import { renderWithProviders, setupTestStore } from '@/test/renderWithProviders';
import { createTestNodeStats, createTestSourceStats } from '@/test/explorationFixtures';

function comparisonStore() {
  const store = setupTestStore({ exploration: { treeMoveLimit: 1 } });

  store.dispatch(
    exploration.actions.addNodes({
      nodeId: '',
      openingData: {
        play: [],
        otb: createTestSourceStats({ white: 50, draws: 30, black: 20, total: 100 }),
        online: createTestSourceStats({ white: 20, draws: 10, black: 20, total: 50 }),
        moves: [
          {
            uci: 'e2e4',
            ...createTestNodeStats({
              otb: { white: 30, draws: 20, black: 10, total: 60 },
              online: { white: 5, draws: 5, black: 10, total: 20 },
            }),
            total: 80,
          },
          {
            uci: 'd2d4',
            ...createTestNodeStats({
              otb: { white: 20, draws: 10, black: 10, total: 40 },
              online: { white: 15, draws: 5, black: 10, total: 30 },
            }),
            total: 70,
          },
        ],
      },
    }),
  );

  return store;
}

describe('NextMoves', () => {
  it.each([false, true])(
    'shows recorded counts only in regular sidebars (compact: %s)',
    (compact) => {
      const store = setupTestStore();

      store.dispatch(
        exploration.actions.addNodes({
          nodeId: '',
          openingData: {
            play: [],
            ...createTestNodeStats({ otb: { white: 1, total: 1 } }),
            moves: [],
          },
        }),
      );
      renderWithProviders(<NextMoves compact={compact} />, { store });

      if (compact) {
        expect(screen.queryByText('1 game')).toBeNull();
      } else {
        expect(screen.getByText('1 game')).toHaveTextContent('1 game');
      }

      fireEvent.click(screen.getByRole('button', { name: 'Move options' }));
      fireEvent.change(screen.getByRole('combobox', { name: 'Game source' }), {
        target: { value: 'online' },
      });

      if (compact) {
        expect(screen.queryByText('0 games')).toBeNull();
      } else {
        expect(screen.getByText('0 games')).toHaveTextContent('0 games');
      }

      expect(screen.getByRole('button', { name: 'Move options' })).toHaveTextContent(/^Options$/);
    },
  );

  it('defers context resets while hidden, including a round trip back to the previous source', () => {
    const store = comparisonStore();

    renderWithProviders(<NextMoves compact />, { store });

    const list = screen
      .getByRole('region', { name: 'Next moves' })
      .querySelector('.gt-child-list')!;

    list.scrollTop = 80;
    fireEvent.click(screen.getByRole('button', { name: 'Move options' }));
    act(() => store.dispatch(workspace.actions.toggleEngine()));
    act(() => store.dispatch(exploration.actions.setTreeSource('online')));
    act(() => store.dispatch(exploration.actions.setTreeSource('otb')));
    expect(list.scrollTop).toBe(80);

    act(() => store.dispatch(workspace.actions.closeEngine()));
    expect(list.scrollTop).toBe(80);

    fireEvent.click(screen.getByRole('button', { name: 'Move options' }));
    expect(list.scrollTop).toBe(0);

    list.scrollTop = 40;
    act(() => store.dispatch(workspace.actions.toggleEngine()));
    act(() => store.dispatch(workspace.actions.closeEngine()));
    expect(list.scrollTop).toBe(40);
  });

  it.each([false, true])(
    'preserves tiny outcomes and fixed-perspective labels (compact: %s)',
    (compact) => {
      const store = setupTestStore();
      const stats = createTestNodeStats({ otb: { white: 1, draws: 0, black: 9999, total: 10000 } });

      store.dispatch(
        exploration.actions.addNodes({
          nodeId: '',
          openingData: {
            play: [],
            ...stats,
            moves: [{ uci: 'e2e4', ...stats, total: 10000 }],
          },
        }),
      );
      renderWithProviders(<NextMoves compact={compact} />, { store });

      const row = screen.getByRole('button', { name: /^Play e4,/ });

      if (compact) {
        expect(row.querySelector('.gt-child-frequency small')).toBeNull();
      } else {
        expect(row.querySelector('.gt-child-game-count')).toHaveTextContent('10K games');
      }

      expect(row.querySelector('.gt-outcome-white')).toHaveStyle({ width: '0.01%' });
      expect(row.querySelector('.gt-outcome-draw')).toHaveStyle({ width: '0%' });
      expect(row.querySelector('.gt-outcome-black')).toHaveStyle({ width: '99.99%' });

      const labels = () =>
        [...row.querySelectorAll('.gt-result-values > span')].map((element) => element.textContent);
      const expected = compact ? ['W <1%', 'D 0%', 'B 100%'] : ['<0.1%', '0%', '100%'];

      expect(labels()).toEqual(expected);
      expect(row).toHaveAccessibleName(
        compact ? /White <1%, Draw 0%, Black 100%/ : /White <0.1%, Draw 0%, Black 100%/,
      );
    },
  );

  it.each([false, true])(
    'lists and selects moves outside tree filters without renormalizing frequencies (compact: %s)',
    (compact) => {
      const store = comparisonStore();

      renderWithProviders(<NextMoves compact={compact} />, { store });

      const move = screen.getByRole('button', { name: /^Play e4, 60% frequency/ });

      expect(move).toHaveAccessibleName(
        compact ? /White 50%, Draw 33%, Black 17%/ : /White 50%, Draw 33.3%, Black 16.7%/,
      );
      expect(
        [...move.querySelectorAll('.gt-result-values > span')].map(
          (element) => element.textContent,
        ),
      ).toEqual(compact ? ['W 50%', 'D 33%', 'B 17%'] : ['50%', '33.3%', '16.7%']);
      expect(move.querySelector('.gt-outcome-draw')).toHaveStyle({ width: `${(20 / 60) * 100}%` });
      expect(selectTreeStructure(store.getState())?.byId['d2d4']).toBeUndefined();

      const outside = screen.getByRole('button', { name: /^Play d4, 40% frequency/ });

      fireEvent.click(outside);
      expect(store.getState().exploration.currentId).toBe('d2d4');
      expect(selectCurrentFen(store.getState())).toContain('3P4');
      expect(selectTreeStructure(store.getState())?.byId['d2d4']).toBeDefined();
      expect(store.getState().exploration.treeMoveLimit).toBe(1);
    },
  );

  it('switches the entire comparison to the selected game source', () => {
    const store = comparisonStore();

    renderWithProviders(<NextMoves compact={false} />, { store });
    fireEvent.click(screen.getByRole('button', { name: 'Move options' }), { detail: 1 });
    fireEvent.change(screen.getByRole('combobox', { name: 'Game source' }), {
      target: { value: 'online' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Move options' }));
    expect(
      screen.getByRole('button', { name: /^Play d4, 60% frequency, 30 games/ }),
    ).toBeInTheDocument();
    expect(store.getState().exploration.treeSource).toBe('online');
    expect(screen.getByText('50 games')).toHaveTextContent('50 games');
  });

  it('distinguishes empty source records from filters despite a positive position total', () => {
    const store = setupTestStore();

    store.dispatch(
      exploration.actions.addNodes({
        nodeId: '',
        openingData: {
          play: [],
          ...createTestNodeStats({ otb: { total: 100 }, online: { total: 100 } }),
          moves: [{ uci: 'e2e4', total: 10, ...createTestNodeStats({ online: { total: 10 } }) }],
        },
      }),
    );
    renderWithProviders(<NextMoves compact={false} />, { store });
    expect(screen.getByText(/No recorded continuations/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Move options' }), { detail: 1 });
    fireEvent.change(screen.getByRole('combobox', { name: 'Game source' }), {
      target: { value: 'online' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Move options' }));
    expect(screen.getByRole('button', { name: /^Play e4/ })).toBeInTheDocument();

    act(() => store.dispatch(exploration.actions.setTreeMinFrequencyPct(11)));
    expect(screen.getByRole('button', { name: /^Play e4, 10% frequency/ })).toBeVisible();
    expect(screen.queryByText(/No recorded continuations/)).not.toBeInTheDocument();
    expect(selectTreeStructure(store.getState())?.byId['e2e4']).toBeUndefined();
  });

  it('keeps legal-move exhaustion distinct from missing game records', () => {
    const store = setupTestStore();
    const id = 'f2f3,e7e5,g2g4,d8h4';

    store.dispatch(
      exploration.actions.addNodes({
        nodeId: id,
        openingData: { play: id.split(','), ...createTestNodeStats(), moves: [] },
      }),
    );
    store.dispatch(positionSelected({ id }));
    renderWithProviders(<NextMoves compact={false} />, { store });
    expect(screen.getByText('No legal moves in this position.')).toBeInTheDocument();
    expect(screen.queryByText(/No recorded continuations/)).not.toBeInTheDocument();
  });

  it('uses position counts rather than the incoming edge total after a transposition', () => {
    const store = comparisonStore();

    store.dispatch(
      exploration.actions.addNodes({
        nodeId: 'e2e4',
        openingData: {
          play: ['e2e4'],
          ...createTestNodeStats({ otb: { total: 200, white: 100, draws: 60, black: 40 } }),
          moves: [
            {
              uci: 'e7e5',
              ...createTestNodeStats({ otb: { total: 100, white: 50, draws: 30, black: 20 } }),
              total: 100,
            },
          ],
        },
      }),
    );
    store.dispatch(positionSelected({ id: 'e2e4' }));
    renderWithProviders(<NextMoves compact={false} />, { store });
    expect(screen.getByRole('button', { name: /^Play e5, 50% frequency/ })).toBeInTheDocument();

    act(() =>
      store.dispatch(
        exploration.actions.addNodes({
          nodeId: 'e2e4',
          openingData: { play: ['e2e4'], ...createTestNodeStats(), moves: [] },
        }),
      ),
    );

    expect(screen.getByText(/No recorded continuations/)).toBeInTheDocument();
  });
});
