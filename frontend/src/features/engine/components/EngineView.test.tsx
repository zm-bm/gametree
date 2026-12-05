import { act, fireEvent, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { engine } from '@/features/engine/model';
import { workspace } from '@/features/workspace/model';
import { renderWithProviders } from '@/test/renderWithProviders';
import { routeFixture } from '@/test/chessFixtures';
import EngineView from './EngineView';

it.each([false, true])(
  'keeps visibility separate from analysis, including zero and mate scores (compact=%s)',
  (compact) => {
    const { store } = renderWithProviders(<EngineView compact={compact} />, {
      preloadedState: { workspace: { engineOpen: true } },
    });

    expect(screen.getByRole('status')).toHaveTextContent('Analyzing');
    expect(screen.getByTestId('engine-header-score')).toHaveTextContent('—');

    fireEvent.click(screen.getByRole('button', { name: 'Pause analysis' }));
    expect(screen.getByRole('status')).toHaveTextContent('Paused');
    expect(store.getState().workspace.engineOpen).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Resume analysis' }));

    const request = store.getState().engine.request!;

    const report = (score: string) =>
      act(() => {
        store.dispatch(
          engine.actions.reportOutput({
            requestId: request.id,
            fen: request.fen,
            line: `info depth 128 score ${score} pv d2d4 d7d5`,
          }),
        );
      });

    report('cp 0');
    expect(screen.getByTestId('engine-header-score')).toHaveTextContent('+0.00');

    report('cp 123450');
    expect(screen.getByTestId('engine-header-score')).toHaveTextContent('+1,234.50');
    expect(screen.getByText('128')).toBeInTheDocument();

    report('mate -3');
    expect(screen.getByTestId('engine-header-score')).toHaveTextContent('-M3');

    fireEvent.click(screen.getByRole('button', { name: 'Pause analysis' }));
    expect(screen.getByTestId('engine-header-score')).toHaveTextContent('-M3');
    expect(screen.getByRole('button', { name: 'Resume analysis' })).toBeInTheDocument();
    if (!compact) {
      expect(screen.getByRole('status')).toHaveTextContent('Paused');
    }
    expect(screen.getByRole('group', { name: 'Suggested line previews' })).not.toHaveTextContent(
      'Paused',
    );
    expect(screen.getByRole('button', { name: 'Preview 1. d4' })).toBeInTheDocument();
  },
);

it('keeps evaluation White-relative for a Black-to-move position', () => {
  const { store } = renderWithProviders(<EngineView compact />, {
    preloadedState: {
      exploration: { ...routeFixture(['e4']), currentId: 'e2e4' },
    },
  });

  act(() => {
    store.dispatch(workspace.actions.toggleEngine());
  });

  const request = store.getState().engine.request!;

  act(() => {
    store.dispatch(
      engine.actions.reportOutput({
        requestId: request.id,
        fen: request.fen,
        line: 'info depth 14 score cp 40 pv e7e5',
      }),
    );
  });

  expect(screen.getByTestId('engine-header-score')).toHaveTextContent('-0.40');
});

it.each([false, true])(
  'offers a new search after failure rather than showing stale analysis (compact=%s)',
  (compact) => {
    const { store } = renderWithProviders(<EngineView compact={compact} />);

    act(() => {
      store.dispatch(workspace.actions.toggleEngine());
      store.dispatch(engine.actions.reportError('Worker unavailable'));
    });

    expect(screen.getByRole('status')).toHaveTextContent('Analysis unavailable');
    expect(screen.getByTestId('engine-header-score')).toHaveTextContent('—');

    fireEvent.click(screen.getByRole('button', { name: 'Retry engine analysis' }));
    expect(store.getState().engine.error).toBeNull();
    expect(store.getState().engine.request).not.toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent('Analyzing');
  },
);

it.each([
  { moves: ['f3', 'e5', 'g4', 'Qh4#'], result: 'Checkmate · Black wins' },
  { moves: ['e4', 'e5', 'Qh5', 'Nc6', 'Bc4', 'Nf6', 'Qxf7#'], result: 'Checkmate · White wins' },
])('reports $result instead of pending analysis', ({ moves, result }) => {
  renderWithProviders(<EngineView compact />, {
    preloadedState: { workspace: { engineOpen: true }, exploration: routeFixture(moves) },
  });
  expect(screen.getByRole('status')).toHaveTextContent(result);
  expect(screen.queryByRole('button', { name: /analysis/ })).toBeNull();
  expect(screen.queryByText('Analyzing…')).toBeNull();
});

it('can pause a partial engine result before a suggested line arrives', () => {
  const { store } = renderWithProviders(<EngineView compact />);

  act(() => {
    store.dispatch(workspace.actions.toggleEngine());
  });

  const request = store.getState().engine.request!;

  act(() => {
    store.dispatch(
      engine.actions.reportOutput({
        requestId: request.id,
        fen: request.fen,
        line: 'info depth 12 score cp 15',
      }),
    );
  });

  fireEvent.click(screen.getByRole('button', { name: 'Pause analysis' }));
  expect(screen.getByTestId('engine-header-score')).toHaveTextContent('+0.15');
  expect(screen.getByRole('status')).toHaveTextContent('Paused');
  expect(screen.queryAllByRole('button', { name: /^Preview / })).toHaveLength(0);
  expect(screen.getByRole('button', { name: 'Resume analysis' })).toBeInTheDocument();
});

it.each([false, true])('shows the final line and depth on completion (compact=%s)', (compact) => {
  const { store } = renderWithProviders(<EngineView compact={compact} />);
  act(() => {
    store.dispatch(workspace.actions.toggleEngine());
  });
  const request = store.getState().engine.request!;
  act(() => {
    store.dispatch(
      engine.actions.reportOutput({
        requestId: request.id,
        fen: request.fen,
        line: 'info depth 30 score cp 55 pv e2e4 e7e5',
      }),
    );
    store.dispatch(engine.actions.searchCompleted(request));
  });
  expect(screen.getByRole('status')).toHaveTextContent('Complete');
  expect(screen.getByText('30')).toBeInTheDocument();
  expect(screen.getByTestId('engine-header-score')).toHaveTextContent('+0.55');
  expect(screen.getByRole('button', { name: 'Preview 1. e4' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /analysis/i })).toBeNull();
});
