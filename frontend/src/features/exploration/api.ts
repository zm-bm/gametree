import type { SerializedError } from '@reduxjs/toolkit';
import { createApi, fetchBaseQuery, type FetchBaseQueryError } from '@reduxjs/toolkit/query/react';

import type { OpeningTotals } from '@/features/exploration/types';

const API_URL =
  typeof window === 'undefined' ? 'http://localhost/api' : `${window.location.origin}/api`;

interface GetOpeningsArgs {
  nodeId: string;
}

export type OpeningsQueryError = FetchBaseQueryError | SerializedError;

export const openingsApi = createApi({
  reducerPath: 'openingsApi',
  baseQuery: fetchBaseQuery({ baseUrl: API_URL }),
  endpoints: (build) => ({
    getNodes: build.query<OpeningTotals, GetOpeningsArgs>({
      query: ({ nodeId }) => ({
        url: 'totals',
        method: 'POST',
        body: {
          play: nodeId ? nodeId.split(',') : [],
        },
      }),
    }),
  }),
});
