import { positionSelected } from '@/features/exploration/events';
import { exploration } from '@/features/exploration/model';
import { describe, expect, it } from 'vitest';

import type { OpeningTotals } from '@/features/exploration/types';
import { getMoveFromPathId } from '@/shared/chess/path';
import { setupTestStore } from '@/test/renderWithProviders';
import { createTestTreeStoreNode } from '@/test/explorationFixtures';

const openingTotals: OpeningTotals = {
  play: [],
  otb: { white: 10, draws: 5, black: 3, total: 18 },
  online: { white: 8, draws: 4, black: 6, total: 18 },
  moves: [
    {
      uci: 'e2e4',
      otb: { white: 6, draws: 2, black: 1, total: 9 },
      online: { white: 4, draws: 2, black: 3, total: 9 },
      total: 18,
    },
  ],
};

const childOpeningTotals: OpeningTotals = {
  play: ['e2e4'],
  otb: { white: 6, draws: 2, black: 1, total: 9 },
  online: { white: 4, draws: 2, black: 3, total: 9 },
  moves: [
    {
      uci: 'e7e5',
      otb: { white: 3, draws: 1, black: 1, total: 5 },
      online: { white: 2, draws: 1, black: 1, total: 4 },
      total: 9,
    },
  ],
};

describe('tree slice', () => {
  it('remembers visits separately from downloaded preview data', () => {
    const store = setupTestStore();

    store.dispatch(exploration.actions.addNodes({ nodeId: '', openingData: openingTotals }));
    expect(store.getState().exploration.explored).toEqual({ '': true });

    store.dispatch(positionSelected({ id: 'e2e4' }));
    store.dispatch(positionSelected({ id: '' }));
    expect(store.getState().exploration.explored).toEqual({ '': true, e2e4: true });
  });

  it('addNodes adds/updates nodes for a tree position', () => {
    const store = setupTestStore();

    store.dispatch(exploration.actions.addNodes({ nodeId: '', openingData: openingTotals }));

    const nodes = store.getState().exploration.nodes;

    expect(nodes['']).toBeDefined();
    expect(nodes[''].children).toContain('e2e4');
    expect(nodes['e2e4']).toBeDefined();
  });

  it('addNodes for a non-root node adds children without duplicating parent link', () => {
    const store = setupTestStore({
      exploration: {
        nodes: {
          '': createTestTreeStoreNode({ id: '', children: ['e2e4'] }),
          e2e4: createTestTreeStoreNode({
            id: 'e2e4',
            move: getMoveFromPathId('e2e4'),
            childrenLoaded: false,
            children: [],
          }),
        },
      },
    });

    store.dispatch(
      exploration.actions.addNodes({ nodeId: 'e2e4', openingData: childOpeningTotals }),
    );

    const nodes = store.getState().exploration.nodes;

    expect(nodes[''].children).toEqual(['e2e4']);
    expect(nodes.e2e4.childrenLoaded).toBe(true);
    expect(nodes.e2e4.children).toContain('e2e4,e7e5');
    expect(nodes['e2e4,e7e5']).toBeDefined();
  });

  it('commits selection, remembered route, visit, and preview invalidation atomically', () => {
    const store = setupTestStore();

    store.dispatch(exploration.actions.addNodes({ nodeId: '', openingData: openingTotals }));
    store.dispatch(exploration.actions.setHover('e2e4'));

    const seen: ReturnType<typeof store.getState>[] = [];

    const unsubscribe = store.subscribe(() => {
      seen.push(store.getState());
    });

    store.dispatch(positionSelected({ id: 'e2e4' }));
    unsubscribe();

    expect(
      seen.every(
        (state) =>
          state.exploration.currentId === 'e2e4' &&
          state.exploration.explored.e2e4 &&
          state.exploration.lastVisitedChildByParent[''] === 'e2e4' &&
          state.exploration.hoverId === null,
      ),
    ).toBe(true);

    expect(seen.length).toBeGreaterThan(0);
  });
});
