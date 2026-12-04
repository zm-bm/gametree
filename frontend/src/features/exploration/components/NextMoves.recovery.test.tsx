import { openingsApi } from '@/features/exploration/api';
import { positionSelected } from '@/features/exploration/events';
import { selectCurrentFen } from '@/features/exploration/selectors';
import NextMoves from './NextMoves';
import { routeFixture } from '@/test/chessFixtures';
import { deferred, jsonResponse } from '@/test/http';
import { renderWithProviders, setupTestStore } from '@/test/renderWithProviders';
import {
  createTestNodeStats,
  createTestOpeningMove,
  createTestOpeningTotals,
} from '@/test/explorationFixtures';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

function response() {
  const stats = createTestNodeStats({ otb: { white: 40, draws: 30, black: 30, total: 100 } });

  return createTestOpeningTotals({
    play: ['e2e4'],
    ...stats,
    moves: [createTestOpeningMove('e7e5', { ...stats, total: 100 })],
  });
}

async function load(store: ReturnType<typeof setupTestStore>, id: string) {
  await act(async () => {
    await store.dispatch(
      openingsApi.endpoints.getNodes.initiate(
        { nodeId: id },
        { subscribe: false, forceRefetch: true },
      ),
    );
  });
}

const retry = () => screen.getByRole('button', { name: 'Retry loading next moves' });

function renderRecovery() {
  const fixture = routeFixture(['e4']);

  Object.values(fixture.nodes).forEach((node) => {
    node.childrenLoaded = false;
  });

  const store = setupTestStore({ exploration: fixture });

  renderWithProviders(
    <>
      <button>Elsewhere</button>
      <NextMoves compact={false} />
    </>,
    { store },
  );

  return store;
}

describe('Next moves query recovery', () => {
  it('keeps durable results usable after cache eviction, a failed refresh, and a pending retry', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(response()));
    const store = renderRecovery();

    await load(store, 'e2e4');

    const row = await screen.findByRole('button', { name: /^Play e5,/ });

    act(() => store.dispatch(openingsApi.util.resetApiState()));
    fetch.mockResolvedValue(jsonResponse({}, 503));
    await load(store, 'e2e4');
    expect(row).toBeVisible();
    expect(screen.getByText('100 games', { selector: '.gt-recorded-games-caption' })).toBeVisible();
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Update failed'));

    const pending = deferred<Response>();

    fetch.mockReturnValue(pending.promise);
    act(() => retry().focus());
    fireEvent.click(retry());
    await screen.findByText('Updating saved moves…');
    expect(row).toBeVisible();

    // A late refresh hydrates its own route without replacing selection or focus.
    fireEvent.click(row);

    const elsewhere = screen.getByRole('button', { name: 'Elsewhere' });

    act(() => elsewhere.focus());

    await act(async () => pending.resolve(jsonResponse(response())));
    expect(store.getState().exploration.currentId).toBe('e2e4,e7e5');
    expect(elsewhere).toHaveFocus();
  });

  it('retries the selected route once and restores owned focus without changing selection or visits', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse({}, 503));
    const store = renderRecovery();
    const before = store.getState().exploration;
    const fen = selectCurrentFen(store.getState());

    await load(store, 'e2e4');
    await screen.findByText('Could not load moves.');

    const button = retry();

    act(() => button.focus());

    const pending = deferred<Response>();

    fetch.mockReturnValue(pending.promise);
    fireEvent.click(button);
    fireEvent.click(button);
    await screen.findByText('Retrying moves…');
    expect(retry()).toBe(button);
    expect(button).toHaveFocus();
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(fetch).toHaveBeenCalledTimes(2);

    await act(async () => {
      pending.resolve(jsonResponse(response()));
    });

    await screen.findByRole('button', { name: /^Play e5,/ });
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Next moves' })).toHaveFocus());
    expect(store.getState().exploration.currentId).toBe('e2e4');
    expect(selectCurrentFen(store.getState())).toBe(fen);
    expect(store.getState().exploration.explored).toBe(before.explored);

    const body = await (fetch.mock.calls[1][0] as Request).clone().json();

    expect(body.play).toEqual(['e2e4']);
  });

  it('keeps Retry usable after another failure and does not take focus from another control', async () => {
    const fetch = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () => jsonResponse({}, 503));
    const store = renderRecovery();

    await load(store, 'e2e4');
    await screen.findByText('Could not load moves.');
    act(() => retry().focus());
    fireEvent.click(retry());
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(retry()).toHaveAttribute('aria-disabled', 'false'));
    expect(retry()).toHaveFocus();

    const pending = deferred<Response>();

    fetch.mockReturnValue(pending.promise);
    fireEvent.click(retry());
    await screen.findByText('Retrying moves…');

    const elsewhere = screen.getByRole('button', { name: 'Elsewhere' });

    act(() => elsewhere.focus());

    await act(async () => {
      pending.resolve(jsonResponse(response()));
    });

    await screen.findByRole('button', { name: /^Play e5,/ });
    expect(elsewhere).toHaveFocus();
  });

  it('keeps recovery attached to the current route when an older retry finishes late', async () => {
    const pending = deferred<Response>();
    const fetch = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(jsonResponse({}, 503))
      .mockReturnValueOnce(pending.promise)
      .mockResolvedValueOnce(jsonResponse({}, 503));
    const store = renderRecovery();

    await load(store, 'e2e4');
    await screen.findByText('Could not load moves.');
    fireEvent.click(retry());
    await screen.findByText('Retrying moves…');

    act(() => store.dispatch(positionSelected({ id: '' })));
    await load(store, '');
    await screen.findByText('Could not load moves.');

    await act(async () => {
      pending.resolve(jsonResponse(response()));
    });

    await waitFor(() =>
      expect(store.getState().exploration.nodes.e2e4.children).toContain('e2e4,e7e5'),
    );
    expect(retry()).toBeInTheDocument();
    expect(store.getState().exploration.currentId).toBe('');

    fetch.mockResolvedValueOnce(jsonResponse({ play: [], ...createTestNodeStats(), moves: [] }));
    fireEvent.click(retry());
    await screen.findByText(/No recorded continuations/);
    expect((await (fetch.mock.calls.at(-1)![0] as Request).clone().json()).play).toEqual([]);
  });
});
