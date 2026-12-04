import { bench, describe, expect } from 'vitest';
import { buildTreeStructure } from '@/features/exploration/lib/treeStructure';
import { createTreeLayout } from '@/features/tree/lib/treeLayout';
import { visibleGeometry } from '@/features/tree/lib/visibleGeometry';
import type { TreeStore } from '@/features/exploration/types';

function syntheticTree(size: number): TreeStore {
  const nodes: TreeStore = {};
  const ids: string[] = [];
  const stats = {
    otb: { white: 40, draws: 30, black: 30, total: 100 },
    online: { white: 40, draws: 30, black: 30, total: 100 },
  };

  for (let index = 0; index < size; index++) {
    const parent = index > 0 ? ids[Math.floor((index - 1) / 4)] : null;
    const id = parent === null ? '' : [parent, `m${index}`].filter(Boolean).join(',');

    ids.push(id);
    nodes[id] = {
      id,
      move: null,
      children: [],
      childrenLoaded: true,
      edgeStats: stats,
      positionStats: stats,
    };

    if (parent !== null) {
      nodes[parent].children.push(id);
    }
  }

  return nodes;
}

for (const count of [192, 1000, 5000, 10000]) {
  describe(`${count} mapped positions`, () => {
    const nodes = syntheticTree(count);
    const explored = Object.keys(nodes);
    const prepare = () =>
      buildTreeStructure(nodes, {
        minFrequency: 0,
        moveLimit: 0,
        source: 'otb',
        currentId: '',
        exploredIds: explored,
      });
    const structure = prepare();
    const layout = createTreeLayout(structure)!;

    expect(layout.nodes).toHaveLength(count);

    const viewport = { left: 0, top: -400, width: 1280, height: 800 };

    expect(visibleGeometry(layout.nodes, layout.links, viewport).nodes.length).toBeLessThan(count);

    const options = { time: 250, warmupTime: 100 };

    bench(
      'preparation',
      () => {
        prepare();
      },
      options,
    );

    bench(
      'layout',
      () => {
        createTreeLayout(structure);
      },
      options,
    );

    bench(
      'culling/frame',
      () => {
        visibleGeometry(layout.nodes, layout.links, viewport);
      },
      options,
    );
  });
}
