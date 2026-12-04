import { useEffect } from 'react';
import type { SafeAreaReservedRect } from '../lib/safeAreaCamera';
import { act, render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { installResizeObserver } from '@/test/resizeObserver';
import { useTreeControls } from './useTreeControls';

let observer: ReturnType<typeof installResizeObserver>;
let rightBounds: DOMRect;

function Controls({
  height = 500,
  onRectsChange,
}: {
  height?: number;
  onRectsChange?: (rects: SafeAreaReservedRect[]) => void;
}) {
  const { sceneRef, bottomLeftControlsRef, bottomRightControlsRef, safeAreaRects } =
    useTreeControls(900, height);

  useEffect(() => {
    onRectsChange?.(safeAreaRects);
  }, [onRectsChange, safeAreaRects]);

  return (
    <div ref={sceneRef} data-testid="scene">
      <div ref={bottomLeftControlsRef} data-testid="left" />
      <div ref={bottomRightControlsRef} data-testid="right" />
      <output>{JSON.stringify(safeAreaRects)}</output>
    </div>
  );
}

const flush = () => act(() => vi.advanceTimersByTime(50));
const rects = () => JSON.parse(screen.getByRole('status').textContent ?? '[]');

beforeEach(() => {
  vi.useFakeTimers();
  observer = installResizeObserver();
  rightBounds = new DOMRect(800, 400, 240, 160);

  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    if (this.dataset.testid === 'scene') {
      return new DOMRect(100, 50, 900, 500);
    }

    if (this.dataset.testid === 'left') {
      return new DOMRect(108, 450, 100, 92);
    }

    return rightBounds;
  });
});

it('measures independent clipped control rectangles and updates when the minimap collapses', () => {
  const { rerender } = render(<Controls />);

  flush();
  expect(rects()).toEqual([
    {
      left: 8,
      top: 400,
      right: 108,
      bottom: 492,
      margin: 16,
    },
    {
      left: 700,
      top: 350,
      right: 900,
      bottom: 500,
      margin: 16,
    },
  ]);

  rightBounds = new DOMRect();
  act(() => observer.resize(screen.getByTestId('right'), rightBounds));
  flush();
  expect(rects()).toHaveLength(1);

  rerender(<Controls height={200} />);
  flush();
  expect(rects()[0].margin).toBe(8);
});

it('keeps the rectangle reference stable until a measurement changes', () => {
  const onRectsChange = vi.fn();

  render(<Controls onRectsChange={onRectsChange} />);
  flush();

  const initial = onRectsChange.mock.lastCall![0];

  onRectsChange.mockClear();
  act(() => observer.resize(screen.getByTestId('right'), rightBounds));
  flush();
  expect(onRectsChange).not.toHaveBeenCalled();

  rightBounds = new DOMRect(800, 400, 180, 100);
  act(() => observer.resize(screen.getByTestId('right'), rightBounds));
  flush();
  expect(onRectsChange).toHaveBeenCalledOnce();
  expect(onRectsChange.mock.lastCall![0]).not.toBe(initial);
  expect(rects()[1]).toMatchObject({ right: 880, bottom: 450 });
});

it('disconnects its observers on unmount', () => {
  const { unmount } = render(<Controls />);

  expect(observer.observedElements).toHaveLength(3);

  unmount();
  expect(vi.getTimerCount()).toBe(0);

  const measure = vi.mocked(HTMLElement.prototype.getBoundingClientRect);

  measure.mockClear();
  act(() => window.dispatchEvent(new Event('resize')));
  flush();
  expect(measure).not.toHaveBeenCalled();
  expect(observer.observedElements).toEqual([]);
  expect(vi.getTimerCount()).toBe(0);
});
