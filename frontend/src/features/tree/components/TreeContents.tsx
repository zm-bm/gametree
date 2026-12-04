import './TreeContents.css';
import { useTreeZoom } from '@/features/tree/context/ZoomContext';
import { useAppSelector } from '@/app/hooks';
import { selectCurrentVisibleId, selectTreeNodeMap } from '@/features/exploration/selectors';
import { TreeLink } from '@/features/tree/components/TreeLink';
import { TreeNode } from '@/features/tree/components/TreeNode/TreeNode';
import { TreeDimensionsContext } from '@/features/tree/context/TreeDimensionsContext';
import { useTreeFocus } from '@/features/tree/hooks/useTreeFocus';
import { nodeIsUnobscured } from '@/features/tree/lib/nodeVisibility';
import type { SafeAreaReservedRect } from '@/features/tree/lib/safeAreaCamera';
import { treeViewportRect } from '@/features/tree/lib/svgMath';
import { visibleGeometry } from '@/features/tree/lib/visibleGeometry';
import type { TreeLayout } from '@/features/tree/types';
import { memo, useContext } from 'react';

const noRects: SafeAreaReservedRect[] = [];

const noReveal = () => {};

interface TreeContentsProps {
  layout: TreeLayout;
  reservedRects?: SafeAreaReservedRect[];
  onRevealCurrent?: () => void;
}

export const TreeContents = memo(function TreeContents({
  layout,
  reservedRects = noRects,
  onRevealCurrent = noReveal,
}: TreeContentsProps) {
  const { zoom } = useTreeZoom();
  const { width, height } = useContext(TreeDimensionsContext);
  const currentId = useAppSelector(selectCurrentVisibleId);
  const data = useAppSelector(selectTreeNodeMap);
  const current = layout.byId[currentId];
  const currentVisible = Boolean(
    current &&
    nodeIsUnobscured(
      current,
      zoom.transformMatrix,
      { width, height },
      reservedRects,
      data[currentId]?.move?.san,
    ),
  );
  const focus = useTreeFocus(layout, currentId, currentVisible, onRevealCurrent);
  const visible = visibleGeometry(
    layout.nodes,
    layout.links,
    treeViewportRect(zoom.transformMatrix, { width, height }),
  );
  const nodes = new Map(visible.nodes.map((node) => [node.id, node]));

  focus.pinned.forEach((id) => {
    if (layout.byId[id]) {
      nodes.set(id, layout.byId[id]);
    }
  });

  return (
    <g
      ref={focus.rootRef}
      data-tree-focus-root=""
      role="group"
      aria-label="Chess tree navigation"
      tabIndex={focus.fallbackTabIndex}
      onFocusCapture={focus.onFocusCapture}
      onBlurCapture={focus.onBlurCapture}
      onKeyDownCapture={focus.onKeyDownCapture}
      onKeyUpCapture={focus.onKeyUpCapture}
    >
      {visible.links.map((link) => (
        <TreeLink key={link.target.id} link={link} scale={zoom.transformMatrix.scaleX} />
      ))}
      {[...nodes.values()].map((node) => (
        <TreeNode
          key={node.id}
          node={node}
          tabIndex={currentVisible && node.id === currentId ? 0 : -1}
        />
      ))}
    </g>
  );
});
