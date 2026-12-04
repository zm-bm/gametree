import type {
  NodeStats,
  SourceStats,
  TreeSource,
  TreeStoreNode,
  OpeningMove,
  OpeningTotals,
} from '@/features/exploration/types';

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
  overrides: Partial<Record<TreeSource, Partial<SourceStats>>> = {},
): NodeStats {
  return {
    otb: createTestSourceStats(overrides.otb),
    online: createTestSourceStats(overrides.online),
  };
}

export function createTestTreeStoreNode(overrides: Partial<TreeStoreNode> = {}): TreeStoreNode {
  return {
    id: '',
    childrenLoaded: true,
    move: null,
    edgeStats: createTestNodeStats(),
    positionStats: createTestNodeStats(),
    children: [],
    ...overrides,
  };
}

type TestStats = Partial<Record<TreeSource, Partial<SourceStats>>>;

export function createTestOpeningMove(
  uci: string,
  overrides: TestStats & { total?: number } = {},
): OpeningMove {
  const stats = createTestNodeStats(overrides);

  return { uci, ...stats, total: overrides.total ?? stats.otb.total + stats.online.total };
}

export function createTestOpeningTotals(
  overrides: TestStats & Partial<Pick<OpeningTotals, 'play' | 'moves'>> = {},
): OpeningTotals {
  return {
    play: overrides.play ?? [],
    ...createTestNodeStats(overrides),
    moves: overrides.moves ?? [],
  };
}
