import { createAppStore } from '@/app/store';
import { openingsApi } from '@/features/exploration/api';
import { positionSelected } from '@/features/exploration/events';
import { workspace } from '@/features/workspace/model';
import { mergePreloadedState } from '@/test/renderWithProviders';
import { createTestServices } from '@/test/services';
import { describe, expect, it, vi } from 'vitest';

it('isolates state and service connections between stores', () => {
  const firstServices = createTestServices();
  const secondServices = createTestServices();
  const first = createAppStore(firstServices);
  const second = createAppStore(
    secondServices,
    mergePreloadedState({ exploration: { currentId: 'd2d4' } }),
  );

  try {
    first.store.dispatch(positionSelected({ id: 'e2e4' }));
    first.store.dispatch(workspace.actions.toggleEngine());
    expect(second.store.getState().exploration.currentId).toBe('d2d4');
    expect(firstServices.engine.search).toHaveBeenCalledOnce();
    expect(secondServices.engine.search).not.toHaveBeenCalled();

    first.dispose();
    first.dispose();
    expect(firstServices.engine.dispose).toHaveBeenCalledOnce();

    second.store.dispatch(workspace.actions.toggleEngine());
    expect(secondServices.engine.search).toHaveBeenCalledOnce();
  } finally {
    first.dispose();
    second.dispose();
  }
});

describe('disposal', () => {
  it('aborts pending requests and disconnects services without later effects', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => new Promise<Response>(() => {}));

    const services = createTestServices();
    const runtime = createAppStore(services);
    const request = runtime.store.dispatch(openingsApi.endpoints.getNodes.initiate({ nodeId: '' }));

    await vi.waitFor(() => expect(globalThis.fetch).toHaveBeenCalled());

    const input = vi.mocked(globalThis.fetch).mock.calls[0][0] as Request;

    runtime.dispose();
    expect(input.signal.aborted).toBe(true);

    await request;
    runtime.store.dispatch(workspace.actions.toggleEngine());
    expect(services.engine.search).not.toHaveBeenCalled();
    expect(services.engine.dispose).toHaveBeenCalledOnce();

    vi.restoreAllMocks();
  });
});
