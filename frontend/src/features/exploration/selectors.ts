import type { RootState } from '@/app/store';
import type { TreeStructure } from '@/features/exploration/types';
import {
  buildMoveLineTokens,
  getFenFromPathId,
  getMoveFromPathId,
  getSanHistoryFromPathId,
} from '@/shared/chess/path';
import { createSelector } from '@reduxjs/toolkit';
import { Chess, DEFAULT_POSITION } from 'chess.js';
import { recordedChildIds } from './lib/continuations';
import { buildTreeStructure, projectFoldedTree, sameTreeStructure } from './lib/treeStructure';
import { getParentPathId } from './lib/path';

export const selectCurrentId = (s: RootState) => s.exploration.currentId;
const selectHoverId = (s: RootState) => s.exploration.hoverId;
export const selectTreeSource = (s: RootState) => s.exploration.treeSource;
export const selectWinGapBaseline = (s: RootState) => s.exploration.winGapBaseline;
export const selectTreeMinFrequencyPct = (s: RootState) => s.exploration.treeMinFrequencyPct;
export const selectTreeMoveLimit = (s: RootState) => s.exploration.treeMoveLimit;
// Tree data selectors
export const selectTreeNodeMap = (s: RootState) => s.exploration.nodes;
const selectExplored = (s: RootState) => s.exploration.explored;
const selectExploredIds = createSelector([selectExplored], (explored) => Object.keys(explored));
export const selectFoldedBranchIds = (s: RootState) => s.exploration.foldedBranchIds;

export const selectLogicalTreeStructure = createSelector(
  [
    selectTreeNodeMap,
    selectTreeMinFrequencyPct,
    selectTreeMoveLimit,
    selectTreeSource,
    selectCurrentId,
    selectExploredIds,
  ],
  (nodes, minFrequency, moveLimit, source, currentId, exploredIds) =>
    buildTreeStructure(nodes, { minFrequency, moveLimit, source, currentId, exploredIds }),
  { memoizeOptions: { resultEqualityCheck: sameTreeStructure } },
);

export const selectTreeStructure = createSelector(
  [selectLogicalTreeStructure, selectFoldedBranchIds],
  projectFoldedTree,
  {
    memoizeOptions: { resultEqualityCheck: sameTreeStructure },
  },
);

function resolveCurrent(structure: TreeStructure | null, id: string) {
  let cursor: string | null = id;

  while (cursor !== null) {
    if (structure?.byId[cursor]) {
      return structure.byId[cursor];
    }

    cursor = getParentPathId(cursor);
  }

  return structure?.byId[''] ?? null;
}

export const selectCurrentTreeNode = createSelector(
  [selectTreeStructure, selectCurrentId],
  resolveCurrent,
);

export const selectCurrentVisibleId = createSelector(
  [selectCurrentTreeNode, selectCurrentId],
  (node, id) => node?.id ?? id,
);

export const selectCurrentNodeData = createSelector(
  [selectTreeNodeMap, selectCurrentId],
  (nodes, nodeId) => nodes[nodeId] || null,
);

const selectHoverNodeData = createSelector([selectTreeNodeMap, selectHoverId], (nodes, hoverId) =>
  hoverId !== null ? nodes[hoverId] || null : null,
);

export const selectCurrentMove = (s: RootState) => selectCurrentNodeData(s)?.move || null;

export const selectHoverMove = createSelector(
  [selectHoverNodeData, selectHoverId],
  (hoverNode, hoverId) => {
    if (hoverNode?.move) {
      return hoverNode.move;
    }

    if (!hoverId) {
      return null;
    }

    return getMoveFromPathId(hoverId);
  },
);

export const selectCurrentFen = createSelector(
  [
    selectCurrentId,
    (state: RootState) => state.exploration.nodes[state.exploration.currentId]?.move?.after,
  ],
  (id, cachedFen) => cachedFen || getFenFromPathId(id),
);

export const selectTerminalPosition = createSelector([selectCurrentFen], (fen) => {
  const chess = new Chess(fen);

  if (chess.moves().length) {
    return null;
  }

  if (!chess.inCheck()) {
    return 'Stalemate · Draw';
  }

  return chess.turn() === 'w' ? 'Checkmate · Black wins' : 'Checkmate · White wins';
});

export const selectSideToMove = createSelector([selectCurrentFen], (fen) =>
  fen.split(' ')[1] === 'w' ? 'white' : 'black',
);

export const selectPreviewPosition = createSelector([selectHoverId, selectHoverMove], (id, move) =>
  id === null ? null : { id, move, fen: move?.after ?? DEFAULT_POSITION },
);

// History and its compact disclosure share one canonical route projection.
export const selectMoveRoute = createSelector([selectCurrentId], (id) => {
  const segments = id.split(',').filter(Boolean);

  return buildMoveLineTokens(getSanHistoryFromPathId(id)).map((token) => ({
    ...token,
    id: segments.slice(0, token.plyIndex + 1).join(','),
    label: `${token.moveNumber}${token.plyIndex % 2 ? '...' : '.'} ${token.san}`,
  }));
});

export const selectRecordedChildIds = createSelector(
  [selectTreeNodeMap, selectCurrentId, selectTreeSource],
  recordedChildIds,
);
