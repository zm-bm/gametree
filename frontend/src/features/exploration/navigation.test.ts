import {
  commitMove,
  navigateToChild,
  navigateNextSibling,
  navigatePrevSibling,
  navigateToId,
  navigateToParent,
} from '@/features/exploration/navigation';
import { selectCurrentFen, selectCurrentVisibleId } from '@/features/exploration/selectors';
import { describe, expect, it } from 'vitest';

import type { SourceStats, TreeStore } from '@/features/exploration/types';
import { getFenFromPathId, getMoveFromPathId } from '@/shared/chess/path';
import type { Id } from '@/shared/chess/types';
import { setupTestStore } from '@/test/renderWithProviders';
import { createTestTreeStoreNode } from '@/test/explorationFixtures';

const toStats = (total: number): SourceStats => ({
  white: total,
  draws: 0,
  black: 0,
  total,
});

const toNodeStats = (total: number) => ({
  otb: toStats(total),
  online: toStats(total),
});

const moveFromId = (id: Id) => {
  const move = getMoveFromPathId(id);

  if (!move) {
    throw new Error(`expected valid move for id: ${id}`);
  }

  return move;
};

function createNavNodes(options?: {
  e7e5ChildrenLoaded?: boolean;
  c7c5ChildrenLoaded?: boolean;
}): TreeStore {
  const { e7e5ChildrenLoaded = true, c7c5ChildrenLoaded = true } = options || {};

  return {
    '': createTestTreeStoreNode({
      id: '',
      move: null,
      childrenLoaded: true,
      edgeStats: toNodeStats(100),
      positionStats: toNodeStats(100),
      children: ['e2e4', 'd2d4'],
    }),
    e2e4: createTestTreeStoreNode({
      id: 'e2e4',
      move: moveFromId('e2e4'),
      childrenLoaded: true,
      edgeStats: toNodeStats(60),
      positionStats: toNodeStats(60),
      children: ['e2e4,e7e5', 'e2e4,c7c5'],
    }),
    d2d4: createTestTreeStoreNode({
      id: 'd2d4',
      move: moveFromId('d2d4'),
      childrenLoaded: true,
      edgeStats: toNodeStats(40),
      positionStats: toNodeStats(40),
      children: [],
    }),
    'e2e4,e7e5': createTestTreeStoreNode({
      id: 'e2e4,e7e5',
      move: moveFromId('e2e4,e7e5'),
      childrenLoaded: e7e5ChildrenLoaded,
      edgeStats: toNodeStats(35),
      positionStats: toNodeStats(35),
      children: [],
    }),
    'e2e4,c7c5': createTestTreeStoreNode({
      id: 'e2e4,c7c5',
      move: moveFromId('e2e4,c7c5'),
      childrenLoaded: c7c5ChildrenLoaded,
      edgeStats: toNodeStats(25),
      positionStats: toNodeStats(25),
      children: [],
    }),
  };
}

function createNavStore(options?: {
  currentId?: Id;
  lastVisitedChildByParent?: Record<Id, Id>;
  e7e5ChildrenLoaded?: boolean;
  c7c5ChildrenLoaded?: boolean;
}) {
  const {
    currentId = '',
    lastVisitedChildByParent = {},
    e7e5ChildrenLoaded,
    c7c5ChildrenLoaded,
  } = options || {};

  return setupTestStore({
    exploration: {
      nodes: createNavNodes({ e7e5ChildrenLoaded, c7c5ChildrenLoaded }),
      lastVisitedChildByParent,
      currentId,
    },
  });
}

function expectNavigation(store: ReturnType<typeof createNavStore>, expectedId: Id) {
  expect(store.getState().exploration.currentId).toBe(expectedId);
  expect(selectCurrentFen(store.getState())).toBe(getFenFromPathId(expectedId));
}

describe('exploration navigation', () => {
  it('navigateToId updates board position when node exists', () => {
    const store = createNavStore();

    store.dispatch(navigateToId('e2e4'));

    expectNavigation(store, 'e2e4');
    expect(store.getState().exploration.lastVisitedChildByParent['']).toBe('e2e4');
  });

  it('navigateToId is a no-op when target node does not exist', () => {
    const store = createNavStore({
      currentId: 'e2e4',
    });

    store.dispatch(navigateToId('missing,id'));

    expect(store.getState().exploration.currentId).toBe('e2e4');
    expect(selectCurrentFen(store.getState())).toBe(getFenFromPathId('e2e4'));

    expect(store.getState().exploration.lastVisitedChildByParent).toEqual({});
  });

  it('navigateToParent moves to parent node and updates fen', () => {
    const store = createNavStore({
      currentId: 'e2e4,e7e5',
    });

    store.dispatch(navigateToParent());

    expectNavigation(store, 'e2e4');
    expect(store.getState().exploration.lastVisitedChildByParent['']).toBe('e2e4');
  });

  it('navigateToChild prefers remembered child when available', () => {
    const store = createNavStore({
      currentId: 'e2e4',
      lastVisitedChildByParent: { e2e4: 'e2e4,c7c5' },
    });

    store.dispatch(navigateToChild());

    expectNavigation(store, 'e2e4,c7c5');
    expect(store.getState().exploration.lastVisitedChildByParent.e2e4).toBe('e2e4,c7c5');
  });

  it.each([
    [false, false],
    [false, true],
    [true, false],
    [true, true],
  ])(
    'navigateToChild chooses frequency regardless of preview loading (%s, %s)',
    (e7e5ChildrenLoaded, c7c5ChildrenLoaded) => {
      const store = createNavStore({
        currentId: 'e2e4',
        e7e5ChildrenLoaded,
        c7c5ChildrenLoaded,
      });

      store.dispatch(navigateToChild());

      expectNavigation(store, 'e2e4,e7e5');
    },
  );

  it('uses frequency from the selected source and resolves equal counts by move id', () => {
    const nodes = createNavNodes();

    nodes.e2e4.edgeStats.online = toStats(10);
    nodes.d2d4.edgeStats.online = toStats(90);

    const store = setupTestStore({ exploration: { nodes, treeSource: 'online' } });

    store.dispatch(navigateToChild());
    expectNavigation(store, 'd2d4');

    const tied = createNavNodes();

    tied.d2d4.edgeStats.otb = toStats(60);

    const tiedStore = setupTestStore({ exploration: { nodes: tied } });

    tiedStore.dispatch(navigateToChild());
    expectNavigation(tiedStore, 'd2d4');
  });

  it('does not default to a retained visited move excluded by the current source or filters', () => {
    const nodes = createNavNodes();

    nodes['e2e4,e7e5'].edgeStats.online = toStats(0);

    const store = setupTestStore({
      exploration: {
        nodes,
        explored: { '': true, 'e2e4,e7e5': true },
        currentId: 'e2e4',
        treeSource: 'online',
      },
    });

    store.dispatch(navigateToChild());
    expectNavigation(store, 'e2e4,c7c5');

    const filteredNodes = createNavNodes({ e7e5ChildrenLoaded: false });

    filteredNodes['e2e4,c7c5'].edgeStats.otb = toStats(1);

    const filteredStore = setupTestStore({
      exploration: {
        nodes: filteredNodes,
        explored: { '': true, 'e2e4,c7c5': true },
        currentId: 'e2e4',
        treeMinFrequencyPct: 20,
      },
    });

    filteredStore.dispatch(navigateToChild());
    expectNavigation(filteredStore, 'e2e4,e7e5');
  });

  it('stays put when no eligible or remembered continuation exists', () => {
    const nodes = createNavNodes();

    nodes['e2e4,e7e5'].edgeStats.otb = toStats(1);
    nodes['e2e4,c7c5'].edgeStats.otb = toStats(1);

    const store = setupTestStore({
      exploration: {
        nodes,
        explored: { '': true, 'e2e4,e7e5': true },
        currentId: 'e2e4',
        treeMinFrequencyPct: 20,
      },
    });

    store.dispatch(navigateToChild());
    expectNavigation(store, 'e2e4');
  });

  it('resumes an explicitly remembered route even when it is outside the current filters', () => {
    const nodes = createNavNodes();

    nodes['e2e4,c7c5'].edgeStats.otb = toStats(1);

    const store = setupTestStore({
      exploration: {
        nodes,
        explored: { '': true, 'e2e4,c7c5': true },
        lastVisitedChildByParent: { e2e4: 'e2e4,c7c5' },
        currentId: 'e2e4',
        treeMinFrequencyPct: 20,
      },
    });

    store.dispatch(navigateToChild());
    expectNavigation(store, 'e2e4,c7c5');
  });

  it('ignores a missing remembered continuation and chooses the most common eligible move', () => {
    const store = createNavStore({ lastVisitedChildByParent: { '': 'missing' } });

    store.dispatch(navigateToChild());
    expectNavigation(store, 'e2e4');
  });

  it('resumes a remembered board-played move without recorded statistics', () => {
    const nodes = createNavNodes();

    nodes[''].children.push('a2a3');
    nodes.a2a3 = createTestTreeStoreNode({
      id: 'a2a3',
      move: moveFromId('a2a3'),
      childrenLoaded: false,
    });

    const store = setupTestStore({
      exploration: {
        nodes,
        explored: { '': true, a2a3: true },
        lastVisitedChildByParent: { '': 'a2a3' },
      },
    });

    store.dispatch(navigateToChild());
    expectNavigation(store, 'a2a3');
  });

  it('navigateNextSibling follows the displayed sibling order', () => {
    const store = createNavStore({ currentId: 'd2d4' });

    store.dispatch(navigateNextSibling());
    expectNavigation(store, 'e2e4');
    expect(store.getState().exploration.lastVisitedChildByParent['']).toBe('e2e4');
  });

  it('navigatePrevSibling is a no-op at the first displayed sibling', () => {
    const store = createNavStore({ currentId: 'd2d4' });

    store.dispatch(navigatePrevSibling());
    expectNavigation(store, 'd2d4');
  });

  it('commitMove navigates to the computed child id and tracks last visited child', () => {
    const move = moveFromId('e2e4,c7c5');
    const store = createNavStore({
      currentId: 'e2e4',
    });

    store.dispatch(commitMove(move));

    expect(store.getState().exploration.currentId).toBe('e2e4,c7c5');
    expect(selectCurrentFen(store.getState())).toBe(move.after);

    expect(store.getState().exploration.lastVisitedChildByParent.e2e4).toBe('e2e4,c7c5');
    expect(store.getState().exploration.nodes['e2e4,c7c5'].edgeStats.otb.total).toBe(25);
  });

  it('retains and highlights played moves before any database response, then goes back one move', () => {
    const store = setupTestStore();

    store.dispatch(commitMove(moveFromId('a2a3')));
    store.dispatch(commitMove(moveFromId('a2a3,h7h5')));

    const current = store.getState().exploration.nodes['a2a3,h7h5'];

    expect(current).toBeDefined();
    expect(current.childrenLoaded).toBe(false);
    expect(current.edgeStats.otb.total).toBe(0);
    expect(selectCurrentVisibleId(store.getState())).toBe('a2a3,h7h5');

    store.dispatch(navigateToParent());
    expectNavigation(store, 'a2a3');
  });
});
