import { positionSelected } from '@/features/exploration/events';
import { TreeContents } from '@/features/tree/components/TreeContents';
import { getMoveFromPathId } from '@/shared/chess/path';
import { createTestLayoutNode, createTestTreeLayout } from '@/test/treeFixtures';
import { createTestTreeStoreNode } from '@/test/explorationFixtures';
import { renderTreeViewWithContexts } from '@/test/renderTree';
import { act, fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

function fixture() {
  const root = createTestLayoutNode({ x: 100, y: 100, childIds: ['e2e4'] });
  const child = createTestLayoutNode({ id: 'e2e4', parentId: '', x: 220, y: 100 });
  const options = {
    preloadedState: {
      exploration: {
        nodes: {
          '': createTestTreeStoreNode({ children: ['e2e4'] }),
          e2e4: createTestTreeStoreNode({ id: 'e2e4', move: getMoveFromPathId('e2e4') }),
        },
      },
    },
    zoomOverrides: {
      transformMatrix: { scaleX: 1, scaleY: 1, translateX: 0, translateY: 0, skewX: 0, skewY: 0 },
    },
  };

  return { root, child, options };
}

describe('tree keyboard focus', () => {
  it('uses a single node tab stop and transfers focus only when the tree owns it', () => {
    const { root, child, options } = fixture();
    const layout = createTestTreeLayout([root, child]);
    const { store } = renderTreeViewWithContexts(
      <svg>
        <TreeContents layout={layout} />
      </svg>,
      options,
    );
    const start = screen.getByRole('button', { name: 'Explore starting position' });
    const move = screen.getByRole('button', { name: 'Explore e4' });

    expect(start).toHaveAttribute('tabindex', '0');
    expect(move).toHaveAttribute('tabindex', '-1');

    act(() => {
      store.dispatch(positionSelected({ id: 'e2e4' }));
    });

    expect(move).not.toHaveFocus();

    act(() => {
      move.focus();
      fireEvent.keyDown(move, { key: 'ArrowLeft' });
      store.dispatch(positionSelected({ id: '' }));
    });

    expect(start).toHaveFocus();
    expect(move).toHaveAttribute('tabindex', '-1');
  });

  it('does not follow non-keyboard navigation while a tree node happens to retain focus', () => {
    const { root, child, options } = fixture();
    const { store } = renderTreeViewWithContexts(
      <svg>
        <TreeContents layout={createTestTreeLayout([root, child])} />
      </svg>,
      options,
    );
    const start = screen.getByRole('button', { name: 'Explore starting position' });

    act(() => {
      start.focus();
      store.dispatch(positionSelected({ id: 'e2e4' }));
    });

    expect(start).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Explore e4' })).not.toHaveFocus();
  });

  it('excludes clipped and covered current nodes from tab order and exposes a stable entry point', () => {
    const { root, child, options } = fixture();
    const reveal = vi.fn();
    const { rerender } = renderTreeViewWithContexts(
      <svg>
        <TreeContents
          layout={createTestTreeLayout([root, child])}
          reservedRects={[{ left: 50, top: 50, right: 150, bottom: 150 }]}
          onRevealCurrent={reveal}
        />
      </svg>,
      options,
    );
    const entry = screen.getByRole('group', { name: 'Chess tree navigation' });

    expect(entry).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('button', { name: 'Explore starting position' })).toHaveAttribute(
      'tabindex',
      '-1',
    );

    act(() => {
      entry.focus();
    });

    expect(reveal).toHaveBeenCalledOnce();

    // Culling must preserve the active element during a manual pan, without requesting another reveal.
    rerender(
      <svg>
        <TreeContents
          layout={createTestTreeLayout([{ ...root, x: -2000 }, child])}
          onRevealCurrent={reveal}
        />
      </svg>,
    );
    expect(entry).toHaveFocus();
    expect(reveal).toHaveBeenCalledOnce();

    fireEvent.blur(entry, { relatedTarget: document.body });
  });

  it('keeps a focused node mounted when a manual pan puts it outside overscan', () => {
    const { root, child, options } = fixture();
    const reveal = vi.fn();
    const { rerender } = renderTreeViewWithContexts(
      <svg>
        <TreeContents layout={createTestTreeLayout([root, child])} onRevealCurrent={reveal} />
      </svg>,
      options,
    );
    const start = screen.getByRole('button', { name: 'Explore starting position' });

    act(() => {
      start.focus();
    });

    rerender(
      <svg>
        <TreeContents
          layout={createTestTreeLayout([{ ...root, x: -2000 }, child])}
          onRevealCurrent={reveal}
        />
      </svg>,
    );
    expect(start).toHaveFocus();
    expect(start).toHaveAttribute('tabindex', '-1');
    expect(reveal).not.toHaveBeenCalled();
  });
});
