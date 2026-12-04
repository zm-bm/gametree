import type { TreeStructure } from '@/features/exploration/types';
import type { TreeLayout, TreeLayoutLink } from '../types';
import { TREE_METRICS } from './treeMetrics';

interface Family {
  rootRow: number;
  // Occupied rows at each depth, deepest column first so adding a parent is a push.
  columns: { top: number; bottom: number }[];
}

// Stack two families with one row of clearance wherever they share a column.
// Both roots end up in the coordinate system of the longer outline.
function stackFamilies(upper: Family, lower: Family) {
  const above = upper.columns;
  const below = lower.columns;
  const overlap = Math.min(above.length, below.length);
  let shift = -Infinity;
  for (let depth = 0; depth < overlap; depth++) {
    const upperBottom = above[above.length - 1 - depth].bottom;
    const lowerTop = below[below.length - 1 - depth].top;
    shift = Math.max(shift, upperBottom + 1 - lowerTop);
  }

  // Reuse the longer outline. Only the outside edge of each shared column changes.
  if (above.length >= below.length) {
    const start = above.length - overlap;
    for (let i = 0; i < overlap; i++) above[start + i].bottom = below[i].bottom + shift;
    lower.rootRow += shift;
    lower.columns = above;
  } else {
    const start = below.length - overlap;
    for (let i = 0; i < overlap; i++) below[start + i].top = above[i].top - shift;
    upper.rootRow -= shift;
    upper.columns = below;
  }
}

export function createTreeLayout(
  structure: TreeStructure | null,
  metrics: { rowSpacing: number; columnSpacing: number } = TREE_METRICS,
): TreeLayout | null {
  if (!structure) return null;

  const root = { ...structure.byId[structure.rootId], x: 0, y: 0 };
  const nodes = [root];
  const byId: Record<string, typeof root> = { [root.id]: root };
  const links: TreeLayoutLink[] = [];
  for (let i = 0; i < nodes.length; i++) {
    const parent = nodes[i];
    for (const id of parent.childIds) {
      const child = {
        ...structure.byId[id],
        x: parent.x + metrics.columnSpacing,
        y: 0,
      };
      nodes.push(child);
      byId[id] = child;
      links.push({ source: parent, target: child });
    }
  }

  // Pack descendants first. The primary reply shares its parent's row. Work
  // outward from it so a distant sibling only moves the families it crowds.
  const families = new Map<string, Family>();
  for (let i = nodes.length - 1; i >= 0; i--) {
    const { id, childIds, primaryChildId } = nodes[i];
    if (primaryChildId === null) {
      families.set(id, { rootRow: 0, columns: [{ top: 0, bottom: 0 }] });
      continue;
    }
    const family = families.get(primaryChildId)!;
    const primary = childIds.indexOf(primaryChildId);
    for (const direction of [-1, 1]) {
      for (let j = primary + direction; j >= 0 && j < childIds.length; j += direction) {
        const childId = childIds[j];
        const sibling = families.get(childId)!;
        if (direction < 0) stackFamilies(sibling, family);
        else stackFamilies(family, sibling);
        byId[childId].y = (sibling.rootRow - family.rootRow) * metrics.rowSpacing;
      }
    }
    family.columns.push({ top: family.rootRow, bottom: family.rootRow });
    families.set(id, family);
    for (const childId of childIds) families.delete(childId);
  }

  // The pass above records a child's offset from its parent. Resolve those
  // offsets in breadth-first order to publish world coordinates.
  for (const node of nodes) {
    if (node.parentId !== null) node.y += byId[node.parentId].y;
  }
  return { rootId: root.id, nodes, byId, links };
}
