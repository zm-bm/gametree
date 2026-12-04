import { projectFoldedTree } from '@/features/exploration/lib/treeStructure';
import { asymmetricTree, treeFromReplies } from '@/test/treeTopologyFixtures';
import type { TreeStructure } from '@/features/exploration/types';
import { createTreeLayout } from '@/features/tree/lib/treeLayout';
import { TREE_METRICS } from '@/features/tree/lib/treeMetrics';
import { createTestLayoutNode, createTestTreeLayout } from '@/test/treeFixtures';
import { describe, expect, it } from 'vitest';

describe('private tree layout construction', () => {
  it('leaves frozen logical input untouched and publishes conventional world coordinates', () => {
    const structure = createTestTreeLayout([
      createTestLayoutNode({ childIds: ['a', 'b'] }),
      createTestLayoutNode({ id: 'a', parentId: '' }),
      createTestLayoutNode({ id: 'b', parentId: '' }),
    ]);

    for (const node of structure.nodes) {
      Object.freeze(node.childIds);
      Object.freeze(node);
    }

    Object.freeze(structure.nodes);
    Object.freeze(structure.byId);
    Object.freeze(structure);

    const before = JSON.stringify(structure);
    const layout = createTreeLayout(structure)!;

    expect(layout.byId.a).toMatchObject({ x: 112, y: -44, parentId: '' });
    expect(layout.byId.b).toMatchObject({ x: 112, y: 0, parentId: '' });
    expect(layout.links[0].source).toBe(layout.byId['']);
    expect(layout.links[0].target).toBe(layout.byId.a);

    const resized = createTreeLayout(structure, { rowSpacing: 60, columnSpacing: 160 })!;

    expect(resized.byId.a).toMatchObject({ x: 160, y: -60 });
    expect(layout.byId.a).toMatchObject({ x: 112, y: -44 });
    expect(JSON.stringify(structure)).toBe(before);
  });
});

function checkLayout(structure: TreeStructure) {
  const layout = createTreeLayout(structure)!;
  const failures: string[] = [];
  const columns = new Map<number, (typeof layout.nodes)[number][]>();

  for (const node of layout.nodes) {
    if (node.primaryChildId && Math.abs(node.y - layout.byId[node.primaryChildId].y) > 1e-7) {
      failures.push(`alignment: ${node.id}`);
    }

    node.childIds.forEach((id, index) => {
      if (index && layout.byId[id].y <= layout.byId[node.childIds[index - 1]].y) {
        failures.push(`order: ${id}`);
      }
    });

    const column = columns.get(node.x) ?? [];

    column.push(node);
    columns.set(node.x, column);
  }

  for (const column of columns.values()) {
    column.sort((a, b) => a.y - b.y);
    const ys = column.map((node) => node.y);
    const parents = column.flatMap((node) =>
      node.parentId === null ? [] : [layout.byId[node.parentId].y],
    );
    if (parents.some((y, i) => i > 0 && y < parents[i - 1])) failures.push('crossing edges');

    if (ys.some((y, index) => index > 0 && y - ys[index - 1] < 44 - 1e-7)) {
      failures.push('overlapping targets');
    }
  }

  expect(failures).toEqual([]);
  expect(layout.nodes).toHaveLength(structure.nodes.length);

  return layout;
}

function generatedTree(count: number, parent: (index: number) => number): TreeStructure {
  const nodes = Array.from({ length: count }, (_, index) => ({
    id: String(index),
    parentId: index ? String(parent(index)) : null,
    childIds: [] as string[],
    primaryChildId: null as string | null,
  }));

  nodes.forEach((node) => {
    if (node.parentId !== null) {
      nodes[Number(node.parentId)].childIds.push(node.id);
    }
  });

  nodes.forEach((node) => {
    node.primaryChildId = node.childIds[Math.floor(node.childIds.length / 2)] ?? null;
  });

  return { rootId: '0', nodes, byId: Object.fromEntries(nodes.map((node) => [node.id, node])) };
}

it('keeps the main continuation level despite asymmetric growth and retains every branch', () => {
  const structure = asymmetricTree();
  const layout = checkLayout(structure);

  expect(layout.byId.e4.y).toBe(layout.byId[''].y);
  expect(layout.byId['e4,c5'].y).toBe(layout.byId.e4.y);
  expect(layout.byId.d4.y).toBeLessThan(layout.byId.e4.y);
  expect(layout.byId.Nf3.y).toBeGreaterThan(layout.byId.e4.y);
  expect(createTreeLayout(null)).toBeNull();
});

it('keeps b3 next to Nf6 when its replies open into an empty column or fold away', () => {
  const b3 = 'f4,Nf6,b3';
  const tree = treeFromReplies({
    '': ['c4', 'd4', 'e4', 'Nf3', 'f4'],
    d4: ['f5', 'd5', 'Nf6', 'e6', 'g6'],
    'd4,d5': ['Nf3', 'c4'],
    'd4,Nf6': ['Nf3', 'c4'],
    e4: ['e5', 'c5'],
    f4: ['c5', 'Nf6', 'd5', 'e5', 'g6'],
    'f4,Nf6': ['b3', 'Nf3'],
    'f4,d5': ['e3', 'Nf3'],
    [b3]: ['d5', 'g6', 'c5'],
  });
  const folded = checkLayout(projectFoldedTree(tree, { [b3]: true })!);
  const expanded = checkLayout(tree);

  expect(folded.byId['f4,Nf6'].y - folded.byId[b3].y).toBe(TREE_METRICS.rowSpacing);
  for (const node of folded.nodes) {
    expect(expanded.byId[node.id].y).toBe(node.y);
  }
});

it.each([192, 1000, 5000, 10000])(
  'preserves alignment, spatial order, and target separation at %i nodes',
  (count) => {
    checkLayout(generatedTree(count, (index) => Math.floor((index - 1) / 4)));
  },
);

it('keeps irregular variations ordered without overlapping or crossing', () => {
  let seed = 1643;

  for (let sample = 0; sample < 30; sample++) {
    checkLayout(
      generatedTree(500, (index) => {
        seed = (seed * 1664525 + 1013904223) >>> 0;

        return Math.floor((seed / 2 ** 32) * index);
      }),
    );
  }
});

it('uses iterative traversal for a 10,000-node chain', () => {
  const layout = checkLayout(generatedTree(10000, (index) => index - 1));

  expect(layout.nodes.every((node) => node.y === 0)).toBe(true);
  expect(layout.nodes.at(-1)!.x).toBe(9999 * 112);
});
