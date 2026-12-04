import { createTestServices } from '@/test/services';
import type { RenderOptions } from '@testing-library/react';
import { render } from '@testing-library/react';
import React, { PropsWithChildren } from 'react';
import { Provider } from 'react-redux';
import { registerTestDisposal } from './disposal';

import type { AppStore, PreloadedState } from '@/app/store';
import { createAppStore, rootReducer } from '@/app/store';

type StrictPreloadedState = NonNullable<PreloadedState>;

export type TestPreloadedState = {
  [K in 'engine' | 'workspace' | 'exploration']?: Partial<StrictPreloadedState[K]>;
};

export function mergePreloadedState(preloadedState: TestPreloadedState = {}): PreloadedState {
  const defaults = rootReducer(undefined, { type: '@@INIT' });

  return {
    ...defaults,
    engine: { ...defaults.engine, ...preloadedState.engine },
    workspace: { ...defaults.workspace, ...preloadedState.workspace },
    exploration: { ...defaults.exploration, ...preloadedState.exploration },
  };
}

export function setupTestStore(
  preloadedState?: TestPreloadedState,
  services = createTestServices(),
) {
  const runtime = createAppStore(services, mergePreloadedState(preloadedState));

  registerTestDisposal(runtime.dispose);

  return runtime.store;
}

export interface RenderOptionsWithStore extends Omit<RenderOptions, 'queries'> {
  preloadedState?: TestPreloadedState;
  store?: AppStore;
}

export function renderWithProviders(ui: React.ReactElement, options: RenderOptionsWithStore = {}) {
  const { preloadedState = {}, store = setupTestStore(preloadedState), ...renderOptions } = options;

  const Wrapper = ({ children }: PropsWithChildren) => (
    <Provider store={store}>{children}</Provider>
  );

  return {
    store,
    ...render(ui, { wrapper: Wrapper, ...renderOptions }),
  };
}
