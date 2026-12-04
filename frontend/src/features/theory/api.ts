import { extractTheorySnippets } from '@/features/theory/lib/extract';
import {
  getExactTheoryTitles,
  getPathIdFromTheoryTitle,
  getTheoryPositionKey,
  normalizeTheoryTitle,
} from '@/features/theory/lib/titles';
import type {
  GetTheoryArgs,
  MediaWikiParseResponse,
  MediaWikiSearchResponse,
  TheoryLookupResult,
} from '@/features/theory/types';
import { getSanHistoryFromPathId } from '@/shared/chess/path';
import type { QueryReturnValue } from '@reduxjs/toolkit/query';
import { createApi, fetchBaseQuery, type FetchBaseQueryError } from '@reduxjs/toolkit/query/react';

const WIKIBOOK_ROOT = 'https://en.wikibooks.org';
const WIKIBOOK_API = `${WIKIBOOK_ROOT}/w/api.php`;

type QueryResult = { data: TheoryLookupResult } | { error: FetchBaseQueryError };

type FetchQuery = (
  arg: string,
) =>
  | QueryReturnValue<unknown, FetchBaseQueryError, unknown>
  | PromiseLike<QueryReturnValue<unknown, FetchBaseQueryError, unknown>>;

const customError = (error: string): FetchBaseQueryError => ({ status: 'CUSTOM_ERROR', error });
const sourceUrl = (title: string) =>
  `${WIKIBOOK_ROOT}/wiki/${encodeURIComponent(title).replace(/%2F/g, '/')}`;

async function resolveTheoryLookup(fetchQuery: FetchQuery, nodeId: string): Promise<QueryResult> {
  const position = getTheoryPositionKey(nodeId);
  const seen = new Set<string>();

  const tryTitles = async (titles: string[]): Promise<QueryResult | null> => {
    for (const rawTitle of titles) {
      const title = normalizeTheoryTitle(rawTitle);

      if (seen.has(title)) {
        continue;
      }

      seen.add(title);

      const params = new URLSearchParams({
        action: 'parse',
        format: 'json',
        origin: '*',
        redirects: '1',
        prop: 'text',
        page: title,
      });
      const result = await fetchQuery(`${WIKIBOOK_API}?${params}`);

      if (result.error) {
        return { error: result.error };
      }

      const parsed = result.data as MediaWikiParseResponse;

      if (parsed.error?.code === 'missingtitle') {
        continue;
      }

      if (parsed.error) {
        return { error: customError(parsed.error.info || 'MediaWiki parse error') };
      }

      // Verify the canonical page after redirects, including move-order search results.
      const canonical = normalizeTheoryTitle(parsed.parse?.title ?? title);
      const sourceNodeId = getPathIdFromTheoryTitle(canonical);

      if (sourceNodeId === null || getTheoryPositionKey(sourceNodeId) !== position) {
        continue;
      }

      const snippets = extractTheorySnippets(parsed.parse?.text?.['*'] ?? '');

      if (!snippets?.length) {
        continue;
      }

      return {
        data: {
          requestedNodeId: nodeId,
          sourceNodeId,
          snippets,
          sourceTitle: canonical,
          sourceUrl: sourceUrl(canonical),
          strategy: sourceNodeId === nodeId ? 'exact-path' : 'equivalent-position',
        },
      };
    }

    return null;
  };

  const exact = await tryTitles(getExactTheoryTitles(getSanHistoryFromPathId(nodeId)));

  if (exact) {
    return exact;
  }

  if (nodeId) {
    const params = new URLSearchParams({
      action: 'query',
      format: 'json',
      origin: '*',
      list: 'search',
      srlimit: '5',
      srsearch: `"${position.split(' ')[0]}" "Chess Opening Theory"`,
    });
    const result = await fetchQuery(`${WIKIBOOK_API}?${params}`);

    if (result.error) {
      return { error: result.error };
    }

    const search = result.data as MediaWikiSearchResponse;

    if (search.error) {
      return { error: customError(search.error.info || 'MediaWiki search error') };
    }

    const candidates = (search.query?.search ?? [])
      .map((item) => normalizeTheoryTitle(item.title))
      .filter((title) => title.startsWith('Chess_Opening_Theory/'));
    const equivalent = await tryTitles(candidates);

    if (equivalent) {
      return equivalent;
    }
  }

  return {
    data: {
      requestedNodeId: nodeId,
      sourceNodeId: null,
      snippets: [],
      sourceTitle: null,
      sourceUrl: null,
      strategy: 'none',
    },
  };
}

export const theoryApi = createApi({
  reducerPath: 'theoryApi',
  baseQuery: fetchBaseQuery(),
  endpoints: (build) => ({
    getTheoryByNode: build.query<TheoryLookupResult, GetTheoryArgs>({
      keepUnusedDataFor: 300,

      // The default route-specific key preserves exact-page preference for each move order.
      queryFn: async ({ nodeId }, _api, _extraOptions, fetchQuery) => {
        try {
          return await resolveTheoryLookup(fetchQuery, nodeId);
        } catch (error) {
          return {
            error: customError(error instanceof Error ? error.message : 'Theory lookup failed'),
          };
        }
      },
    }),
  }),
});
