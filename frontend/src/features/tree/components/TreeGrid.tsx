import { TREE_METRICS } from '@/features/tree/lib/treeMetrics';
import { memo } from 'react';

const id = 'tree-grid-pattern';
const gridStroke = 'var(--gt-tree-grid-muted)';

export const TreeGrid = memo(function TreeGrid() {
  const gridSize = TREE_METRICS.columnSpacing / 2;

  return (
    <>
      <defs>
        <pattern id={id} width={gridSize} height={gridSize} patternUnits="userSpaceOnUse">
          <circle cx={1} cy={1} r={0.8} fill={gridStroke} />
        </pattern>
      </defs>
      <rect
        x={-10000}
        y={-10000}
        width={20000}
        height={20000}
        fill={`url(#${id})`}
        pointerEvents="none"
      />
    </>
  );
});
