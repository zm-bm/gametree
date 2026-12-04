import type { Id, Move } from '@/shared/chess/types';

export function getChildPathId(parentId: Id, move: Pick<Move, 'lan'>) {
  return [parentId, move.lan].filter(Boolean).join(',');
}

export function getPathIds(currentId: Id) {
  const pathIds: Id[] = [''];
  const segments = currentId.split(',').filter(Boolean);

  let cursor = '';

  for (const segment of segments) {
    cursor = cursor ? `${cursor},${segment}` : segment;
    pathIds.push(cursor);
  }

  return pathIds;
}

export function getParentPathId(nodeId: Id): Id | null {
  const lastComma = nodeId.lastIndexOf(',');

  if (lastComma === -1) {
    return nodeId ? '' : null;
  }

  return nodeId.slice(0, lastComma);
}

export function isProperAncestor(ancestor: Id, descendant: Id) {
  return ancestor !== descendant && (ancestor === '' || descendant.startsWith(`${ancestor},`));
}
