import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { openingsApi } from '@/features/exploration/api';
import { eligibleChildIds, PREVIEW_PARENT_LIMIT } from '@/features/exploration/lib/treeStructure';
import {
  selectCurrentId,
  selectFoldedBranchIds,
  selectTreeMinFrequencyPct,
  selectTreeMoveLimit,
  selectTreeNodeMap,
  selectTreeSource,
} from '@/features/exploration/selectors';
import { useEffect, useMemo } from 'react';

export function useContinuationPreviews() {
  const dispatch = useAppDispatch();
  const currentId = useAppSelector(selectCurrentId);
  const nodes = useAppSelector(selectTreeNodeMap);
  const source = useAppSelector(selectTreeSource);
  const minimum = useAppSelector(selectTreeMinFrequencyPct);
  const limit = useAppSelector(selectTreeMoveLimit);
  const folded = useAppSelector(selectFoldedBranchIds);

  // Keep the effect stable when records change but the requested routes do not.
  const previewKey = useMemo(
    () =>
      folded[currentId]
        ? ''
        : eligibleChildIds(nodes, currentId, minimum, limit, source)
            .slice(0, PREVIEW_PARENT_LIMIT)
            .filter((id) => !folded[id])
            .join('|'),
    [nodes, currentId, minimum, limit, source, folded],
  );

  useEffect(() => {
    // RTK Query reuses cached responses. Cancel obsolete requests when focus changes.
    const requests = previewKey
      .split('|')
      .filter(Boolean)
      .map((nodeId) => ({
        nodeId,
        request: dispatch(
          openingsApi.endpoints.getNodes.initiate({ nodeId }, { subscribe: false }),
        ),
      }));

    return () => {
      dispatch((_, getState) => {
        const activeId = getState().exploration.currentId;

        for (const { nodeId, request } of requests) {
          // Navigation may have promoted this preview into the active query.
          if (nodeId !== activeId) {
            request.abort();
          }
        }
      });
    };
  }, [dispatch, previewKey]);
}
