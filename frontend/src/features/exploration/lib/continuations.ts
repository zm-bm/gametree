import { eligibleChildIds } from './treeStructure';
import type { TreeSource, TreeStore } from '../types';
import type { Id } from '@/shared/chess/types';

export type ContinuationAvailability = 'unknown' | 'available' | 'filtered' | 'unrecorded';

export function recordedChildIds(nodes: TreeStore, id: Id, source: TreeSource) {
  return (nodes[id]?.children ?? [])
    .filter((child) => nodes[child]?.edgeStats[source].total > 0)
    .sort(
      (a, b) =>
        nodes[b].edgeStats[source].total - nodes[a].edgeStats[source].total || a.localeCompare(b),
    );
}

// A tree tip can have recorded replies that its filters hide.
export function continuationAvailability(
  nodes: TreeStore,
  id: Id,
  minimum: number,
  limit: number,
  source: TreeSource,
): ContinuationAvailability {
  const node = nodes[id];

  if (!node?.childrenLoaded) {
    return 'unknown';
  }

  if (eligibleChildIds(nodes, id, minimum, limit, source).length) {
    return 'available';
  }

  return node.children.some((child) => nodes[child]?.edgeStats[source].total > 0)
    ? 'filtered'
    : 'unrecorded';
}
