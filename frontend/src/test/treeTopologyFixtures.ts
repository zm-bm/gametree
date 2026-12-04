import type { TreeStructure, TreeStructureNode } from '@/features/exploration/types';

/** An asymmetric explored family: the middle child needs much more room than its siblings. */
export function asymmetricTree(): TreeStructure {
  return treeFromReplies({
    '': ['d4', 'e4', 'Nf3'],
    d4: ['Nf6', 'd5'],
    e4: ['d5', 'g6', 'Nc6', 'e6', 'c5', 'e5', 'c6', 'b6'],
    'e4,c5': ['c3', 'Nf3', 'Nc3'],
  });
}

export function treeFromReplies(families: Record<string, string[]>): TreeStructure {
  const nodes: TreeStructureNode[] = [];
  const pending = [{ id: '', parentId: null as string | null }];

  while (pending.length) {
    const { id, parentId } = pending.pop()!;
    const childIds = (families[id] ?? []).map((move) => (id ? `${id},${move}` : move));

    nodes.push({
      id,
      parentId,
      childIds,
      primaryChildId: childIds[Math.floor(childIds.length / 2)] ?? null,
    });
    childIds
      .slice()
      .reverse()
      .forEach((child) => pending.push({ id: child, parentId: id }));
  }

  return { rootId: '', nodes, byId: Object.fromEntries(nodes.map((node) => [node.id, node])) };
}
