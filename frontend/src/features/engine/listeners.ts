import type { AppServices } from '@/app/services';
import type { AppDispatch, AppStartListening } from '@/app/store';
import { engine } from '@/features/engine/model';
import { selectEngineEnabled } from '@/features/engine/selectors';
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
      selectEngineEnabled(next) !== selectEngineEnabled(previous) ||
      (selectEngineEnabled(next) && engine.actions.setPaused.match(action) && !action.payload),

    effect(_action, { getState, dispatch }) {
      const state = getState();

      if (selectEngineEnabled(state)) {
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
    complete: (request) => dispatch(engine.actions.searchCompleted(request)),
    error: (message) => dispatch(engine.actions.reportError(message)),
  });
}
