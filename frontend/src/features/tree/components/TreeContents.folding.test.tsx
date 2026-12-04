import { useAppSelector } from '@/app/hooks';
import { exploration } from '@/features/exploration/model';
import { navigateToId } from '@/features/exploration/navigation';
import { toggleBranchFold } from '@/features/exploration/folding';
import { TreeContents } from './TreeContents';
import { TreeMinimap } from './Overlays/TreeMinimap';
import { selectTreeLayout } from '@/features/tree/selectors';
import { routeFixture } from '@/test/chessFixtures';
import {
  createTestLayoutNode,
  createTestTreeLayout,
  createTestTransformMatrix,
} from '@/test/treeFixtures';
import { renderTreeViewWithContexts } from '@/test/renderTree';
import { act, fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

function Tree() {
  const layout = useAppSelector(selectTreeLayout)!;

  return (
    <>
      <svg>
        <TreeContents layout={layout} />
      </svg>
      <TreeMinimap layout={layout} onPan={() => {}} />
    </>
  );
}

function renderTree() {
  localStorage.setItem('gtMinimapCollapsed', '0');

  const { nodes } = routeFixture(['e4', 'e5', 'Nf3']);

  return renderTreeViewWithContexts(<Tree />, {
    preloadedState: {
      exploration: {
        nodes,
        explored: Object.fromEntries(Object.keys(nodes).map((id) => [id, true])),
      },
    },
    zoomOverrides: { transformMatrix: createTestTransformMatrix(1, 100, 100) },
  });
}

describe('branch disclosures', () => {
  it('pins a disclosure owner through culling without recentering or stealing focus', () => {
    const { nodes } = routeFixture(['e4', 'e5']);
    const root = createTestLayoutNode({ x: 100, y: 100, childIds: ['e2e4'] });
    const branch = createTestLayoutNode({
      id: 'e2e4',
      parentId: '',
      x: 220,
      y: 100,
      childIds: ['e2e4,e7e5'],
    });
    const child = createTestLayoutNode({ id: 'e2e4,e7e5', parentId: 'e2e4', x: 340, y: 100 });
    const reveal = vi.fn();
    const { rerender } = renderTreeViewWithContexts(
      <svg>
        <TreeContents
          layout={createTestTreeLayout([root, branch, child])}
          onRevealCurrent={reveal}
        />
      </svg>,
      {
        preloadedState: { exploration: { nodes, explored: { '': true, e2e4: true } } },
        zoomOverrides: { transformMatrix: createTestTransformMatrix(1) },
      },
    );
    const control = screen.getByRole('button', { name: 'Fold continuations after e4' });

    act(() => control.focus());
    rerender(
      <svg>
        <TreeContents
          layout={createTestTreeLayout([root, { ...branch, x: -2000 }, child])}
          onRevealCurrent={reveal}
        />
      </svg>,
    );
    expect(control).toHaveFocus();
    expect(control).toBeInTheDocument();
    expect(reveal).not.toHaveBeenCalled();
  });

  it('folds without selecting or starting a pan and restores nested structure through the shared map', () => {
    const { store, container } = renderTree();

    const mapBranches = () =>
      screen.getByTestId('minimap-svg').querySelector('path')!.getAttribute('d')?.match(/M/g)
        ?.length ?? 0;

    const fold = screen.getByRole('button', { name: 'Fold continuations after e4' });
    const nodes = store.getState().exploration.nodes;
    const targetBefore = container.querySelector('.gt-tree-node[data-id="e2e4"] > rect')!.outerHTML;
    const pan = vi.fn();

    container.querySelector('svg')!.addEventListener('mousedown', pan);
    fireEvent.pointerDown(fold);
    fireEvent.mouseDown(fold);
    fireEvent.click(fold);
    expect(pan).not.toHaveBeenCalled();
    expect(store.getState().exploration.currentId).toBe('');
    expect(store.getState().exploration.nodes).toBe(nodes);
    expect(screen.queryByRole('button', { name: 'Explore e5' })).not.toBeInTheDocument();
    expect(mapBranches()).toBe(1);

    const unfold = screen.getByRole('button', { name: 'Unfold continuations after e4' });

    expect(unfold).toHaveFocus();
    expect(unfold).toHaveAttribute('aria-expanded', 'false');
    expect(container.querySelector('.gt-tree-node[data-id="e2e4"] > rect')!.outerHTML).toBe(
      targetBefore,
    );

    fireEvent.keyDown(unfold, { key: 'Enter' });
    expect(screen.getByRole('button', { name: 'Explore e5' })).toBeInTheDocument();
    expect(mapBranches()).toBe(3);
    expect(screen.getByRole('button', { name: 'Fold continuations after e4' })).toHaveFocus();
  });

  it('protects ancestors and exposes only the current visible disclosure to Tab', () => {
    const { store } = renderTree();

    expect(
      screen.getByRole('button', { name: 'Fold continuations after starting position' }),
    ).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('button', { name: 'Fold continuations after e4' })).toHaveAttribute(
      'tabindex',
      '-1',
    );

    act(() => store.dispatch(navigateToId('e2e4')));
    expect(
      screen.queryByRole('button', { name: 'Fold continuations after starting position' }),
    ).not.toBeInTheDocument();

    const fold = screen.getByRole('button', { name: 'Fold continuations after e4' });

    expect(fold).toHaveAttribute('tabindex', '0');

    fireEvent.keyDown(fold, { key: ' ' });
    expect(screen.getByRole('button', { name: 'Unfold continuations after e4' })).toHaveAttribute(
      'tabindex',
      '0',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Explore e4' }));
    expect(store.getState().exploration.foldedBranchIds.e2e4).toBe(true);
  });

  it('keeps folded state distinct from availability and allows reopening after filters hide all children', () => {
    const { nodes } = routeFixture(['e4', 'e5']);
    const { store, container } = renderTreeViewWithContexts(<Tree />, {
      preloadedState: {
        exploration: {
          nodes,
          currentId: 'e2e4',
          explored: { '': true, e2e4: true },
        },
      },
    });

    act(() => store.dispatch(toggleBranchFold('e2e4')));

    const node = container.querySelector('.gt-tree-node[data-id="e2e4"]')!;

    expect(node).not.toHaveAttribute('data-continuation');
    expect(node).toHaveAttribute('aria-expanded', 'false');
    expect(
      screen.getByRole('button', { name: 'Unfold continuations after e4' }),
    ).toBeInTheDocument();

    act(() => store.dispatch(exploration.actions.setTreeMinFrequencyPct(101)));

    const control = screen.getByRole('button', { name: 'Unfold continuations after e4' });

    act(() => control.focus());
    fireEvent.click(control);
    expect(store.getState().exploration.foldedBranchIds.e2e4).toBeUndefined();
    expect(screen.getByRole('button', { name: 'Explore e4' })).toHaveFocus();
    expect(
      screen.queryByRole('button', { name: 'Fold continuations after e4' }),
    ).not.toBeInTheDocument();
  });
});
