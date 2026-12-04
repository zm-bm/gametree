import type {
  NodeStats,
  SourceStats,
  TreeSource,
  TreeStoreNode,
} from '@/features/exploration/types';

export function emptyNodeStats(): NodeStats {
  const empty = () => ({ white: 0, draws: 0, black: 0, total: 0 });

  return { otb: empty(), online: empty() };
}

export function toNodeStats(input: { otb: SourceStats; online: SourceStats }): NodeStats {
  return {
    otb: input.otb,
    online: input.online,
  };
}

export function sourceGameCount(node: TreeStoreNode, source: TreeSource) {
  return node.edgeStats[source].total;
}

export function getTreeLinkFrequency(
  source: Pick<TreeStoreNode, 'positionStats'>,
  target: Pick<TreeStoreNode, 'edgeStats'>,
  dataset: TreeSource = 'otb',
): number {
  const total = source.positionStats[dataset].total;

  return total > 0 ? target.edgeStats[dataset].total / total : 0;
}
