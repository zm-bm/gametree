import { routeFixture } from '@/test/chessFixtures';
import { positionSelected } from '@/features/exploration/events';
import { exploration } from '@/features/exploration/model';
import { selectTreeStructure } from '@/features/exploration/selectors';
import { selectCurrentLayoutNode, selectTreeLayout } from '@/features/tree/selectors';
import { workspace } from '@/features/workspace/model';
import { setupTestStore } from '@/test/renderWithProviders';
import { createTestNodeStats } from '@/test/explorationFixtures';
import { describe, expect, it } from 'vitest';

function fixture() {
  return setupTestStore({
    exploration: { ...routeFixture(['e4']), explored: { '': true, e2e4: true } },
  });
}

describe('tree layout selectors', () => {
  it('reuses one geometry result through selection, hover, tool, and metadata changes', () => {
    const store = fixture();
    const before = selectTreeLayout(store.getState());
    const count = selectTreeLayout.recomputations();

    for (const action of [
      positionSelected({ id: 'e2e4' }),
      exploration.actions.setHover('e2e4'),
      workspace.actions.toggleEngine(),
      exploration.actions.setTreeSource('online'),
    ]) {
      store.dispatch(action);
      expect(selectTreeLayout(store.getState())).toBe(before);
    }

    expect(selectTreeLayout.recomputations()).toBe(count);
    expect(selectCurrentLayoutNode(store.getState())).toBe(before!.byId.e2e4);
    expect(before!.byId.e2e4).toMatchObject({ x: 112, y: 0 });

    const logical = selectTreeStructure(store.getState());

    expect(logical!.byId[''].childIds).toEqual(['e2e4']);
  });

  it('calculates once when topology changes and keeps earlier results immutable', () => {
    const store = fixture();
    const before = selectTreeLayout(store.getState())!;
    const snapshot = JSON.stringify(before);
    const count = selectTreeLayout.recomputations();

    store.dispatch(
      exploration.actions.addNodes({
        nodeId: 'e2e4',
        openingData: {
          play: ['e2e4'],
          ...createTestNodeStats({ otb: { total: 100 } }),
          moves: [{ uci: 'e7e5', total: 100, ...createTestNodeStats({ otb: { total: 100 } }) }],
        },
      }),
    );
    // The fixture marks this position visited, so newly discovered children are introduced.
    expect(selectTreeLayout(store.getState())!.byId['e2e4,e7e5']).toBeDefined();
    expect(selectTreeLayout.recomputations()).toBe(count + 1);
    expect(JSON.stringify(before)).toBe(snapshot);

    selectTreeLayout(store.getState());
    expect(selectTreeLayout.recomputations()).toBe(count + 1);
  });

  it('handles an empty tree', () => {
    expect(selectTreeLayout(setupTestStore().getState())).toBeNull();
  });
});
