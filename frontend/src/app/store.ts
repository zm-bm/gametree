import { engine } from '@/features/engine/model';
import { exploration } from '@/features/exploration/model';
import { workspace } from '@/features/workspace/model';

import type { AppServices } from '@/app/services';
import { registerEngineListeners } from '@/features/engine/listeners';
import { openingsApi } from '@/features/exploration/api';
import { theoryApi } from '@/features/theory/api';
import {
  combineReducers,
  configureStore,
  createListenerMiddleware,
  type TypedStartListening,
} from '@reduxjs/toolkit';

export const rootReducer = combineReducers({
  engine: engine.reducer,
  workspace: workspace.reducer,
  exploration: exploration.reducer,
  [openingsApi.reducerPath]: openingsApi.reducer,
  [theoryApi.reducerPath]: theoryApi.reducer,
});

export type RootState = ReturnType<typeof rootReducer>;

export type AppStartListening = TypedStartListening<RootState>;

export type PreloadedState = Parameters<typeof rootReducer>[0];

export function createAppStore(services: AppServices, preloadedState?: PreloadedState) {
  const listeners = createListenerMiddleware<RootState>();

  const store = configureStore({
    reducer: rootReducer,
    middleware: (getDefault) =>
      getDefault()
        .prepend(listeners.middleware)
        .concat(openingsApi.middleware, theoryApi.middleware),
    preloadedState,
  });

  const disconnectEngine = registerEngineListeners(
    listeners.startListening,
    services,
    store.dispatch,
  );
  let disposed = false;

  return {
    store,

    dispose() {
      if (disposed) {
        return;
      }

      disposed = true;
      listeners.clearListeners();
      disconnectEngine();

      for (const api of [openingsApi, theoryApi]) {
        store.dispatch(api.util.getRunningQueriesThunk()).forEach((request) => request.abort());
        store.dispatch(api.util.resetApiState());
      }

      services.engine.dispose();
    },
  };
}

export type AppStore = ReturnType<typeof createAppStore>['store'];

export type AppDispatch = AppStore['dispatch'];
