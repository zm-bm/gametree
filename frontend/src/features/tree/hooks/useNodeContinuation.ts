import { useAppSelector } from '@/app/hooks';
import { openingsApi } from '@/features/exploration/api';
import { continuationAvailability } from '@/features/exploration/lib/continuations';
import {
  selectTreeMinFrequencyPct,
  selectTreeMoveLimit,
  selectTreeNodeMap,
  selectTreeSource,
} from '@/features/exploration/selectors';
import { createSelector } from '@reduxjs/toolkit';
import { useMemo } from 'react';

export function useNodeContinuation(id: string, isTip: boolean) {
  const selectAvailability = useMemo(
    () =>
      createSelector(
        [selectTreeNodeMap, selectTreeMinFrequencyPct, selectTreeMoveLimit, selectTreeSource],
        (nodes, minimum, limit, source) =>
          isTip ? continuationAvailability(nodes, id, minimum, limit, source) : null,
      ),
    [id, isTip],
  );

  const availability = useAppSelector(selectAvailability);
  const source = useAppSelector(selectTreeSource);
  // Read request state without subscribing to or starting requests for visible nodes.
  const { isFetching, isError, error } = openingsApi.endpoints.getNodes.useQueryState(
    { nodeId: id },
    { skip: !isTip },
  );
  const aborted = isError && error && 'name' in error && error.name === 'AbortError';
  const failed = isError && !aborted && availability === 'unknown';
  const kind = failed ? 'failed' : availability;

  const games = source === 'otb' ? 'OTB games' : 'Online games';
  const descriptions = {
    unknown: isFetching
      ? `Loading recorded continuations from ${games}.`
      : `Recorded continuations from ${games} have not been loaded. Select to explore.`,
    available: `Recorded continuations from ${games} are available. Select to show them.`,
    filtered: `All recorded continuations from ${games} are hidden by your move filters.`,
    unrecorded: `No recorded continuations from ${games}. Legal moves may still be available on the board.`,
    failed: `Could not load recorded continuations from ${games}. Availability is unknown.`,
  };
  let description: string | undefined;

  if (kind !== null) {
    description = descriptions[kind];

    if (isError && !aborted && !failed) {
      description += ' The latest refresh failed; showing previously loaded records.';
    }
  }

  return { kind, description, busy: isTip && isFetching } as const;
}
