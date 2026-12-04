import type { TreeViewportRect } from '@/features/tree/lib/svgMath';
import type { TreeLayoutLink, TreeLayoutNode } from '@/features/tree/types';

// Keep a margin around the viewport so markers and ribbon widths never pop at its edge.
const OVERSCAN = 80;

export function visibleGeometry(
  nodes: readonly TreeLayoutNode[],
  links: readonly TreeLayoutLink[],
  viewport: TreeViewportRect,
) {
  const left = viewport.left - OVERSCAN;
  const right = viewport.left + viewport.width + OVERSCAN;
  const top = viewport.top - OVERSCAN;
  const bottom = viewport.top + viewport.height + OVERSCAN;

  return {
    nodes: nodes.filter(
      (node) => node.x >= left && node.x <= right && node.y >= top && node.y <= bottom,
    ),
    // The cubic ribbons stay within their endpoints' bounding box, plus their width.
    // Keep crossing edges even when both endpoints are outside the viewport.
    links: links.filter(
      ({ source, target }) =>
        Math.max(source.x, target.x) >= left &&
        Math.min(source.x, target.x) <= right &&
        Math.max(source.y, target.y) >= top &&
        Math.min(source.y, target.y) <= bottom,
    ),
  };
}
