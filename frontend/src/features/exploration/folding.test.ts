import { describe, expect, it } from 'vitest';
import { toggleBranchFold } from './folding';
import { exploration } from './model';
import { commitMove, navigateToChild, navigateNextSibling, navigateToId } from './navigation';
import { selectCurrentFen, selectTreeStructure, selectLogicalTreeStructure } from './selectors';
import { selectTreeLayout } from '@/features/tree/selectors';
import { workspace } from '@/features/workspace/model';
import type { TreeStore } from './types';
import { getMoveFromPathId } from '@/shared/chess/path';
import { routeFixture } from '@/test/chessFixtures';
import { setupTestStore } from '@/test/renderWithProviders';
import { createTestNodeStats } from '@/test/explorationFixtures';

function fixture() {
  const nodes: TreeStore = {};

  for (const line of [
    ['e4', 'e5', 'Nf3'],
    ['e4', 'c5', 'Nf3'],
    ['d4', 'd5', 'c4'],
  ]) {
    for (const [id, node] of Object.entries(routeFixture(line).nodes)) {
      nodes[id] = {
        ...node,
        children: [...new Set([...(nodes[id]?.children ?? []), ...node.children])],
      };
    }
  }

  for (const [id, total] of [
    ['e2e4', 60],
    ['d2d4', 40],
    ['e2e4,e7e5', 60],
    ['e2e4,c7c5', 40],
  ] as const) {
    const stats = { total, white: total * 0.4, draws: total * 0.3, black: total * 0.3 };

    nodes[id].edgeStats = createTestNodeStats({ otb: stats, online: stats });
  }

  return setupTestStore({
    exploration: {
      nodes,
      explored: Object.fromEntries(Object.keys(nodes).map((id) => [id, true])),
      lastVisitedChildByParent: { e2e4: 'e2e4,c7c5' },
    },
  });
}

const displayed = (store: ReturnType<typeof fixture>) =>
  selectTreeStructure(store.getState())!.nodes.map((node) => node.id);

describe('manual branch folding', () => {
  it('restores retained structure and nested folds without mutating data or navigation state', () => {
    const store = fixture();
    const before = store.getState();
    const original = selectLogicalTreeStructure(before);

    store.dispatch(toggleBranchFold('e2e4,e7e5'));
    store.dispatch(toggleBranchFold('e2e4'));
    expect(displayed(store)).toContain('e2e4');
    expect(displayed(store)).not.toContain('e2e4,e7e5');
    expect(displayed(store)).toContain('d2d4,d7d5,c2c4');
    expect(selectLogicalTreeStructure(store.getState())).toBe(original);

    for (const key of ['nodes', 'explored', 'lastVisitedChildByParent', 'currentId'] as const) {
      expect(store.getState().exploration[key]).toBe(before.exploration[key]);
    }

    expect(store.getState().engine).toBe(before.engine);
    expect(store.getState().workspace).toBe(before.workspace);

    store.dispatch(toggleBranchFold('e2e4'));
    expect(displayed(store)).toContain('e2e4,e7e5');
    expect(displayed(store)).not.toContain('e2e4,e7e5,g1f3');

    store.dispatch(toggleBranchFold('e2e4,e7e5'));
    expect(displayed(store)).toEqual(original!.nodes.map((node) => node.id));
    expect(before.exploration.foldedBranchIds).toEqual({});
  });

  it('protects ancestors, leaves selected roots folded, and reopens remembered routes atomically', () => {
    const store = fixture();

    store.dispatch(toggleBranchFold('d2d4'));
    store.dispatch(toggleBranchFold('e2e4'));
    store.dispatch(navigateToId('e2e4'));
    expect(store.getState().exploration.foldedBranchIds.e2e4).toBe(true);

    const before = store.getState();

    store.dispatch(toggleBranchFold(''));
    expect(store.getState()).toBe(before);

    const seen: string[] = [];

    const unsubscribe = store.subscribe(() => {
      const state = store.getState();

      seen.push(state.exploration.currentId);
      expect(selectTreeStructure(state)?.byId[state.exploration.currentId]).toBeDefined();
      expect(state.exploration.foldedBranchIds.e2e4).toBeUndefined();
    });

    store.dispatch(navigateToChild());
    unsubscribe();
    expect([...new Set(seen)]).toEqual(['e2e4,c7c5']);
    expect(store.getState().exploration.foldedBranchIds).toEqual({ d2d4: true });

    store.dispatch(navigateNextSibling());
    expect(store.getState().exploration.currentId).toBe('e2e4,e7e5');
  });

  it('preserves folds through filters/sources and reopens hidden history or unrecorded board routes', () => {
    const store = fixture();

    store.dispatch(toggleBranchFold('e2e4'));

    for (const action of [
      exploration.actions.setTreeSource('online'),
      exploration.actions.setTreeMinFrequencyPct(99),
      exploration.actions.setTreeMoveLimit(1),
    ]) {
      store.dispatch(action);
    }

    expect(store.getState().exploration.foldedBranchIds.e2e4).toBe(true);

    store.dispatch(navigateToId('e2e4,e7e5,g1f3'));
    expect(store.getState().exploration.foldedBranchIds).toEqual({});

    store.dispatch(navigateToId('e2e4'));
    store.dispatch(toggleBranchFold('e2e4'));
    store.dispatch(commitMove(getMoveFromPathId('e2e4,a7a6')!));
    expect(store.getState().exploration.foldedBranchIds).toEqual({});
    expect(displayed(store)).toContain('e2e4,a7a6');
    expect(selectCurrentFen(store.getState())).toBe(getMoveFromPathId('e2e4,a7a6')!.after);
  });

  it('ignores leaves and unknown nodes and invalidates competing hover intents only on successful toggles', () => {
    const store = fixture();
    const initial = store.getState();

    for (const id of ['missing', 'e2e4,e7e5,g1f3']) {
      store.dispatch(toggleBranchFold(id));
    }

    expect(store.getState()).toBe(initial);

    store.dispatch(exploration.actions.beginHoverIntent({ generation: 0, owner: 'pending' }));
    store.dispatch(toggleBranchFold('e2e4'));
    store.dispatch(
      exploration.actions.previewHover({ generation: 0, owner: 'pending', id: 'e2e4' }),
    );
    expect(store.getState().exploration.hoverId).toBeNull();

    store.dispatch(exploration.actions.setHover('d2d4'));
    store.dispatch(toggleBranchFold('e2e4'));
    expect(store.getState().exploration.hoverId).toBeNull();
    expect(setupTestStore().getState().exploration.foldedBranchIds).toEqual({});
  });

  it('calculates layout once per visible structural change and ignores hidden hydration and presentation', () => {
    const store = fixture();
    const before = selectTreeLayout(store.getState())!;
    const snapshot = JSON.stringify(before);
    const count = selectTreeLayout.recomputations();

    store.dispatch(toggleBranchFold('e2e4'));

    const folded = selectTreeLayout(store.getState())!;

    const height = (layout: typeof before) =>
      Math.max(...layout.nodes.map((node) => node.y)) -
      Math.min(...layout.nodes.map((node) => node.y));

    expect(height(folded)).toBeLessThan(height(before));
    expect(folded.byId.e2e4.childIds).toEqual([]);
    expect(folded.byId.e2e4.primaryChildId).toBeNull();
    expect(selectTreeLayout.recomputations()).toBe(count + 1);

    // A nested choice behind a closed ancestor is metadata until it becomes visible.
    for (let toggle = 0; toggle < 2; toggle++) {
      store.dispatch(toggleBranchFold('e2e4,e7e5'));
      expect(selectTreeLayout(store.getState())).toBe(folded);
      expect(selectTreeLayout.recomputations()).toBe(count + 1);
    }

    store.dispatch(
      exploration.actions.addNodes({
        nodeId: 'e2e4',
        openingData: {
          play: ['e2e4'],
          ...createTestNodeStats({ otb: { total: 100 } }),
          moves: [{ uci: 'a7a6', total: 10, ...createTestNodeStats({ otb: { total: 10 } }) }],
        },
      }),
    );

    for (const action of [exploration.actions.setHover('e2e4'), workspace.actions.toggleEngine()]) {
      store.dispatch(action);
    }

    expect(selectTreeLayout(store.getState())).toBe(folded);
    expect(selectTreeLayout.recomputations()).toBe(count + 1);
    expect(JSON.stringify(before)).toBe(snapshot);

    store.dispatch(toggleBranchFold('e2e4'));
    expect(selectTreeLayout(store.getState())!.byId['e2e4,a7a6']).toBeDefined();
    expect(selectTreeLayout.recomputations()).toBe(count + 2);
  });
});
