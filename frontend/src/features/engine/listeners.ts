import type { AppServices } from '@/app/services';
import type { AppDispatch, AppStartListening } from '@/app/store';
import { engine } from '@/features/engine/model';
import { selectEngineRunning } from '@/features/engine/selectors';
import { positionSelected } from '@/features/exploration/events';
import { selectCurrentFen } from '@/features/exploration/selectors';

export function registerEngineListeners(
  startListening: AppStartListening,
  services: AppServices,
  dispatch: AppDispatch,
) {
  let generation = 0;

  startListening({
    predicate: (action, next, previous) =>
      positionSelected.match(action) ||
      selectEngineRunning(next) !== selectEngineRunning(previous) ||
      (selectEngineRunning(next) && engine.actions.setPaused.match(action) && !action.payload),

    effect(_action, { getState, dispatch }) {
      const state = getState();

      if (selectEngineRunning(state)) {
        const request = {
          id: ++generation,
          fen: selectCurrentFen(state),
        };

        dispatch(engine.actions.searchRequested(request));
        services.engine.search(request);
      } else {
        dispatch(engine.actions.searchStopped());
        services.engine.stop();
      }
    },
  });

  return services.engine.subscribe({
    output: (request, line) =>
      dispatch(engine.actions.reportOutput({ requestId: request.id, fen: request.fen, line })),
    error: (message) => dispatch(engine.actions.reportError(message)),
  });
}
