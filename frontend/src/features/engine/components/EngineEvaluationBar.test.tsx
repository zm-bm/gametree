import { DEFAULT_POSITION } from 'chess.js';
import { act, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { engine } from '../model';
import { workspace } from '@/features/workspace/model';
import { renderWithProviders } from '@/test/renderWithProviders';
import EngineEvaluationBar from './EngineEvaluationBar';

describe('engine boundary evaluation', () => {
  it('keeps the White share and score unchanged when paused', () => {
    const { store } = renderWithProviders(<EngineEvaluationBar />, {
      preloadedState: {
        workspace: { engineOpen: true },
        engine: { evaluations: { [DEFAULT_POSITION]: { depth: 14, cp: 40, pv: [] } } },
      },
    });
    const white = screen.getByTestId('engine-eval-bar-white');

    expect(Number.parseFloat(white.style.flexBasis)).toBeCloseTo(54.5);
    expect(screen.getByRole('img')).toHaveAccessibleName(
      'Engine evaluation bar (+0.40), White perspective',
    );

    act(() => {
      store.dispatch(engine.actions.setPaused(true));
    });

    expect(Number.parseFloat(white.style.flexBasis)).toBeCloseTo(54.5);

    const rail = screen.getByTestId('engine-eval-bar');

    act(() => {
      store.dispatch(workspace.actions.closeEngine());
    });

    expect(screen.getByTestId('engine-eval-bar')).toBe(rail);
    expect(rail).toHaveAttribute('aria-hidden', 'true');
    expect(rail).toBeEmptyDOMElement();
    expect(screen.queryByRole('img')).toBeNull();
    expect(store.getState().engine.evaluations[DEFAULT_POSITION]?.cp).toBe(40);
  });

  it.each([100000, -100000])(
    'clamps extreme evaluations while retaining both sides (%s cp)',
    (cp) => {
      renderWithProviders(<EngineEvaluationBar />, {
        preloadedState: {
          workspace: { engineOpen: true },
          engine: { evaluations: { [DEFAULT_POSITION]: { depth: 18, cp, pv: [] } } },
        },
      });
      expect(
        Number.parseFloat(screen.getByTestId('engine-eval-bar-white').style.flexBasis),
      ).toBeCloseTo(cp > 0 ? 95 : 5);
      expect(
        Number.parseFloat(screen.getByTestId('engine-eval-bar-black').style.flexBasis),
      ).toBeCloseTo(cp > 0 ? 5 : 95);
    },
  );

  it('distinguishes unavailable analysis from an equal score and clears stale output after failure', () => {
    const { store } = renderWithProviders(<EngineEvaluationBar />);

    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getByTestId('engine-eval-bar')).toHaveAttribute('data-active', 'false');
    expect(store.getState().engine.request).toBeNull();

    act(() => {
      store.dispatch(workspace.actions.toggleEngine());
    });

    expect(screen.getByRole('img')).toHaveAccessibleName('Engine evaluation unavailable');

    const request = store.getState().engine.request!;

    act(() => {
      store.dispatch(
        engine.actions.reportOutput({
          requestId: request.id,
          fen: request.fen,
          line: 'info depth 14 score cp 0 pv e2e4',
        }),
      );
    });

    expect(screen.getByRole('img')).toHaveAttribute('data-available', 'true');
    expect(screen.getByRole('img')).toHaveAccessibleName(
      'Engine evaluation bar (+0.00), White perspective',
    );

    act(() => {
      store.dispatch(engine.actions.reportError('Worker unavailable'));
    });

    expect(screen.getByRole('img')).toHaveAttribute('data-available', 'false');
    expect(screen.getByRole('img')).toHaveAccessibleName('Engine evaluation unavailable');
  });
});
