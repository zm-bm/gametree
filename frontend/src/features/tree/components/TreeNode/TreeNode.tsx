import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { DEFAULT_POSITION } from 'chess.js';
import { memo } from 'react';

import {
  selectCurrentVisibleId,
  selectTreeNodeMap,
} from '@/features/exploration/selectors';
import { isProperAncestor } from '@/features/exploration/lib/path';
import { useTreeHoverPreview } from '@/features/tree/hooks/useTreeHoverPreview';
import { navigateToId } from '@/features/exploration/navigation';
import { TREE_METRICS, treeNodeGeometry, treeNodeHitBox } from '@/features/tree/lib/treeMetrics';
import type { TreeLayoutNode } from '@/features/tree/types';
import './TreeNode.css';

interface TreeNodeProps {
  node: TreeLayoutNode;
  tabIndex?: number;
}

export const TreeNode = memo(function TreeNode({ node, tabIndex = -1 }: TreeNodeProps) {
  const { id, x, y } = node;
  const data = useAppSelector((state) => selectTreeNodeMap(state)[id]);
  const { move } = data ?? {};
  const currentId = useAppSelector(selectCurrentVisibleId);
  const dispatch = useAppDispatch();
  const preview = useTreeHoverPreview(id);
  const select = () => dispatch(navigateToId(id));
  const selected = currentId === id;
  const ancestor = isProperAncestor(id, currentId);
  const onRoute = selected || ancestor;
  const fontSize = TREE_METRICS.fontSize;
  const height = TREE_METRICS.nodeHeight;
  const face = treeNodeGeometry(move?.san);

  return (
    <g
      className="gt-tree-node-group"
      data-tree-node-id={id}
      transform={`translate(${x},${y})`}
      {...preview}
    >
      <g
        cursor="pointer"
        onClick={select}
        data-fen={move?.after || DEFAULT_POSITION}
        data-move={move?.lan || ''}
        data-id={id}
        data-current={selected || undefined}
        data-on-route={onRoute || undefined}
        role="button"
        tabIndex={tabIndex}
        className="gt-tree-node"
        aria-label={`Explore ${move?.san ?? 'starting position'}`}
        aria-current={selected ? 'step' : undefined}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            select();
          }
        }}
      >
        <rect {...treeNodeHitBox(move?.san)} fill="transparent" />
        <rect
          className="gt-tree-node-face"
          x={face.left}
          y={-height / 2}
          width={face.width}
          height={height}
          rx={3}
          fill={selected ? 'var(--gt-current-node-fill)' : 'var(--gt-tree-node-fill)'}
          stroke={onRoute ? 'var(--gt-current-node-border)' : 'var(--gt-text-muted)'}
          strokeWidth={onRoute ? 1.5 : 0.6}
          style={{ pointerEvents: 'none' }}
        />
        {move ? (
          <text
            x={0}
            y={0}
            fill="var(--gt-text-primary)"
            fontWeight={600}
            fontSize={fontSize}
            textAnchor="middle"
            dominantBaseline="middle"
            style={{ pointerEvents: 'none', userSelect: 'none', fontFamily: 'var(--gt-font-data)' }}
          >
            {move.san}
          </text>
        ) : (
          <text
            x={0}
            textAnchor="middle"
            dominantBaseline="middle"
            fill="var(--gt-text-primary)"
            fontFamily="var(--gt-font-data)"
            fontWeight={600}
            fontSize={fontSize}
          >
            Start
          </text>
        )}
      </g>
    </g>
  );
});
