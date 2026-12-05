import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { selectEngineSuggestionId } from '@/features/engine/selectors';
import { DEFAULT_POSITION } from 'chess.js';
import { memo } from 'react';
import { FiCpu } from 'react-icons/fi';

import {
  selectCurrentVisibleId,
  selectFoldedBranchIds,
  selectTreeNodeMap,
} from '@/features/exploration/selectors';
import { isProperAncestor } from '@/features/exploration/lib/path';
import { ContinuationMark } from '../ContinuationMark';
import { useNodeContinuation } from '@/features/tree/hooks/useNodeContinuation';
import { useTreeHoverPreview } from '@/features/tree/hooks/useTreeHoverPreview';
import { navigateToId } from '@/features/exploration/navigation';
import { TREE_METRICS, treeNodeGeometry, treeNodeHitBox } from '@/features/tree/lib/treeMetrics';
import { selectNodeHasDisclosure } from '@/features/tree/selectors';
import type { TreeLayoutNode } from '@/features/tree/types';
import { TreeBranchDisclosure } from './TreeBranchDisclosure';
import './TreeNode.css';

interface TreeNodeProps {
  node: TreeLayoutNode;
  tabIndex?: number;
}

export const TreeNode = memo(function TreeNode({ node, tabIndex = -1 }: TreeNodeProps) {
  const { id, x, y } = node;
  const data = useAppSelector((state) => selectTreeNodeMap(state)[id]);
  const { move } = data ?? {};
  const folded = useAppSelector((state) => Boolean(selectFoldedBranchIds(state)[id]));
  const hasDisclosure = useAppSelector((state) => selectNodeHasDisclosure(state, id));
  const continuation = useNodeContinuation(id, !folded && node.childIds.length === 0);
  const markKind =
    continuation.kind === 'unknown' || continuation.kind === 'available' ? null : continuation.kind;
  const currentId = useAppSelector(selectCurrentVisibleId);
  const dispatch = useAppDispatch();
  const preview = useTreeHoverPreview(id);
  const select = () => dispatch(navigateToId(id));
  const suggested = useAppSelector((state) => selectEngineSuggestionId(state) === id);
  const selected = currentId === id;
  const ancestor = isProperAncestor(id, currentId);
  const onRoute = selected || ancestor;
  const disclosure = !ancestor && (hasDisclosure || node.childIds.length > 0);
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
        data-engine-suggestion={suggested || undefined}
        data-on-route={onRoute || undefined}
        data-continuation={continuation.kind ?? undefined}
        role="button"
        tabIndex={tabIndex}
        className="gt-tree-node"
        aria-label={`Explore ${move?.san ?? 'starting position'}`}
        aria-description={
          [suggested && 'Engine suggestion.', continuation.description].filter(Boolean).join(' ') ||
          undefined
        }
        aria-current={selected ? 'step' : undefined}
        aria-busy={continuation.busy || undefined}
        aria-expanded={disclosure ? !folded : undefined}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            select();
          }
        }}
      >
        {suggested && <title>Engine suggestion</title>}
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
        {suggested && (
          <g
            className="gt-tree-engine-mark"
            transform={`translate(${face.left - 4},${-height / 2 - 7})`}
            aria-hidden="true"
            pointerEvents="none"
          >
            <rect width={16} height={16} rx={3} fill="var(--gt-text-primary)" />
            <FiCpu x={2} y={2} size={12} color="var(--gt-tree-node-fill)" />
          </g>
        )}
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
        {markKind && (
          <g
            data-continuation-mark={markKind}
            style={{ color: 'var(--gt-text-muted)' }}
            transform={`translate(${face.markerX},${-TREE_METRICS.markerSize / 2})`}
          >
            <ContinuationMark kind={markKind} />
          </g>
        )}
      </g>
      {disclosure && (
        <TreeBranchDisclosure
          id={id}
          label={move?.san ?? 'starting position'}
          folded={folded}
          tabIndex={selected ? tabIndex : -1}
          x={face.disclosureX}
        />
      )}
    </g>
  );
});
