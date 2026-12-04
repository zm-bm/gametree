import { useAppSelector } from '@/app/hooks';
import { memo } from 'react';

import { getTreeLinkFrequency } from '@/features/exploration/lib/stats';
import {
  selectCurrentId,
  selectTreeNodeMap,
  selectTreeSource,
  selectWinGapBaseline,
} from '@/features/exploration/selectors';
import { treeOutcomeEncoding } from '@/features/tree/lib/outcomeEncoding';
import { treeEdgeWidth, treeNodeGeometry } from '@/features/tree/lib/treeMetrics';
import { useTreeHoverPreview } from '@/features/tree/hooks/useTreeHoverPreview';
import type { TreeLayoutLink } from '@/features/tree/types';

interface TreeLinkProps {
  link: TreeLayoutLink;
  scale: number;
}

export const TreeLink = memo(function TreeLink({ link, scale }: TreeLinkProps) {
  const preview = useTreeHoverPreview(link.target.id);
  const source = useAppSelector(selectTreeSource);
  const baseline = useAppSelector(selectWinGapBaseline);
  const currentId = useAppSelector(selectCurrentId);
  const sourceNode = useAppSelector((state) => selectTreeNodeMap(state)[link.source.id]);
  const targetNode = useAppSelector((state) => selectTreeNodeMap(state)[link.target.id]);
  const moveStats = targetNode?.edgeStats[source];
  const encoding = treeOutcomeEncoding(
    baseline,
    sourceNode?.childrenLoaded ? sourceNode.positionStats[source] : undefined,
    moveStats,
  );
  const frequency =
    sourceNode && targetNode ? getTreeLinkFrequency(sourceNode, targetNode, source) : 0;
  const width = treeEdgeWidth(frequency);
  const sourcePort = treeNodeGeometry(sourceNode?.move?.san).right;
  const targetPort = treeNodeGeometry(targetNode?.move?.san).left;
  const onRoute = link.target.id === currentId || currentId.startsWith(`${link.target.id},`);

  const startX = link.source.x + sourcePort - 1;
  const endX = link.target.x + targetPort + 1;
  const middleX = (startX + endX) / 2;
  const path = `M${startX},${link.source.y} C${middleX},${link.source.y} ${middleX},${link.target.y} ${endX},${link.target.y}`;

  return (
    <g data-edge-target={link.target.id} fill="none" pointerEvents="none" {...preview}>
      <path
        d={path}
        stroke={onRoute ? 'var(--gt-selected-line)' : 'var(--gt-text-muted)'}
        strokeWidth={width + (onRoute ? 3 : 0.5)}
        strokeDasharray={moveStats?.total ? undefined : '3 3'}
      />
      {encoding && (
        <path data-outcome={encoding.points} d={path} stroke={encoding.color} strokeWidth={width} />
      )}
      {/* Five screen pixels of tolerance on either side, even when zoomed out. */}
      <path
        data-edge-hover=""
        d={path}
        stroke="transparent"
        strokeWidth={width * scale + 10}
        vectorEffect="non-scaling-stroke"
        pointerEvents="stroke"
        aria-hidden="true"
      />
    </g>
  );
});
