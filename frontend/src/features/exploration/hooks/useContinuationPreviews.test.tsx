import { getMoveFromPathId } from '@/shared/chess/path';
import { openingsApi } from '@/features/exploration/api';
import { positionSelected } from '@/features/exploration/events';
import { toggleBranchFold } from '@/features/exploration/folding';
import { selectTreeStructure } from '@/features/exploration/selectors';
import { deferred, jsonResponse } from '@/test/http';
import { useContinuationPreviews } from '@/features/exploration/hooks/useContinuationPreviews';
import { renderWithProviders, setupTestStore } from '@/test/renderWithProviders';
import {
  createTestOpeningTotals,
  createTestOpeningMove,
  createTestTreeStoreNode,
} from '@/test/explorationFixtures';
import { act } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

function Preview() {
  useContinuationPreviews();

  return null;
}

describe('useContinuationPreviews', () => {
  it('requests only two common continuations and aborts obsolete previews', async () => {
    const signals: AbortSignal[] = [];

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (request) => {
      signals.push((request as Request).signal);

      return new Promise<Response>(() => {});
    });

    const root = createTestTreeStoreNode({ children: ['e2e4', 'd2d4', 'g1f3'] });

    root.positionStats.otb.total = 100;

    const children = Object.fromEntries(
      root.children.map((id, index) => {
        const node = createTestTreeStoreNode({ id, childrenLoaded: false });

        node.edgeStats.otb.total = 50 - index * 15;

        return [id, node];
      }),
    );

    const store = setupTestStore({ exploration: { nodes: { '': root, ...children } } });
    const { unmount } = renderWithProviders(<Preview />, { store });

    await vi.waitFor(() => expect(signals).toHaveLength(2));

    act(() => {
      store.dispatch(positionSelected({ id: 'g1f3' }));
    });

    // RTK Query owns cancellation and must reject obsolete requests.
    await vi.waitFor(() => {
      const queries = Object.values(store.getState().openingsApi.queries);

      expect(queries).toHaveLength(2);

      for (const query of queries) {
        expect(query?.status).toBe('rejected');
        expect(query?.error).toMatchObject({ name: 'AbortError' });
      }
    });

    unmount();
  });

  it('aborts previews under a fold, ignores late results, and resumes bounded requests on reopening', async () => {
    const root = createTestTreeStoreNode({ children: ['e2e4', 'd2d4'] });

    root.positionStats.otb.total = 100;

    const nodes = Object.fromEntries(
      root.children.map((id) => {
        const node = createTestTreeStoreNode({ id, childrenLoaded: false });

        node.edgeStats.otb.total = 50;

        return [id, node];
      }),
    );

    const responses: Array<(response: Response) => void> = [];
    const fetch = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(() => new Promise<Response>((resolve) => responses.push(resolve)));
    const store = setupTestStore({ exploration: { nodes: { '': root, ...nodes } } });

    renderWithProviders(<Preview />, { store });
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    act(() => store.dispatch(toggleBranchFold('')));

    await vi.waitFor(() => {
      for (const id of root.children) {
        expect(
          openingsApi.endpoints.getNodes.select({ nodeId: id })(store.getState()).error,
        ).toMatchObject({ name: 'AbortError' });
      }
    });

    await act(async () =>
      responses.forEach((resolve) =>
        resolve(
          jsonResponse({
            play: [],
            otb: root.positionStats.otb,
            online: root.positionStats.online,
            moves: [],
          }),
        ),
      ),
    );

    expect(Object.keys(selectTreeStructure(store.getState())!.byId)).toEqual(['']);
    expect(fetch).toHaveBeenCalledTimes(2);

    act(() => store.dispatch(toggleBranchFold('')));
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(4));
  });

  it('does not cancel the preview that has become the current position', async () => {
    const response = deferred<Response>();
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(() => response.promise.then((result) => result.clone()));
    const root = createTestTreeStoreNode({ children: ['e2e4', 'd2d4'] });

    root.positionStats.otb.total = 100;

    const children = Object.fromEntries(
      root.children.map((id) => {
        const node = createTestTreeStoreNode({
          id,
          move: getMoveFromPathId(id),
          childrenLoaded: false,
        });

        node.edgeStats.otb.total = 50;

        return [id, node];
      }),
    );

    const store = setupTestStore({ exploration: { nodes: { '': root, ...children } } });
    const { unmount } = renderWithProviders(<Preview />, { store });

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));

    act(() => {
      store.dispatch(positionSelected({ id: 'e2e4' }));
    });

    await vi.waitFor(() => {
      const active = openingsApi.endpoints.getNodes.select({ nodeId: 'e2e4' })(store.getState());
      const obsolete = openingsApi.endpoints.getNodes.select({ nodeId: 'd2d4' })(store.getState());

      expect(active.status).toBe('pending');
      expect(obsolete.error).toMatchObject({ name: 'AbortError' });
    });

    const selected = store.dispatch(openingsApi.endpoints.getNodes.initiate({ nodeId: 'e2e4' }));
    await act(async () => {
      response.resolve(
        jsonResponse(
          createTestOpeningTotals({ play: ['e2e4'], moves: [createTestOpeningMove('e7e5')] }),
        ),
      );
      await selected.unwrap();
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    unmount();
    selected.unsubscribe();
    store.dispatch(openingsApi.util.resetApiState());
    expect(store.getState().exploration.nodes.e2e4.children).toEqual(['e2e4,e7e5']);
    expect(store.getState().exploration.nodes.d2d4.childrenLoaded).toBe(false);
  });
});
