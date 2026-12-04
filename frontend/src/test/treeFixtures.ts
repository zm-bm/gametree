import type { Point } from '@/features/tree/lib/svgMath';
import type { TransformMatrix } from '@visx/zoom/lib/types';
import type { TreeLayout, TreeLayoutNode, TreeZoom } from '@/features/tree/types';

export function createTestTransformMatrix(
  scale = 2,
  translateX = 0,
  translateY = 0,
): TransformMatrix {
  return {
    translateX,
    translateY,
    scaleX: scale,
    scaleY: scale,
    skewX: 0,
    skewY: 0,
  };
}

export function createTestZoom(scale = 2, translateX = 0, translateY = 0): TreeZoom {
  const transformMatrix = createTestTransformMatrix(scale, translateX, translateY);

  return {
    transformMatrix,
    initialTransformMatrix: transformMatrix,
    isDragging: false,

    setTransformMatrix: () => {},

    toString: () => `matrix(${scale},0,0,${scale},${translateX},${translateY})`,
    containerRef: { current: null },
  };
}

export function createTestLayoutNode(overrides: Partial<TreeLayoutNode> = {}): TreeLayoutNode {
  return {
    id: '',
    x: 0,
    y: 0,
    parentId: null,
    childIds: [],
    primaryChildId: overrides.childIds?.[Math.floor(overrides.childIds.length / 2)] ?? null,
    ...overrides,
  };
}

export function createTestTreeLayout(
  nodes: readonly TreeLayoutNode[] = [createTestLayoutNode()],
): TreeLayout {
  const byId = Object.fromEntries(nodes.map((node) => [node.id, node]));

  return {
    rootId: nodes[0].id,
    nodes,
    byId,
    links: nodes
      .filter((node) => node.parentId !== null)
      .map((node) => ({ source: byId[node.parentId!], target: node })),
  };
}

export function projectTreePoint(transformMatrix: TransformMatrix, treePoint: Point): Point {
  return {
    x: treePoint.x * transformMatrix.scaleX + transformMatrix.translateX,
    y: treePoint.y * transformMatrix.scaleY + transformMatrix.translateY,
  };
}
