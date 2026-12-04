import { TreeContents } from './TreeContents';
import { routeFixture } from '@/test/chessFixtures';
import {
  createTestLayoutNode,
  createTestTreeLayout,
  createTestTransformMatrix,
} from '@/test/treeFixtures';
import { renderTreeViewWithContexts } from '@/test/renderTree';
import { screen } from '@testing-library/react';
import { expect, it } from 'vitest';

it('renders nodes and edge endpoints from the shared coordinates without mutating the layout', () => {
  const root = Object.freeze(createTestLayoutNode({ x: 22, y: 11, childIds: ['e2e4'] }));
  const child = Object.freeze(createTestLayoutNode({ id: 'e2e4', x: 142, y: 33, parentId: '' }));
  const layout = Object.freeze(createTestTreeLayout([root, child]));
  const snapshot = JSON.stringify(layout);
  const { container } = renderTreeViewWithContexts(
    <svg>
      <TreeContents layout={layout} />
    </svg>,
    {
      preloadedState: { exploration: routeFixture(['e4']) },
      zoomOverrides: { transformMatrix: createTestTransformMatrix(1) },
    },
  );

  expect(
    screen.getByRole('button', { name: 'Explore e4' }).closest('[data-tree-node-id]'),
  ).toHaveAttribute('transform', 'translate(142,33)');
  expect(
    screen
      .getByRole('button', { name: 'Explore starting position' })
      .closest('[data-tree-node-id]'),
  ).toHaveAttribute('transform', 'translate(22,11)');

  const path = container.querySelector('[data-edge-target="e2e4"] path')?.getAttribute('d');

  // The Start frame is wider than e4; edge ports remain centered on each node.
  expect(path).toMatch(/^M55,11 C.* 116,33$/);

  expect(JSON.stringify(layout)).toBe(snapshot);
});
