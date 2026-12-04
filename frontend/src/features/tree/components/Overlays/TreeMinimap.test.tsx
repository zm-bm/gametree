import { TreeMinimap } from '@/features/tree/components/Overlays/TreeMinimap';
import { createTestTreeLayout } from '@/test/treeFixtures';
import { renderTreeViewWithContexts } from '@/test/renderTree';
import { act, fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

function pointer(map: Element, type: string, x: number, y: number, pointerId = 1) {
  const event = new MouseEvent(type, { bubbles: true, button: 0, clientX: x, clientY: y });

  Object.defineProperty(event, 'pointerId', { value: pointerId });
  fireEvent(map, event);
}

function measureMap() {
  const map = screen.getByTestId('minimap-svg');

  Object.assign(map, {
    getScreenCTM: () => ({ inverse: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) }),
    setPointerCapture: vi.fn(),
    hasPointerCapture: () => true,
    releasePointerCapture: vi.fn(),
  });

  return map;
}

describe('exploration minimap', () => {
  beforeEach(() => localStorage.removeItem('gtMinimapCollapsed'));

  it('focuses and preserves the viewport grab offset while dragging directly', () => {
    const onPan = vi.fn();

    renderTreeViewWithContexts(<TreeMinimap layout={createTestTreeLayout()} onPan={onPan} />);

    const map = measureMap();
    const scale = Number(
      /matrix\(([^ ]+)/.exec(map.querySelector('g')!.getAttribute('transform')!)![1],
    );

    pointer(map, 'pointerdown', 120, Number(map.getAttribute('height')) / 2 + 12);
    expect(map).toHaveFocus();
    expect(onPan).toHaveBeenCalledExactlyOnceWith({ x: 225, y: 125 });

    pointer(map, 'pointermove', 130, Number(map.getAttribute('height')) / 2 + 24);
    expect(onPan.mock.lastCall![0].x).toBeCloseTo(225 + 10 / scale);
    expect(onPan.mock.lastCall![0].y).toBeCloseTo(125 + 12 / scale);
  });

  it.each(['pointerup', 'pointercancel', 'lostpointercapture'])(
    'ends a gesture on %s and ignores competing pointers',
    (ending) => {
      const onPan = vi.fn();

      renderTreeViewWithContexts(<TreeMinimap layout={createTestTreeLayout()} onPan={onPan} />);

      const map = measureMap();

      pointer(map, 'pointerdown', 80, 30); // Outside the viewport: recenter first.
      expect(onPan).toHaveBeenCalledOnce();

      pointer(map, 'pointermove', 130, 82, 2);
      pointer(map, 'pointerup', 130, 82, 2);
      expect(onPan).toHaveBeenCalledTimes(1);

      pointer(map, 'pointermove', 90, 40);
      expect(onPan).toHaveBeenCalledTimes(2);

      pointer(map, ending, 90, 40);
      pointer(map, 'pointermove', 100, 50);
      expect(onPan).toHaveBeenCalledTimes(2);
    },
  );

  it('ends a drag when layout changes beneath the pointer', () => {
    const onPan = vi.fn();
    const { rerender } = renderTreeViewWithContexts(
      <TreeMinimap layout={createTestTreeLayout()} onPan={onPan} />,
    );
    const map = measureMap();

    pointer(map, 'pointerdown', 120, Number(map.getAttribute('height')) / 2 + 12);
    expect(onPan).toHaveBeenCalledOnce();

    rerender(<TreeMinimap layout={createTestTreeLayout()} onPan={onPan} />);
    pointer(map, 'pointermove', 130, Number(map.getAttribute('height')) / 2 + 24);
    expect(onPan).toHaveBeenCalledOnce();
  });

  it('unmounts map geometry when collapsed and remembers the choice', () => {
    const root = createTestTreeLayout();

    renderTreeViewWithContexts(<TreeMinimap layout={root} onPan={vi.fn()} />);
    expect(screen.getByTestId('minimap-svg')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Exploration map' }));
    expect(screen.queryByTestId('minimap-svg')).not.toBeInTheDocument();
    expect(localStorage.getItem('gtMinimapCollapsed')).toBe('1');
  });

  it('pans with the keyboard without selecting a position', () => {
    const onPan = vi.fn();
    const { store } = renderTreeViewWithContexts(
      <TreeMinimap layout={createTestTreeLayout()} onPan={onPan} />,
    );

    fireEvent.keyDown(screen.getByTestId('minimap-svg'), { key: 'ArrowRight' });
    expect(onPan).toHaveBeenCalledWith({ x: 337.5, y: 125 });
    expect(store.getState().exploration.currentId).toBe('');
  });

  it('temporarily removes an expanded map when space is constrained without changing its preference', () => {
    localStorage.setItem('gtMinimapCollapsed', '0');

    const { rerender } = renderTreeViewWithContexts(
      <TreeMinimap compact layout={createTestTreeLayout()} onPan={vi.fn()} />,
    );

    expect(screen.queryByRole('button', { name: 'Exploration map' })).not.toBeInTheDocument();
    expect(screen.queryByTestId('minimap-svg')).not.toBeInTheDocument();
    expect(localStorage.getItem('gtMinimapCollapsed')).toBe('0');

    rerender(<TreeMinimap layout={createTestTreeLayout()} onPan={vi.fn()} />);
    expect(screen.getByTestId('minimap-svg')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Exploration map' })).toBeEnabled();
  });

  it('hands focused map UI back to the controls when compact mode removes it', () => {
    const restore = vi.fn();
    const { rerender } = renderTreeViewWithContexts(
      <TreeMinimap
        layout={createTestTreeLayout()}
        onPan={vi.fn()}

        onCompactFocus={restore}
      />,
    );

    act(() => screen.getByTestId('minimap-svg').focus());
    rerender(
      <TreeMinimap
        compact
        layout={createTestTreeLayout()}
        onPan={vi.fn()}

        onCompactFocus={restore}
      />,
    );
    expect(restore).toHaveBeenCalledOnce();
  });

  it('keeps runtime preferences across compact mode when storage cannot be written', () => {
    const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Storage blocked');
    });

    const { rerender } = renderTreeViewWithContexts(
      <TreeMinimap layout={createTestTreeLayout()} onPan={vi.fn()} />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Exploration map' }));
    rerender(<TreeMinimap compact layout={createTestTreeLayout()} onPan={vi.fn()} />);
    rerender(<TreeMinimap layout={createTestTreeLayout()} onPan={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Exploration map' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    expect(screen.queryByTestId('minimap-svg')).not.toBeInTheDocument();

    write.mockRestore();
  });
});
