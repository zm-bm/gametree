import { describe, expect, it } from 'vitest';

import { openingTotals } from '@/test/openingFixtures';
import { addNodesToTree } from './nodeRecords';
import { createTestTreeStoreNode } from '@/test/explorationFixtures';

import {
  buildTreeStructure,
  meetsFrequencyThreshold,
  orderTreeNodes,
} from '@/features/exploration/lib/treeStructure';
import type { TreeStore } from '@/features/exploration/types';

function makeTreeStore(): TreeStore {
  const nodes: TreeStore = {
    '': createTestTreeStoreNode({
      id: '',
      children: ['a', 'b'],
      edgeStats: {
        otb: { white: 0, draws: 0, black: 0, total: 100 },
        online: { white: 0, draws: 0, black: 0, total: 100 },
      },
    }),
    a: createTestTreeStoreNode({
      id: 'a',
      children: ['a,a1', 'a,a2'],
      childrenLoaded: true,
      edgeStats: {
        otb: { white: 40, draws: 10, black: 30, total: 80 },
        online: { white: 20, draws: 5, black: 15, total: 40 },
      },
    }),
    'a,a1': createTestTreeStoreNode({
      id: 'a,a1',
      childrenLoaded: false,
      edgeStats: {
        otb: { white: 15, draws: 5, black: 10, total: 30 },
        online: { white: 8, draws: 2, black: 5, total: 15 },
      },
    }),
    'a,a2': createTestTreeStoreNode({
      id: 'a,a2',
      childrenLoaded: false,
      edgeStats: {
        otb: { white: 5, draws: 2, black: 3, total: 10 },
        online: { white: 3, draws: 1, black: 1, total: 5 },
      },
    }),
    b: createTestTreeStoreNode({
      id: 'b',
      children: ['b,b1', 'b,b2'],
      childrenLoaded: true,
      edgeStats: {
        otb: { white: 6, draws: 4, black: 10, total: 20 },
        online: { white: 4, draws: 2, black: 4, total: 10 },
      },
    }),
    'b,b1': createTestTreeStoreNode({
      id: 'b,b1',
      childrenLoaded: false,
      edgeStats: {
        otb: { white: 4, draws: 3, black: 8, total: 15 },
        online: { white: 2, draws: 2, black: 3, total: 7 },
      },
    }),
    'b,b2': createTestTreeStoreNode({
      id: 'b,b2',
      childrenLoaded: false,
      edgeStats: {
        otb: { white: 1, draws: 1, black: 3, total: 5 },
        online: { white: 1, draws: 0, black: 1, total: 2 },
      },
    }),
  };

  for (const node of Object.values(nodes)) {
    node.positionStats = node.edgeStats;
  }

  return nodes;
}

describe('exploration topology', () => {
  it('derives the primary child from source frequency, ID ties, and protected unrecorded routes', () => {
    const nodes = makeTreeStore();
    const root = (source: 'otb' | 'online', minimum = 0, current = 'a') =>
      buildTreeStructure(nodes, {
        minFrequency: minimum,
        moveLimit: 0,
        source,
        currentId: current,
      })!.byId[''];

    expect(root('otb').primaryChildId).toBe('a');

    nodes.b.edgeStats.online.total = 90;
    expect(root('online').primaryChildId).toBe('b');

    nodes.b.edgeStats.online.total = 40;
    expect(root('online').primaryChildId).toBe('a');

    nodes.c = createTestTreeStoreNode({ id: 'c' });
    nodes[''].children.push('c');
    expect(root('otb', 0, 'c').primaryChildId).toBe('a');
    expect(root('otb', 90, 'c').primaryChildId).toBe('c');
    expect(
      buildTreeStructure(nodes, {
        minFrequency: 90,
        moveLimit: 0,
        source: 'otb',
        currentId: 'c',
      })!.byId.c.primaryChildId,
    ).toBeNull();
  });

  it.each([4, 5, 7, 8])(
    'keeps stable rank sides in a %i-move fan and sorts equal frequencies by ID',
    (count) => {
      const ranked = Array.from({ length: count }, (_, index) => ({
        id: `n${index}`,
        total: 100 - index,
      }));

      const before = orderTreeNodes(ranked).map((node) => node.id);
      const after = orderTreeNodes([...ranked, { id: 'rare', total: 1 }]).map((node) => node.id);

      expect(after.filter((id) => id !== 'rare')).toEqual(before);

      for (const id of before) {
        expect(Math.sign(after.indexOf(id) - after.indexOf('n0'))).toBe(
          Math.sign(before.indexOf(id) - before.indexOf('n0')),
        );
      }

      expect(
        orderTreeNodes([
          { id: 'b', total: 1 },
          { id: 'a', total: 1 },
        ]).map((node) => node.id),
      ).toEqual(['b', 'a']);
    },
  );

  it('orders by frequency at every depth and applies the position denominator', () => {
    const nodes = makeTreeStore();
    const model = buildTreeStructure(nodes, {
      minFrequency: 0,
      moveLimit: 0,
      source: 'otb',
      currentId: 'a',
    });

    expect(model?.byId[''].childIds).toEqual(['b', 'a']);
    expect(model?.byId.a.childIds).toEqual(['a,a2', 'a,a1']);

    nodes.a.positionStats.otb.total = 1000;
    expect(
      buildTreeStructure(nodes, {
        minFrequency: 10,
        moveLimit: 1,
        source: 'otb',
        currentId: 'a,a2',
      })?.byId.a.childIds,
    ).toEqual(['a,a2']);
    expect(meetsFrequencyThreshold(nodes, 'a', 50, 100, 'otb')).toBe(true);
    expect(meetsFrequencyThreshold(nodes, 'a,a1', 40, 80, 'otb')).toBe(false);
    expect(meetsFrequencyThreshold(nodes, 'a,a1', 30, 0, 'otb')).toBe(false);
  });

  it('shows newly loaded replies at earlier visits, limited to their two leading moves', () => {
    const nodes: TreeStore = {};
    const options = { currentId: 'e2e4', source: 'otb' as const, minFrequency: 0.5, moveLimit: 5 };
    addNodesToTree(nodes, '', openingTotals([]));
    expect(buildTreeStructure(nodes, options)!.byId.d2d4.childIds).toEqual([]);

    // Replies arrive after leaving Start, while the tree can be covered by Theory.
    addNodesToTree(nodes, 'd2d4', openingTotals(['d2d4']));
    addNodesToTree(nodes, 'g1f3', openingTotals(['g1f3']));
    const tree = buildTreeStructure(nodes, options)!;
    expect(tree.byId.d2d4.childIds).toHaveLength(2);
    expect(tree.byId.g1f3.childIds).toEqual([]);
  });

  it('keeps a direct route without expanding the skipped parent beyond its two preview replies', () => {
    const nodes: TreeStore = {};
    addNodesToTree(nodes, '', openingTotals([]));
    addNodesToTree(nodes, 'e2e4', openingTotals(['e2e4']));
    const options = {
      currentId: 'e2e4,e7e5',
      source: 'otb' as const,
      minFrequency: 0.5,
      moveLimit: 5,
    };

    const jumped = buildTreeStructure(nodes, options)!;
    expect(jumped.byId[options.currentId]).toBeDefined();
    expect(jumped.byId.e2e4.childIds).toEqual(['e2e4,c7c5', 'e2e4,e7e5']);
    const visited = buildTreeStructure(nodes, { ...options, exploredIds: ['e2e4'] })!;
    expect(visited.byId.e2e4.childIds).toContain('e2e4,e7e6');
  });

  it('reapplies source and filters to previews while keeping visited paths', () => {
    const nodes = makeTreeStore();
    nodes['a,a1'].edgeStats.online.total = 0;
    const options = { source: 'otb' as const, currentId: 'b', minFrequency: 0, moveLimit: 0 };
    const tree = (overrides: Partial<Parameters<typeof buildTreeStructure>[1]>) =>
      buildTreeStructure(nodes, { ...options, ...overrides })!.byId;

    expect(tree({})['a,a2']).toBeDefined();
    expect(tree({ moveLimit: 1 })['a,a2']).toBeUndefined();
    expect(tree({ moveLimit: 1, minFrequency: 50, exploredIds: ['a,a2'] })['a,a2']).toBeDefined();
    expect(tree({ source: 'online' })['a,a1']).toBeUndefined();
    expect(tree({})['a,a1']).toBeDefined();
  });
});
