import { act, render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { installResizeObserver } from '@/test/resizeObserver';
import { useBoardSize } from './useBoardSize';

let observer: ReturnType<typeof installResizeObserver>;
let width = 101;

function BoardSize() {
  const { ref, boardSize } = useBoardSize();

  return <div ref={ref} data-testid="board" data-size={boardSize} />;
}

beforeEach(() => {
  observer = installResizeObserver();
  width = 101;
  vi.stubGlobal('devicePixelRatio', 1);
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(() => width);
});

it('aligns the initial size to the chess grid and responds to observer measurements', () => {
  render(<BoardSize />);

  const board = screen.getByTestId('board');

  expect(board).toHaveAttribute('data-size', '96');

  for (const [next, expected] of [
    [80, 80],
    [95, 88],
  ]) {
    width = next;
    act(() => observer.resize(board, new DOMRect(0, 0, width, width)));
    expect(board).toHaveAttribute('data-size', String(expected));
  }
});

it.each([
  [2.5, 95, 80],
  [1.1, 151, 144],
])(
  'balances device-pixel alignment against excess shrinking at DPR %s',
  (dpr, available, expected) => {
    vi.stubGlobal('devicePixelRatio', dpr);
    width = available;
    render(<BoardSize />);
    expect(screen.getByTestId('board')).toHaveAttribute('data-size', String(expected));
    expect(expected % 8).toBe(0);

    if (dpr === 2.5) {
      expect(((expected / 8) * dpr) % 1).toBe(0);
    }
  },
);

it('disconnects its observer on unmount', () => {
  const { unmount } = render(<BoardSize />);

  expect(observer.observedElements).toEqual([screen.getByTestId('board')]);

  unmount();
  expect(observer.observedElements).toEqual([]);
});
