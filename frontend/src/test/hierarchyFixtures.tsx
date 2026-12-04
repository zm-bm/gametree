import type { Move, NodeStats, SourceStats, TreeSource, TreeStoreNode, TreeViewNode } from '@/types';

export function createTestSourceStats(overrides: Partial<SourceStats> = {}): SourceStats {
  return {
    white: 0,
    draws: 0,
    black: 0,
    total: 0,
    ...overrides,
  };
}

export function createTestNodeStats(
  overrides: Partial<Record<TreeSource, Partial<SourceStats>>> = {}
): NodeStats {
  return {
    otb: createTestSourceStats(overrides.otb),
    online: createTestSourceStats(overrides.online),
  };
}

export function createTestTreeViewNode(overrides: Partial<TreeViewNode> = {}): TreeViewNode {
  return {
    id: '',
    childrenLoaded: true,
    loading: false,
    move: null,
    edgeStats: createTestNodeStats(),
    positionStats: createTestNodeStats(),
    white: 0,
    draws: 0,
    black: 0,
    total: 0,
    children: [],
    childCount: 0,
    ...overrides,
  };
}

export function createTestTreeStoreNode(overrides: Partial<TreeStoreNode> = {}): TreeStoreNode {
  return {
    id: '',
    childrenLoaded: true,
    loading: false,
    move: null,
    edgeStats: createTestNodeStats(),
    positionStats: createTestNodeStats(),
    children: [],
    ...overrides,
  };
}

export function createTestMove(overrides: Partial<Move> = {}): Move {
  return {
    color: 'w',
    from: 'e2',
    to: 'e4',
    piece: 'p',
    san: 'e4',
    lan: 'e2e4',
    before: 'before-fen',
    after: 'after-fen',
    ...overrides,
  };
}
