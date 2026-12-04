import { positionSelected } from '@/features/exploration/events';
import { exploration } from '@/features/exploration/model';
import { TREE_METRICS } from '@/features/tree/lib/treeMetrics';
import { selectCurrentLayoutNode } from '@/features/tree/selectors';
import { routeFixture } from '@/test/chessFixtures';
import { openingTotals } from '@/test/openingFixtures';
import { renderWithProviders } from '@/test/renderWithProviders';
import { createTestTransformMatrix, projectTreePoint } from '@/test/treeFixtures';
import { act } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { useTreeNavigation } from './useTreeNavigation';

function renderCamera(moves = ['e4']) {
  const transformRef = { current: createTestTransformMatrix(1) };
  const zoom = { initialTransformMatrix: transformRef.current, setTransformMatrix: vi.fn() };
  let navigation!: ReturnType<typeof useTreeNavigation>;

  function Camera() {
    navigation = useTreeNavigation({ zoom, transformRef, width: 900, height: 500 });

    return null;
  }

  const view = renderWithProviders(<Camera />, {
    preloadedState: { exploration: { nodes: routeFixture(moves).nodes } },
  });

  return {
    ...view,
    transformRef,
    zoom,
    get navigation() {
      return navigation;
    },
  };
}

it('uses the current transform for rapid zoom presses and subsequent map input', () => {
  const camera = renderCamera();
  act(() => {
    camera.navigation.handleZoom('in');
    camera.navigation.handleZoom('in');
    camera.navigation.handleZoom('in');
    camera.navigation.panTo({ x: 1000, y: 2000 });
  });
  const pose = camera.transformRef.current;
  expect(pose.scaleX).toBeCloseTo(1.3 ** 3);
  expect(1000 * pose.scaleX + pose.translateX).toBeCloseTo(450);
  expect(2000 * pose.scaleY + pose.translateY).toBeCloseTo(250);
  expect(camera.zoom.setTransformMatrix).toHaveBeenLastCalledWith(pose);
});

it('pans from the displayed position on each selection and stays still during hover', () => {
  vi.useFakeTimers();
  const { store, transformRef, zoom } = renderCamera(['e4', 'e5']);
  const opening = transformRef.current;
  zoom.setTransformMatrix.mockClear();
  act(() => {
    store.dispatch(exploration.actions.setHover('e2e4'));
    vi.advanceTimersByTime(200);
  });
  expect(zoom.setTransformMatrix).not.toHaveBeenCalled();
  act(() => {
    store.dispatch(positionSelected({ id: 'e2e4' }));
  });
  act(() => vi.advanceTimersByTime(48));
  const first = transformRef.current;
  expect(first.translateX).toBeLessThan(opening.translateX);
  expect(first.translateX).toBeGreaterThan(opening.translateX - TREE_METRICS.columnSpacing);

  act(() => {
    store.dispatch(positionSelected({ id: 'e2e4,e7e5' }));
  });
  expect(transformRef.current).toEqual(first);
  act(() => vi.runAllTimers());
  expect(transformRef.current).toEqual({
    ...opening,
    translateX: opening.translateX - 2 * TREE_METRICS.columnSpacing,
  });
});

it('keeps the selected move on screen as replies rearrange the tree mid-pan', () => {
  vi.useFakeTimers();
  const { store, transformRef } = renderCamera([]);
  const loadMoves = (play: string[]) =>
    store.dispatch(
      exploration.actions.addNodes({ nodeId: play.join(','), openingData: openingTotals(play) }),
    );
  act(() => {
    loadMoves([]);
    loadMoves(['e2e4']);
    loadMoves(['d2d4']);
  });
  act(() => {
    store.dispatch(positionSelected({ id: 'g1f3' }));
  });
  act(() => vi.advanceTimersByTime(48));
  const node = () => selectCurrentLayoutNode(store.getState())!;
  const screen = () => projectTreePoint(transformRef.current, node());
  const before = screen();
  const oldRow = node().y;
  act(() => {
    loadMoves(['g1f3']);
  });
  expect(node().y).not.toBe(oldRow);
  expect(screen()).toEqual(before);
  act(() => vi.advanceTimersByTime(16));
  const next = screen();
  act(() => vi.runAllTimers());
  expect(next.x).toBeLessThan(before.x);
  expect(next.x).toBeGreaterThan(screen().x);
});

it('hands an unfinished pan to direct input and cancels pending work on unmount', () => {
  vi.useFakeTimers();
  const camera = renderCamera();
  const { transformRef, zoom } = camera;
  act(() => camera.navigation.panTo({ x: 800, y: 600 }));
  const start = transformRef.current;
  act(() => camera.navigation.centerCurrent());
  act(() => vi.advanceTimersByTime(48));
  const grabbed = transformRef.current;
  expect(grabbed.translateY).toBeGreaterThan(start.translateY);
  act(() => camera.navigation.interruptCamera());
  act(() => vi.advanceTimersByTime(200));
  expect(transformRef.current).toEqual(grabbed);

  act(() => camera.navigation.centerCurrent());
  camera.unmount();
  zoom.setTransformMatrix.mockClear();
  vi.advanceTimersByTime(200);
  expect(zoom.setTransformMatrix).not.toHaveBeenCalled();
});

it('lands at the destination when reduced motion is enabled during a pan', () => {
  vi.useFakeTimers();
  const media = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal('matchMedia', () => media);
  const camera = renderCamera();
  const centered = camera.transformRef.current;
  act(() => camera.navigation.panTo({ x: 800, y: 600 }));
  act(() => camera.navigation.centerCurrent());
  act(() => vi.advanceTimersByTime(48));
  expect(camera.transformRef.current).not.toEqual(centered);
  act(() => {
    media.matches = true;
    media.dispatchEvent(new Event('change'));
  });
  expect(camera.transformRef.current).toEqual(centered);
  act(() => vi.advanceTimersByTime(200));
  expect(camera.transformRef.current).toEqual(centered);
});
