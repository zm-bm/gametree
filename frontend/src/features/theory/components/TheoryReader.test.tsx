import { act, fireEvent, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { theoryApi } from '@/features/theory/api';
import type { TheoryLookupResult, TheorySnippet } from '@/features/theory/types';
import { positionSelected } from '@/features/exploration/events';
import { renderWithProviders, setupTestStore } from '@/test/renderWithProviders';
import { routeFixture } from '@/test/chessFixtures';
import { deferred, jsonResponse } from '@/test/http';
import TheoryReader from './TheoryReader';

const paragraph = (text: string): TheorySnippet => ({ kind: 'paragraph', text, html: text });

async function renderNote(snippets: TheorySnippet[], overrides: Partial<TheoryLookupResult> = {}) {
  const result: TheoryLookupResult = {
    requestedNodeId: 'e2e4',
    sourceNodeId: 'e2e4',
    strategy: 'exact-path',
    sourceTitle: 'Chess_Opening_Theory/1._e4',
    sourceUrl: 'https://en.wikibooks.org/wiki/Chess_Opening_Theory/1._e4',
    snippets,
    ...overrides,
  };
  const store = setupTestStore({ exploration: routeFixture(result.requestedNodeId.split(',')) });

  await store.dispatch(
    theoryApi.util.upsertQueryData('getTheoryByNode', { nodeId: result.requestedNodeId }, result),
  );

  return renderWithProviders(<TheoryReader />, { store });
}

it('renders structured notes, identifies equivalent routes, and names the source', async () => {
  await renderNote(
    [
      { kind: 'heading', level: 2, text: 'Plans', html: 'Plans' },
      {
        kind: 'list',
        text: 'Develop the bishop. Castle kingside.',
        html: '<ul><li>Develop the <em>bishop</em>.</li><li>Castle kingside.</li></ul>',
      },
    ],
    {
      requestedNodeId: 'g2g3,d7d5,g1f3',
      sourceNodeId: 'g1f3,d7d5,g2g3',
      strategy: 'equivalent-position',
    },
  );
  expect(screen.getByText(/Equivalent position via 1\. Nf3 d5 2\. g3/)).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Plans', level: 3 })).toBeInTheDocument();
  expect(screen.getAllByRole('listitem')).toHaveLength(2);
  expect(screen.getByRole('link', { name: 'Source: Wikibooks' })).toBeInTheDocument();
});

it('shows the full note and resets its scroll on selection', async () => {
  const text = 'Black keeps central tension and prepares kingside development. '.repeat(40).trim();
  const { store } = await renderNote([paragraph(text)]);
  const content = screen.getByTestId('theory-snippets');

  expect(content.textContent).toBe(text);

  const reader = screen.getByRole('region', { name: 'Opening note' });

  reader.scrollTop = 42;
  vi.spyOn(globalThis, 'fetch').mockImplementation(() => new Promise<Response>(() => {}));

  act(() => {
    store.dispatch(positionSelected({ id: 'd2d4' }));
  });

  expect(reader.scrollTop).toBe(0);
  expect(screen.queryByText(text)).not.toBeInTheDocument();
  expect(screen.getByText('Loading opening note…')).toBeInTheDocument();
});

it('shows missing-note status without source actions', async () => {
  await renderNote([], {
    sourceNodeId: null,
    sourceTitle: null,
    sourceUrl: null,
    strategy: 'none',
  });
  expect(screen.getByText('No Wikibooks note for this position.')).toBeInTheDocument();
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});

it('ignores a late previous-route response after the new route has no note', async () => {
  const old = deferred<Response>();

  vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
    const url = new URL((input as Request).url);

    if (url.searchParams.get('page')?.includes('e4')) {
      return old.promise;
    }

    return Promise.resolve(
      jsonResponse(
        url.searchParams.get('action') === 'parse'
          ? { error: { code: 'missingtitle' } }
          : { query: { search: [] } },
      ),
    );
  });

  const store = setupTestStore({ exploration: routeFixture(['e4']) });

  renderWithProviders(<TheoryReader />, { store });
  await vi.waitFor(() => expect(globalThis.fetch).toHaveBeenCalled());

  act(() => {
    store.dispatch(positionSelected({ id: 'd2d4' }));
  });

  await screen.findByText('No Wikibooks note for this position.');
  old.resolve(
    jsonResponse({
      parse: {
        title: 'Chess_Opening_Theory/1._e4',
        text: {
          '*': '<div class="mw-parser-output"><p>Previous note. White develops the bishop and prepares to castle kingside.</p></div>',
        },
      },
    }),
  );

  await vi.waitFor(() =>
    expect(
      theoryApi.endpoints.getTheoryByNode.select({ nodeId: 'e2e4' })(store.getState()).isSuccess,
    ).toBe(true),
  );

  expect(screen.queryByText(/Previous note\./)).not.toBeInTheDocument();
});

it('retries an unavailable note through the real query boundary and sanitizes markup', async () => {
  const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(jsonResponse({}, 503));
  const store = setupTestStore({ exploration: routeFixture(['e4']) });

  renderWithProviders(<TheoryReader />, { store });
  await screen.findByText('Wikibooks note unavailable.');

  fetch.mockImplementation(() =>
    Promise.resolve(
      jsonResponse({
        parse: {
          title: 'Chess_Opening_Theory/1._e4',
          text: {
            '*': '<div class="mw-parser-output"><p>Develop <em>actively</em> and prepare to castle while keeping control of the center.<script>bad()</script><a href="javascript:bad()">Safely</a></p></div>',
          },
        },
      }),
    ),
  );

  fireEvent.click(screen.getByRole('button', { name: 'Retry note' }));

  const note = await screen.findByTestId('theory-snippets');

  expect(note.querySelector('em')).toHaveTextContent('actively');
  expect(note.querySelector('script')).toBeNull();
  expect(note.querySelector('[href^="javascript:"]')).toBeNull();
});
