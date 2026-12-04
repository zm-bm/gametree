import { act, render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { installResizeObserver } from '@/test/resizeObserver';
import { useStableParentSize } from './useStableParentSize';

let observer: ReturnType<typeof installResizeObserver>;
let bounds: DOMRect;

function Canvas() {
  const { parentRef, width, height } = useStableParentSize();

  return <div ref={parentRef} data-testid="canvas" data-width={width} data-height={height} />;
}

beforeEach(() => {
  observer = installResizeObserver();
  bounds = new DOMRect(20, 10, 800, 500);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => bounds);
});

it('measures on mount and keeps the last usable size through zero observer measurements', () => {
  render(<Canvas />);

  const canvas = screen.getByTestId('canvas');

  expect(canvas).toHaveAttribute('data-width', '800');
  expect(canvas).toHaveAttribute('data-height', '500');

  bounds = new DOMRect();
  act(() => observer.resize(canvas, bounds));
  expect(canvas).toHaveAttribute('data-width', '800');
  expect(canvas).toHaveAttribute('data-height', '500');

  bounds = new DOMRect(0, 0, 640, 360);
  act(() => observer.resize(canvas, bounds));
  expect(canvas).toHaveAttribute('data-width', '640');
  expect(canvas).toHaveAttribute('data-height', '360');
});

it.each(['focus', 'pageshow', 'visibilitychange'])(
  'recovers a measurable canvas on %s without an observer delivery',
  (event) => {
    bounds = new DOMRect();
    render(<Canvas />);
    expect(screen.getByTestId('canvas')).toHaveAttribute('data-width', '0');

    bounds = new DOMRect(0, 0, 900, 600);
    act(() => (event === 'visibilitychange' ? document : window).dispatchEvent(new Event(event)));
    expect(screen.getByTestId('canvas')).toHaveAttribute('data-width', '900');
    expect(screen.getByTestId('canvas')).toHaveAttribute('data-height', '600');
  },
);

it('ignores hidden visibility changes and removes its observer and recovery listeners', () => {
  bounds = new DOMRect();

  const { unmount } = render(<Canvas />);

  const measure = vi.mocked(HTMLElement.prototype.getBoundingClientRect);

  measure.mockClear();
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
  act(() => document.dispatchEvent(new Event('visibilitychange')));
  expect(measure).not.toHaveBeenCalled();

  act(() => {
    window.dispatchEvent(new Event('focus'));
    window.dispatchEvent(new Event('pageshow'));
  });

  unmount();
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  measure.mockClear();

  act(() => {
    window.dispatchEvent(new Event('focus'));
    window.dispatchEvent(new Event('pageshow'));
  });

  expect(measure).not.toHaveBeenCalled();
  expect(observer.observedElements).toEqual([]);
});
