import { Chess, DEFAULT_POSITION, Square } from 'chess.js';

import { getChildPathId, getParentPathId } from '@/features/exploration/lib/path';
import { emptyNodeStats, toNodeStats } from '@/features/exploration/lib/stats';
import type {
  OpeningMove,
  OpeningTotals,
  TreeStore,
  TreeStoreNode,
} from '@/features/exploration/types';
import { getMoveFromPathId } from '@/shared/chess/path';
import { serializeMove } from '@/shared/chess/move';
import type { Id, Move } from '@/shared/chess/types';

export function buildNodes(nodes: TreeStore, nodeId: Id, openingData: OpeningTotals) {
  const positionStats = toNodeStats(openingData);

  let node = nodes[nodeId];

  if (node) {
    const parentId = getParentPathId(nodeId);
    const hasParentEdge = parentId !== null && Boolean(nodes[parentId]?.children.includes(nodeId));

    node = {
      ...node,
      childrenLoaded: true,
      edgeStats: nodeId === '' || !hasParentEdge ? positionStats : node.edgeStats,
      positionStats,
    };
  } else {
    node = {
      id: nodeId,
      childrenLoaded: true,
      move: getMoveFromPathId(nodeId),
      edgeStats: positionStats,
      positionStats,
      children: [],
    };
  }

  const childNodes = buildChildNodes(nodes, node, openingData.moves);
  const children = childNodes.map((child) => child.id);
  const recorded = new Set(children);

  // A response replaces recorded edges, but never removes retained/played routes.
  for (const id of node.children) {
    if (recorded.has(id) || !nodes[id]) {
      continue;
    }

    const child = nodes[id];
    const edgeStats = emptyNodeStats();

    childNodes.push({
      ...child,
      edgeStats,
      positionStats: child.childrenLoaded ? child.positionStats : edgeStats,
    });
  }

  node.children = [...new Set([...node.children, ...children])];

  return [node, ...childNodes];
}

export function buildChildNodes(
  nodes: TreeStore,
  parentNode: TreeStoreNode,
  moveDataArray: OpeningMove[],
) {
  const children: TreeStoreNode[] = [];
  const chess = new Chess(parentNode?.move?.after || DEFAULT_POSITION);

  for (const moveData of moveDataArray) {
    const { uci } = moveData;
    const from = uci.slice(0, 2) as Square;
    const to = uci.slice(2, 4) as Square;
    const promotion = uci.length > 4 ? uci.slice(4) : undefined;
    const childMove = serializeMove(chess.move({ from, to, promotion }));

    chess.undo();

    const childId = getChildPathId(parentNode.id, childMove);
    const childEdgeStats = toNodeStats(moveData);

    const existingNode = nodes[childId];

    if (existingNode) {
      children.push({
        ...existingNode,
        move: existingNode.move || childMove,
        edgeStats: childEdgeStats,
        positionStats: existingNode.childrenLoaded ? existingNode.positionStats : childEdgeStats,
      });
      continue;
    }

    children.push({
      id: childId,
      childrenLoaded: false,
      move: childMove,
      edgeStats: childEdgeStats,
      positionStats: childEdgeStats,
      children: [],
    });
  }

  return children;
}

export function addNodesToTree(nodes: TreeStore, nodeId: Id, openingData: OpeningTotals) {
  const newNodes = buildNodes(nodes, nodeId, openingData);

  for (const node of newNodes) {
    nodes[node.id] = node;
  }

  const parentId = getParentPathId(nodeId);

  if (parentId !== null && nodes[parentId] && !nodes[parentId].children.includes(nodeId)) {
    nodes[parentId].children.push(nodeId);
  }
}

function unrecordedNode(id: Id, move: Move | null): TreeStoreNode {
  return {
    id,
    move,
    children: [],
    childrenLoaded: false,
    edgeStats: emptyNodeStats(),
    positionStats: emptyNodeStats(),
  };
}

export function addPlayedMoveToTree(nodes: TreeStore, parentId: Id, move: Move) {
  const childId = getChildPathId(parentId, move);

  nodes[parentId] ??= unrecordedNode(parentId, getMoveFromPathId(parentId));
  nodes[childId] ??= unrecordedNode(childId, move);

  if (!nodes[parentId].children.includes(childId)) {
    nodes[parentId].children.push(childId);
  }
}
