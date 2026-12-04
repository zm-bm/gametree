import type { ProvidedZoom, TransformMatrix } from '@visx/zoom/lib/types';
import type { TreeStructureNode } from '@/features/exploration/types';
import type { Id } from '@/shared/chess/types';

export type TreeLayoutNode = TreeStructureNode & Readonly<{ x: number; y: number }>;

export type TreeLayoutLink = Readonly<{ source: TreeLayoutNode; target: TreeLayoutNode }>;

export type TreeLayout = Readonly<{
  rootId: Id;
  nodes: readonly TreeLayoutNode[];
  byId: Readonly<Record<Id, TreeLayoutNode>>;
  links: readonly TreeLayoutLink[];
}>;

type ZoomState = {
  initialTransformMatrix: TransformMatrix;
  transformMatrix: TransformMatrix;
  isDragging: boolean;
};

export type TreeZoom = Pick<
  ProvidedZoom<SVGSVGElement>,
  'setTransformMatrix' | 'toString' | 'containerRef'
> &
  ZoomState;
