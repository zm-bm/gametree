import { expect, it, vi } from 'vitest';
import { openingsApi } from './api';
import type { OpeningTotals } from './types';
import { jsonResponse } from '@/test/http';
import { setupTestStore } from '@/test/renderWithProviders';

it.each([
  {
    name: 'unified totals and one shared move list',
    nodeId: 'e2e4',
    play: ['e2e4'],
    payload: {
      play: ['e2e4'],
      otb: { white: 10, draws: 5, black: 4, total: 19 },
      online: { white: 7, draws: 3, black: 8, total: 18 },
      moves: [
        {
          uci: 'e7e5',
          otb: { white: 6, draws: 2, black: 1, total: 9 },
          online: { white: 3, draws: 1, black: 4, total: 8 },
          total: 17,
        },
      ],
    } satisfies OpeningTotals,
  },
  {
    name: 'multi-move path with no continuations',
    nodeId: 'e2e4,e7e5',
    play: ['e2e4', 'e7e5'],
    payload: {
      play: ['e2e4', 'e7e5'],
      otb: { white: 5, draws: 3, black: 2, total: 10 },
      online: { white: 4, draws: 1, black: 5, total: 10 },
      moves: [],
    } satisfies OpeningTotals,
  },
])('posts the route and returns $name', async ({ nodeId, play, payload }) => {
  const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(payload));
  const store = setupTestStore();
  const request = store.dispatch(openingsApi.endpoints.getNodes.initiate({ nodeId }));

  try {
    await expect(request.unwrap()).resolves.toEqual(payload);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [requestArg] = fetchMock.mock.calls[0] ?? [];

    expect(requestArg).toBeInstanceOf(Request);

    const requestObj = requestArg as Request;

    expect(requestObj.url).toBe(`${window.location.origin}/api/totals`);
    expect(requestObj.method).toBe('POST');
    await expect(requestObj.clone().json()).resolves.toEqual({ play });
  } finally {
    request.unsubscribe();
  }
});
