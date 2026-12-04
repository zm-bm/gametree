import { getParentPathId, getPathIds } from '@/features/exploration/lib/path';
import { sourceGameCount } from '@/features/exploration/lib/stats';
import type {
  TreeSource,
  TreeStore,
  TreeStructure,
  TreeStructureNode,
} from '@/features/exploration/types';
import type { Id } from '@/shared/chess/types';

export const PREVIEW_PARENT_LIMIT = 2;
const PREVIEW_REPLY_LIMIT = 2;

export function orderTreeNodes<T extends { id: Id; total: number }>(nodes: readonly T[]) {
  const ranked = [...nodes].sort((a, b) => b.total - a.total || a.id.localeCompare(b.id));

  // Rank determines the side, independent of the number of lower-ranked siblings.
  return [
    ...ranked.filter((_, index) => index % 2 === 1).reverse(),
    ...ranked.filter((_, index) => index % 2 === 0),
  ];
}

export function meetsFrequencyThreshold(
  nodes: TreeStore,
  nodeId: Id,
  minimum: number,
  parentGames: number,
  source: TreeSource,
) {
  const total = nodes[nodeId] ? sourceGameCount(nodes[nodeId], source) : 0;

  return parentGames > 0 && total > 0 && (total / parentGames) * 100 >= minimum;
}

export function eligibleChildIds(
  nodes: TreeStore,
  parentId: Id,
  minimum: number,
  limit: number,
  source: TreeSource,
): Id[] {
  const parent = nodes[parentId];

  if (!parent) {
    return [];
  }

  const total = parent.positionStats[source].total;
  const eligible = parent.children
    .filter((id) => meetsFrequencyThreshold(nodes, id, minimum, total, source))
    .sort(
      (a, b) =>
        sourceGameCount(nodes[b], source) - sourceGameCount(nodes[a], source) || a.localeCompare(b),
    );

  return limit > 0 ? eligible.slice(0, Math.floor(limit)) : eligible;
}

interface ExplorationOptions {
  currentId: Id;
  source: TreeSource;
  minFrequency: number;
  moveLimit: number;
  exploredIds?: readonly Id[];
}

export function buildTreeStructure(
  nodes: TreeStore,
  { currentId, source, minFrequency, moveLimit, exploredIds = [] }: ExplorationOptions,
): TreeStructure | null {
  const rootId = '';

  if (!nodes[rootId]) {
    return null;
  }

  const visited = new Set([rootId, ...exploredIds, currentId]);
  const visible = new Set<Id>();

  for (const id of visited) {
    for (const ancestor of getPathIds(id)) {
      if (nodes[ancestor]) {
        visible.add(ancestor);
      }
    }

    const children = eligibleChildIds(nodes, id, minFrequency, moveLimit, source);

    children.forEach((child) => visible.add(child));
    for (const child of children.slice(0, PREVIEW_PARENT_LIMIT)) {
      // A visit to this child already includes all its eligible replies.
      if (!visited.has(child)) {
        eligibleChildIds(nodes, child, minFrequency, moveLimit, source)
          .slice(0, PREVIEW_REPLY_LIMIT)
          .forEach((reply) => visible.add(reply));
      }
    }
  }

  const childrenByParent = new Map<Id, Id[]>();

  for (const id of visible) {
    const parentId = getParentPathId(id);

    if (parentId === null || !visible.has(parentId)) {
      continue;
    }

    const children = childrenByParent.get(parentId) ?? [];

    children.push(id);
    childrenByParent.set(parentId, children);
  }

  const ordered: TreeStructureNode[] = [];
  const stack: Array<{ id: Id; parentId: Id | null }> = [{ id: rootId, parentId: null }];

  while (stack.length) {
    const { id, parentId } = stack.pop()!;

    const childIds = orderTreeNodes(
      (childrenByParent.get(id) ?? []).map((id) => ({
        id,
        total: sourceGameCount(nodes[id], source),
      })),
    ).map((node) => node.id);

    // Frequency ordering places rank zero at this index, independently of selection.
    const primaryChildId = childIds[Math.floor(childIds.length / 2)] ?? null;

    ordered.push({ id, parentId, childIds, primaryChildId });

    for (const childId of [...childIds].reverse()) {
      stack.push({ id: childId, parentId: id });
    }
  }

  return {
    rootId,
    nodes: ordered,
    byId: Object.fromEntries(ordered.map((node) => [node.id, node])),
  };
}

// Logical relationships retain hidden exploration; only this projection owns visibility.
export function projectFoldedTree(
  logical: TreeStructure | null,
  folded: Readonly<Record<Id, true>>,
): TreeStructure | null {
  if (!logical || !Object.keys(folded).length) {
    return logical;
  }

  const nodes: TreeStructureNode[] = [];
  const stack = [logical.rootId];

  while (stack.length) {
    const node = logical.byId[stack.pop()!];

    nodes.push(folded[node.id] ? { ...node, childIds: [], primaryChildId: null } : node);

    if (!folded[node.id]) {
      for (let index = node.childIds.length - 1; index >= 0; index--) {
        stack.push(node.childIds[index]);
      }
    }
  }

  return {
    rootId: logical.rootId,
    nodes,
    byId: Object.fromEntries(nodes.map((node) => [node.id, node])),
  };
}

export function sameTreeStructure(a: TreeStructure | null, b: TreeStructure | null) {
  return (
    a === b ||
    Boolean(
      a &&
      b &&
      a.nodes.length === b.nodes.length &&
      a.nodes.every((node, index) => {
        const other = b.nodes[index];

        return (
          node.id === other.id &&
          node.parentId === other.parentId &&
          node.primaryChildId === other.primaryChildId &&
          node.childIds.length === other.childIds.length &&
          node.childIds.every((id, child) => id === other.childIds[child])
        );
      }),
    )
  );
}
