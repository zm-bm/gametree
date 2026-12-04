import { visibleGeometry } from '@/features/tree/lib/visibleGeometry';
import { createTestLayoutNode } from '@/test/treeFixtures';
import { describe, expect, it } from 'vitest';

describe('visible tree geometry', () => {
  it('omits offscreen nodes while retaining edges crossing the viewport', () => {
    const left = createTestLayoutNode({ id: 'left', x: -200, y: 50 });
    const right = createTestLayoutNode({ id: 'right', x: 400, y: 50 });
    const near = createTestLayoutNode({ id: 'near', x: 100, y: 50 });
    const far = createTestLayoutNode({ id: 'far', x: 1000, y: 1000 });
    const crossing = { source: left, target: right };
    const hidden = { source: right, target: far };
    const result = visibleGeometry([left, right, near, far], [crossing, hidden], {
      left: 0,
      top: 0,
      width: 200,
      height: 100,
    });

    expect(result.nodes).toEqual([near]);
    expect(result.links).toEqual([crossing]);
  });

  it('lets a large explored tree grow without mounting all its markers', () => {
    const nodes = Array.from({ length: 1000 }, (_, index) =>
      createTestLayoutNode({ id: String(index), x: 100, y: index * 50 }),
    );
    const result = visibleGeometry(nodes, [], { left: 0, top: 0, width: 400, height: 400 });

    expect(result.nodes.length).toBeLessThan(12);
    expect(result.nodes[0]).toBe(nodes[0]);
  });
});
