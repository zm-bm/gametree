import { PROMOTION_ROUTE, routeFixture } from '@/test/chessFixtures';
import { selectCurrentFen } from '@/features/exploration/selectors';
import { TreeNode } from '@/features/tree/components/TreeNode/TreeNode';
import { getMoveFromPathId } from '@/shared/chess/path';
import { createTestLayoutNode } from '@/test/treeFixtures';
import { createTestTreeStoreNode } from '@/test/explorationFixtures';
import { renderTreeViewWithContexts } from '@/test/renderTree';
import { act, fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const move = getMoveFromPathId('e2e4')!;
const node = createTestLayoutNode({ id: 'e2e4' });

const options = {
  preloadedState: {
    exploration: {
      nodes: {
        '': createTestTreeStoreNode({ children: ['e2e4'] }),
        e2e4: createTestTreeStoreNode({ id: 'e2e4', move }),
      },
    },
  },
};

describe('TreeNode', () => {
  it('renders move notation with an interaction target that contains the node', () => {
    const { container } = renderTreeViewWithContexts(
      <svg>
        <TreeNode node={node} />
      </svg>,
      options,
    );
    const [target, box] = container.querySelectorAll('rect');

    expect(screen.getByText('e4')).toBeInTheDocument();
    expect(Number(target.getAttribute('width'))).toBeGreaterThanOrEqual(
      Number(box.getAttribute('width')),
    );
    expect(Number(target.getAttribute('height'))).toBeGreaterThanOrEqual(44);
    expect(Number(target.getAttribute('height'))).toBeGreaterThan(
      Number(box.getAttribute('height')),
    );
  });

  it('allows long promotion notation to expand the box without changing its height', () => {
    const short = renderTreeViewWithContexts(
      <svg>
        <TreeNode node={node} />
      </svg>,
      options,
    );
    const shortBox = short.container.querySelectorAll('rect')[1];
    const shortWidth = Number(shortBox.getAttribute('width'));
    const shortHeight = shortBox.getAttribute('height');
    short.unmount();

    const fixture = routeFixture([...PROMOTION_ROUTE, 'bxa8=N']);
    const long = createTestLayoutNode({ id: fixture.currentId });
    const { container } = renderTreeViewWithContexts(
      <svg>
        <TreeNode node={long} />
      </svg>,
      {
        preloadedState: { exploration: fixture },
      },
    );
    const box = container.querySelectorAll('rect')[1];

    expect(screen.getByText('bxa8=N')).toBeInTheDocument();
    expect(Number(box.getAttribute('width'))).toBeGreaterThan(shortWidth);
    expect(box).toHaveAttribute('height', shortHeight);

    const width = Number(box.getAttribute('width'));

    const mark = container.querySelector('[data-continuation-mark]')!;
    const markX = Number(mark.getAttribute('transform')!.match(/translate\(([^,]+)/)![1]);
    const targetWidth = Number(container.querySelector('rect')!.getAttribute('width'));

    expect(markX).toBeGreaterThan(width / 2);
    expect(markX).toBeLessThan(targetWidth / 2);
  });

  it('selects the move and keeps the board synchronized when clicked', () => {
    const { store } = renderTreeViewWithContexts(
      <svg>
        <TreeNode node={node} />
      </svg>,
      options,
    );
    const marker = screen.getByRole('button', { name: 'Explore e4' });

    fireEvent.click(marker);
    expect(store.getState().exploration.currentId).toBe('e2e4');
    expect(selectCurrentFen(store.getState())).toBe(move.after);
    expect(marker).toHaveAttribute('aria-current', 'step');
    expect(screen.getByText('e4')).toBeInTheDocument();
  });

  it('marks the selected route and updates it when switching branches', () => {
    const line = routeFixture(['e4', 'e5', 'Nf3']);
    const alternative = routeFixture(['d4']);
    const ids = ['', 'e2e4', 'e2e4,e7e5', 'e2e4,e7e5,g1f3', 'd2d4'];
    const { container } = renderTreeViewWithContexts(
      <svg>
        {ids.map((id) => (
          <TreeNode key={id} node={createTestLayoutNode({ id })} />
        ))}
      </svg>,
      {
        preloadedState: {
          exploration: {
            ...line,
            currentId: 'e2e4,e7e5',
            nodes: { ...alternative.nodes, ...line.nodes },
          },
        },
      },
    );
    const highlightedIds = () =>
      [...container.querySelectorAll('[data-on-route="true"]')].map((node) =>
        node.getAttribute('data-id'),
      );

    expect(highlightedIds()).toEqual(['', 'e2e4', 'e2e4,e7e5']);
    expect(screen.getByRole('button', { name: 'Explore e5' })).toHaveAttribute(
      'aria-current',
      'step',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Explore d4' }));
    expect(highlightedIds()).toEqual(['', 'd2d4']);
    expect(screen.getByRole('button', { name: 'Explore d4' })).toHaveAttribute(
      'aria-current',
      'step',
    );
    expect(screen.getByRole('button', { name: 'Explore e5' })).not.toHaveAttribute('aria-current');
  });

  it.each(['Enter', ' '])('supports %s keyboard activation', (key) => {
    const { store } = renderTreeViewWithContexts(
      <svg>
        <TreeNode node={node} />
      </svg>,
      options,
    );

    fireEvent.keyDown(screen.getByRole('button', { name: 'Explore e4' }), { key });
    expect(store.getState().exploration.currentId).toBe('e2e4');
  });
});

it('delays hover, bridges short gaps, and invalidates pending previews on selection and unmount', () => {
  vi.useFakeTimers();

  const { store, unmount } = renderTreeViewWithContexts(
    <svg>
      <TreeNode node={node} />
    </svg>,
    options,
  );
  const marker = screen.getByRole('button', { name: 'Explore e4' });

  fireEvent.mouseEnter(marker);
  act(() => vi.advanceTimersByTime(139));
  expect(store.getState().exploration.hoverId).toBeNull();

  act(() => vi.advanceTimersByTime(1));
  expect(store.getState().exploration.hoverId).toBe('e2e4');

  fireEvent.mouseLeave(marker);
  act(() => vi.advanceTimersByTime(249));
  expect(store.getState().exploration.hoverId).toBe('e2e4');

  act(() => vi.advanceTimersByTime(1));
  expect(store.getState().exploration.hoverId).toBeNull();

  fireEvent.mouseEnter(marker);
  fireEvent.click(marker);
  act(() => vi.runOnlyPendingTimers());
  expect(store.getState().exploration.currentId).toBe('e2e4');
  expect(store.getState().exploration.hoverId).toBeNull();

  fireEvent.mouseEnter(marker);
  unmount();
  act(() => vi.runOnlyPendingTimers());
  expect(store.getState().exploration.hoverId).toBeNull();
});
