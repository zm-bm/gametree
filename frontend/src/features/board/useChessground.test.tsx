import { useChessgroundConfig } from '@/features/board/useChessground';
import { exploration } from '@/features/exploration/model';
import { selectCurrentFen } from '@/features/exploration/selectors';
import { workspace } from '@/features/workspace/model';
import { engine } from '@/features/engine/model';
import { PROMOTION_ROUTE, routeFixture } from '@/test/chessFixtures';
import { renderWithProviders, setupTestStore } from '@/test/renderWithProviders';
import { act } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { DEFAULT_POSITION } from 'chess.js';

function ConfigProbe({ run }: { run: (config: ReturnType<typeof useChessgroundConfig>) => void }) {
  run(useChessgroundConfig());

  return null;
}

it('disables board animation for reduced motion and follows preference changes', () => {
  let reduced = true;
  const listeners = new Set<() => void>();

  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query) =>
      ({
        get matches() {
          return query === '(prefers-reduced-motion: reduce)' && reduced;
        },
        media: query,
        addEventListener: (_: string, listener: () => void) => listeners.add(listener),
        removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
      }) as unknown as MediaQueryList,
  );

  let config!: ReturnType<typeof useChessgroundConfig>;

  renderWithProviders(
    <ConfigProbe
      run={(value) => {
        config = value;
      }}
    />,
  );

  expect(config.animation?.enabled).toBe(false);

  act(() => {
    reduced = false;
    listeners.forEach((listener) => listener());
  });
  expect(config.animation?.enabled).toBe(true);

  act(() => {
    reduced = true;
    listeners.forEach((listener) => listener());
  });
  expect(config.animation?.enabled).toBe(false);
});

it('previews a route without changing the selected position and restores it on invalidation', () => {
  const fixture = routeFixture(['e4', 'e5']);
  const store = setupTestStore({
    exploration: { ...fixture, currentId: 'e2e4', hoverId: fixture.currentId },
  });
  let config!: ReturnType<typeof useChessgroundConfig>;

  renderWithProviders(
    <ConfigProbe
      run={(value) => {
        config = value;
      }}
    />,
    { store },
  );

  expect(config.fen).toBe(fixture.nodes[fixture.currentId].move?.after);
  expect(selectCurrentFen(store.getState())).toBe(fixture.nodes.e2e4.move?.after);
  expect(config.drawable?.autoShapes).toEqual([]);
  expect(config.movable?.dests?.size).toBe(0);

  act(() => {
    store.dispatch(exploration.actions.setHover(null));
  });

  expect(config.fen).toBe(selectCurrentFen(store.getState()));
  expect(config.turnColor).toBe('black');
  expect(config.movable?.dests?.get('e7')).toContain('e5');
});

it('previews the starting position even though it has no move', () => {
  const store = setupTestStore({ exploration: { ...routeFixture(['e4']), hoverId: '' } });
  let config!: ReturnType<typeof useChessgroundConfig>;

  renderWithProviders(
    <ConfigProbe
      run={(value) => {
        config = value;
      }}
    />,
    { store },
  );

  expect(config.fen).toBe(DEFAULT_POSITION);
  expect(config.lastMove).toEqual([]);
  expect(store.getState().exploration.currentId).toBe('e2e4');
});

it('derives an unrecorded engine continuation and restores the selected position when opening a tool', () => {
  const fixture = routeFixture(['e4']);
  const id = 'e2e4,c7c5,g1f3';
  const store = setupTestStore({ exploration: { ...fixture, hoverId: id } });
  let config!: ReturnType<typeof useChessgroundConfig>;

  renderWithProviders(
    <ConfigProbe
      run={(value) => {
        config = value;
      }}
    />,
    { store },
  );

  expect(config.fen).not.toBe(selectCurrentFen(store.getState()));
  expect(store.getState().exploration.nodes[id]).toBeUndefined();

  act(() => {
    store.dispatch(workspace.actions.toggleTheory());
  });

  expect(config.fen).toBe(selectCurrentFen(store.getState()));
});

it('keeps White perspective while committing legal moves for both colors', () => {
  const store = setupTestStore();
  let config!: ReturnType<typeof useChessgroundConfig>;

  renderWithProviders(
    <ConfigProbe
      run={(value) => {
        config = value;
      }}
    />,
    { store },
  );

  expect(config.orientation).toBe('white');
  expect(config.movable?.dests?.get('e2')).toContain('e4');

  act(() => {
    config.events?.move?.('e2', 'e4');
  });

  expect(store.getState().exploration.currentId).toBe('e2e4');
  expect(config.fen).toBe(store.getState().exploration.nodes.e2e4.move?.after);
  expect(config.orientation).toBe('white');
  expect(config.turnColor).toBe('black');
  expect(config.movable?.dests?.get('e7')).toContain('e5');

  act(() => {
    config.events?.move?.('e7', 'e5');
  });

  expect(store.getState().exploration.currentId).toBe('e2e4,e7e5');
  expect(config.orientation).toBe('white');
});

it('defers promotion selection instead of committing the provisional move', () => {
  const fixture = routeFixture(PROMOTION_ROUTE);
  const store = setupTestStore({ exploration: fixture });
  let config!: ReturnType<typeof useChessgroundConfig>;

  renderWithProviders(
    <ConfigProbe
      run={(value) => {
        config = value;
      }}
    />,
    { store },
  );

  act(() => {
    config.events?.move?.('b7', 'a8');
  });

  expect(store.getState().exploration.currentId).toBe(fixture.currentId);
  expect(store.getState().workspace.boardPromotionTarget).toEqual(['b7', 'a8']);
  expect(config.fen).toBe(selectCurrentFen(store.getState()));
  expect(config.movable?.dests?.size).toBe(0);

  act(() => {
    store.dispatch(workspace.actions.setPromotionTarget(null));
  });

  expect(config.movable?.dests?.get('b7')).toContain('a8');
});

it('shows only current visible analysis hints, retains paused hints, and suppresses stale output on error', () => {
  const store = setupTestStore();
  let config!: ReturnType<typeof useChessgroundConfig>;

  renderWithProviders(
    <ConfigProbe
      run={(value) => {
        config = value;
      }}
    />,
    { store },
  );

  const report = () => {
    const request = store.getState().engine.request!;

    store.dispatch(
      engine.actions.reportOutput({
        requestId: request.id,
        fen: request.fen,
        line: 'info depth 12 score cp 40 pv e2e4',
      }),
    );
  };

  act(() => {
    store.dispatch(workspace.actions.toggleEngine());
    report();
  });

  expect(config.drawable?.autoShapes).toEqual([{ orig: 'e2', dest: 'e4', brush: 'blue' }]);

  act(() => {
    store.dispatch(engine.actions.setPaused(true));
  });

  expect(config.drawable?.autoShapes).toHaveLength(1);

  act(() => {
    store.dispatch(workspace.actions.toggleEngine());
  });

  expect(store.getState().engine.output).not.toBeNull();
  expect(config.drawable?.autoShapes).toEqual([]);

  act(() => {
    store.dispatch(workspace.actions.toggleEngine());
  });

  expect(config.drawable?.autoShapes).toEqual([]);

  act(() => {
    report();
    store.dispatch(engine.actions.reportError('Worker failed'));
  });

  expect(config.drawable?.autoShapes).toEqual([]);
});
