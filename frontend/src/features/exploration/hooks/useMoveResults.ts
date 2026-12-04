import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { openingsApi } from '../api';
import {
  selectRecordedChildIds,
  selectTerminalPosition,
  selectCurrentId,
  selectCurrentNodeData,
  selectTreeNodeMap,
  selectTreeSource,
} from '../selectors';
import { formatRecordedGames } from '../lib/formatRecordedGames';

export type MoveResult = Readonly<{
  id: string;
  san: string;
  games: number;
  frequency: number;
  white: number;
  draws: number;
  black: number;
}>;

/** Request status stays in RTK Query; durable records stay in exploration. */
export function useMoveResults() {
  const dispatch = useAppDispatch();
  const id = useAppSelector(selectCurrentId);
  const current = useAppSelector(selectCurrentNodeData);
  const source = useAppSelector(selectTreeSource);
  const nodes = useAppSelector(selectTreeNodeMap);
  const recordedIds = useAppSelector(selectRecordedChildIds);
  const terminal = useAppSelector(selectTerminalPosition);
  const { isFetching, isError, error } = openingsApi.endpoints.getNodes.useQueryState({
    nodeId: id,
  });

  const recovering = isError || (isFetching && Boolean(error));
  const retained = Boolean(current?.childrenLoaded);
  const total = current?.positionStats[source].total ?? 0;
  const initialFailure = recovering && !retained;

  let caption: string;

  if (initialFailure) {
    caption = isFetching ? 'Retrying…' : 'Unavailable';
  } else if (!retained) {
    caption = 'Loading…';
  } else {
    caption = formatRecordedGames(total);
  }

  // Tree filters do not hide recorded moves from the comparison list.
  let kind: 'available' | 'unrecorded' | 'unknown' | 'initial-error' | 'terminal';

  if (initialFailure) {
    kind = 'initial-error';
  } else if (terminal) {
    kind = 'terminal';
  } else if (!retained) {
    kind = 'unknown';
  } else {
    kind = recordedIds.length ? 'available' : 'unrecorded';
  }

  const rows: MoveResult[] = recordedIds.map((childId) => {
    const node = nodes[childId];
    const stats = node.edgeStats[source];

    return {
      id: childId,
      san: node.move?.san ?? childId.split(',').at(-1)!,
      games: stats.total,
      frequency: stats.total / total,
      white: stats.white / stats.total,
      draws: stats.draws / stats.total,
      black: stats.black / stats.total,
    };
  });

  const retry = () => {
    if (isFetching) {
      return;
    }

    dispatch(
      openingsApi.endpoints.getNodes.initiate(
        { nodeId: id },
        { subscribe: false, forceRefetch: true },
      ),
    );
  };

  return {
    id,
    source,
    kind,
    rows,
    caption,
    isFetching,
    recovering,
    retained,
    retry,
  };
}
