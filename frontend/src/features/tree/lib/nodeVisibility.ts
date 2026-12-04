import type { SafeAreaReservedRect } from '@/features/tree/lib/safeAreaCamera';
import type { ViewportSize } from '@/features/tree/lib/svgMath';
import { treeNodeHitBox } from '@/features/tree/lib/treeMetrics';
import type { TreeLayoutNode } from '@/features/tree/types';
import type { TransformMatrix } from '@visx/zoom/lib/types';

export function nodeHitBounds(node: TreeLayoutNode, san?: string) {
  const box = treeNodeHitBox(san);

  return {
    left: node.x + box.x,
    right: node.x + box.x + box.width,
    top: node.y + box.y,
    bottom: node.y + box.y + box.height,
  };
}

export function nodeIsUnobscured(
  node: TreeLayoutNode,
  transform: TransformMatrix,
  viewport: ViewportSize,
  reserved: readonly SafeAreaReservedRect[],
  san?: string,
) {
  const bounds = nodeHitBounds(node, san);
  const left = bounds.left * transform.scaleX + transform.translateX;
  const right = bounds.right * transform.scaleX + transform.translateX;
  const top = bounds.top * transform.scaleY + transform.translateY;
  const bottom = bounds.bottom * transform.scaleY + transform.translateY;

  return (
    left >= 0 &&
    top >= 0 &&
    right <= viewport.width &&
    bottom <= viewport.height &&
    !reserved.some(
      (rect) => left < rect.right && right > rect.left && top < rect.bottom && bottom > rect.top,
    )
  );
}
