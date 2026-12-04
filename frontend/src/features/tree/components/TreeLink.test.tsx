import { act, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { SourceStats } from '@/features/exploration/types';
import { TreeLink } from '@/features/tree/components/TreeLink';
import { exploration } from '@/features/exploration/model';
import { toggleBranchFold } from '@/features/exploration/folding';
import { createTestLayoutNode } from '@/test/treeFixtures';
import { createTestNodeStats, createTestTreeStoreNode } from '@/test/explorationFixtures';
import { createTestMove } from '@/test/chessFixtures';
import { renderTreeViewWithContexts } from '@/test/renderTree';

// Synthetic geometry fixture: notation varies to exercise edge attachment bounds.
function renderLink(
  stats: SourceStats,
  san = 'e4',
  parent = { white: 40, draws: 20, black: 40, total: 100 },
) {
  const link = {
    source: createTestLayoutNode({ childIds: ['e2e4'] }),
    target: createTestLayoutNode({ id: 'e2e4', x: 120, y: 50, parentId: '' }),
  };
  const nodes = {
    '': createTestTreeStoreNode({
      positionStats: createTestNodeStats({ otb: parent }),
      children: ['e2e4'],
    }),
    e2e4: createTestTreeStoreNode({
      id: 'e2e4',
      move: createTestMove({ san }),
      edgeStats: createTestNodeStats({ otb: stats }),
      childrenLoaded: false,
    }),
  };

  return renderTreeViewWithContexts(
    <svg>
      <TreeLink link={link} scale={1} />
    </svg>,
    { preloadedState: { exploration: { nodes, currentId: 'e2e4' } } },
  );
}

describe('TreeLink outcome encoding', () => {
  it('shows a rare move narrowing White’s lead with a thin pink stroke and a selected-route outline', () => {
    const { container } = renderLink({ white: 4, draws: 3, black: 3, total: 10 }, 'e4', {
      white: 4500,
      draws: 3000,
      black: 2500,
      total: 10000,
    });
    const edge = container.querySelector('[data-outcome]')!;
    const width = Number(edge.getAttribute('stroke-width'));
    expect(width).toBeGreaterThan(2);
    expect(width).toBeLessThan(2.2);
    expect(edge.getAttribute('stroke')).toContain('var(--gt-tree-balance-black)');
    const outline = container.querySelector('path')!;
    expect(outline.getAttribute('stroke')).toBe('var(--gt-selected-line)');
    expect(Number(outline.getAttribute('stroke-width'))).toBeCloseTo(width + 3);
  });

  it.each([
    [1, 2.717],
    [8, 5.072],
    [50, 13.08],
    [150, 20],
  ])('gives a %i%% move a bounded frequency width', (total, expectedWidth) => {
    const { container } = renderLink({ white: total, draws: 0, black: 0, total });
    const edge = container.querySelector('[data-outcome]')!;
    expect(Number(edge.getAttribute('stroke-width'))).toBeCloseTo(expectedWidth, 2);
  });

  it('attaches to the long promotion label at its actual boundary', () => {
    const { container } = renderLink({ white: 100, draws: 0, black: 0, total: 100 }, 'gxh8=Q+');
    expect(container.querySelector('path')?.getAttribute('d')).toMatch(/^M33,0 C.* 79,50$/);
  });

  it('keeps incoming edges fixed as a target gains children, folds, and becomes a filtered tip', () => {
    const stats = { white: 40, draws: 30, black: 30, total: 100 };
    const { container, store } = renderLink(stats);

    const path = () => container.querySelector('path')!.getAttribute('d');
    const before = path();
    expect(before).toMatch(/ 94,50$/);
    const change = () => container.querySelector('[data-outcome]')?.getAttribute('data-outcome');
    expect(change()).toBe('10');

    act(() =>
      store.dispatch(
        exploration.actions.addNodes({
          nodeId: 'e2e4',
          openingData: {
            play: ['e2e4'],
            ...createTestNodeStats({ otb: { white: 30, draws: 30, black: 40, total: 100 } }),
            moves: [{ uci: 'e7e5', total: 100, ...createTestNodeStats({ otb: stats }) }],
          },
        }),
      ),
    );

    expect(path()).toBe(before);
    expect(change()).toBe('10');

    act(() => {
      store.dispatch(toggleBranchFold('e2e4'));
      store.dispatch(exploration.actions.setTreeMinFrequencyPct(101));
    });

    expect(path()).toBe(before);

    act(() => store.dispatch(toggleBranchFold('e2e4')));
    expect(path()).toBe(before);
  });

  it('keeps a recorded edge with zero change solid and neutral', () => {
    const { container } = renderLink({ white: 0, draws: 100, black: 0, total: 100 });

    expect(container.querySelectorAll('[data-outcome]')).toHaveLength(1);
    expect(container.querySelector('[data-outcome]')).toHaveAttribute(
      'stroke',
      'var(--gt-tree-balance-neutral)',
    );
    expect(container.querySelector('path')).not.toHaveAttribute('stroke-dasharray');
  });

  it('uses a dashed outline without fabricated outcomes when no data is recorded', () => {
    const { container } = renderLink({ white: 0, draws: 0, black: 0, total: 0 });

    expect(container.querySelectorAll('[data-outcome]')).toHaveLength(0);
    expect(container.querySelector('path')).toHaveAttribute('stroke-dasharray');
    expect(container.querySelector('path')?.getAttribute('d')).not.toContain('NaN');
  });
});

it('previews the destination, bridges short departures, and ignores drag crossings', () => {
  vi.useFakeTimers();

  const { container, store, unmount } = renderLink({ white: 50, draws: 20, black: 30, total: 100 });
  const hit = container.querySelector('[data-edge-hover]')!;

  fireEvent.mouseEnter(hit, { buttons: 1 });
  act(() => vi.runOnlyPendingTimers());
  expect(store.getState().exploration.hoverId).toBeNull();

  fireEvent.mouseLeave(hit);
  fireEvent.mouseEnter(hit, { buttons: 0 });
  act(() => vi.advanceTimersByTime(139));
  expect(store.getState().exploration.hoverId).toBeNull();

  act(() => vi.advanceTimersByTime(1));
  expect(store.getState().exploration.hoverId).toBe('e2e4');

  fireEvent.mouseLeave(hit);
  act(() => vi.advanceTimersByTime(200));
  expect(store.getState().exploration.hoverId).toBe('e2e4');

  fireEvent.mouseEnter(hit);
  act(() => vi.advanceTimersByTime(300));
  expect(store.getState().exploration.hoverId).toBe('e2e4');

  fireEvent.mouseLeave(hit);
  act(() => vi.advanceTimersByTime(250));
  expect(store.getState().exploration.hoverId).toBeNull();

  fireEvent.mouseEnter(hit);
  unmount();
  act(() => vi.runOnlyPendingTimers());
  expect(store.getState().exploration.hoverId).toBeNull();
});
