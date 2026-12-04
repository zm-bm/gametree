import { describe, expect, it } from 'vitest';

import {} from '@/test/treeFixtures';
import { createTestNodeStats, createTestTreeStoreNode } from '@/test/explorationFixtures';

import {
  getTreeLinkFrequency,
  sourceGameCount,
  toNodeStats,
} from '@/features/exploration/lib/stats';

describe('tree stats helpers', () => {
  it('builds node stats and source game counts', () => {
    const stats = toNodeStats({
      otb: { white: 1, draws: 2, black: 3, total: 6 },
      online: { white: 4, draws: 5, black: 6, total: 15 },
    });
    const node = createTestTreeStoreNode({ edgeStats: stats });

    expect(sourceGameCount(node, 'otb')).toBe(6);
    expect(sourceGameCount(node, 'online')).toBe(15);
  });

  it('derives link frequency from position totals', () => {
    const source = createTestTreeStoreNode({
      positionStats: createTestNodeStats({ otb: { total: 200 } }),
    });
    const target = createTestTreeStoreNode({
      edgeStats: createTestNodeStats({ otb: { total: 50 } }),
    });

    expect(getTreeLinkFrequency(source, target)).toBe(0.25);
  });
});
