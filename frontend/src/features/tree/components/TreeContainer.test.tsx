import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { HierarchyNode } from '@visx/hierarchy/lib/types';

import { TreeViewNode } from '@/types';
import { renderTreeViewWithContexts } from '@/test/hierarchyFixtures';
import { treeSeparation } from '../lib/treeSeparation';
import { TreeContainer } from './TreeContainer';
import type { TreeContentsProps } from './TreeContents';
import { TreeDimensionsContext } from '../context';

const visxTreeMock = vi.fn(
  ({ children }: { children: (tree: unknown) => React.ReactNode }) => (
    <div data-testid="visx-tree">{children({ id: 'rendered-tree' })}</div>
  )
);

const treeContentsMock = vi.fn((_: TreeContentsProps) => <div data-testid="tree-contents" />);

vi.mock('@visx/hierarchy', () => ({
  Tree: (props: {
    root: unknown;
    nodeSize: [number, number];
    separation: unknown;
    children: (tree: unknown) => React.ReactNode;
  }) => visxTreeMock(props),
}));

vi.mock('./TreeContents', () => ({
  TreeContents: (props: TreeContentsProps) => treeContentsMock(props),
}));

describe('TreeContainer', () => {
  beforeEach(() => {
    visxTreeMock.mockClear();
    treeContentsMock.mockClear();
  });

  it('returns null when root is missing', () => {
    const { container } = renderTreeViewWithContexts(<TreeContainer root={null} />);

    expect(container.firstChild).toBeNull();
    expect(visxTreeMock).not.toHaveBeenCalled();
  });

  it('renders visx Tree and passes spacing/separation props', () => {
    const root = { data: { id: '' } } as HierarchyNode<TreeViewNode>;

    renderTreeViewWithContexts(<TreeContainer root={root} />);

    expect(screen.getByTestId('visx-tree')).toBeInTheDocument();
    expect(visxTreeMock).toHaveBeenCalledWith(
      expect.objectContaining({
        root,
        nodeSize: [40, 120],
        separation: treeSeparation,
      })
    );
    expect(treeContentsMock).toHaveBeenCalledWith(
      expect.objectContaining({
        tree: { id: 'rendered-tree' },
        layoutKey: '40|120',
      })
    );
  });

  it('updates TreeContents layout key when spacing changes', () => {
    const root = { data: { id: '' } } as HierarchyNode<TreeViewNode>;
    const renderWithSpacing = (treeNodeSpacing: [number, number]) => (
      <TreeDimensionsContext.Provider
        value={{
          width: 800,
          height: 600,
          nodeRadius: 12,
          nodeRectSize: 24,
          treeRowSpacing: treeNodeSpacing[0],
          treeColumnSpacing: treeNodeSpacing[1],
          treeNodeSpacing,
          fontSize: 10,
        }}
      >
        <TreeContainer root={root} />
      </TreeDimensionsContext.Provider>
    );

    const { rerender } = render(renderWithSpacing([40, 120]));

    expect(visxTreeMock).toHaveBeenLastCalledWith(
      expect.objectContaining({
        nodeSize: [40, 120],
      })
    );
    expect(treeContentsMock).toHaveBeenLastCalledWith(
      expect.objectContaining({
        layoutKey: '40|120',
      })
    );

    rerender(renderWithSpacing([60, 180]));

    expect(visxTreeMock).toHaveBeenLastCalledWith(
      expect.objectContaining({
        nodeSize: [60, 180],
      })
    );
    expect(treeContentsMock).toHaveBeenLastCalledWith(
      expect.objectContaining({
        layoutKey: '60|180',
      })
    );
  });
});
