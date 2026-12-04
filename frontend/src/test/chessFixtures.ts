import { getMoveFromPathId } from '@/shared/chess/path';
import type { Move } from '@/shared/chess/types';
import { createTestNodeStats, createTestTreeStoreNode } from './explorationFixtures';
import type { TreeStore } from '@/features/exploration/types';
import { serializeMove } from '@/shared/chess/move';
import { Chess } from 'chess.js';

const stats = () =>
  createTestNodeStats({
    otb: { white: 40, draws: 30, black: 30, total: 100 },
    online: { white: 40, draws: 30, black: 30, total: 100 },
  });

export function routeFixture(moves: readonly string[]) {
  const chess = new Chess();
  const nodes: TreeStore = {
    '': createTestTreeStoreNode({ edgeStats: stats(), positionStats: stats() }),
  };
  let id = '';

  for (const input of moves) {
    const move = serializeMove(chess.move(input));
    const childId = [id, move.lan].filter(Boolean).join(',');

    nodes[id].children.push(childId);
    nodes[childId] = createTestTreeStoreNode({
      id: childId,
      move,
      edgeStats: stats(),
      positionStats: stats(),
    });
    id = childId;
  }

  return { nodes, currentId: id };
}

export const PROMOTION_ROUTE = ['a4', 'h5', 'a5', 'h4', 'a6', 'h3', 'axb7', 'hxg2'] as const;

const defaultMove = getMoveFromPathId('e2e4')!;

export function createTestMove(overrides: Partial<Move> = {}): Move {
  return { ...defaultMove, ...overrides };
}
