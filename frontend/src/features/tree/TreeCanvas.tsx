import './TreeCanvas.css';
import { Zoom } from '@visx/zoom';

import { TreeEdgeLegend } from '@/features/tree/components/TreeEdgeLegend';
import { TreeScene } from '@/features/tree/components/TreeScene';
import { useMemo } from 'react';
import { TreeDimensionsContext } from '@/features/tree/context/TreeDimensionsContext';
import { ZoomProvider } from '@/features/tree/context/ZoomProvider';
import { useStableParentSize } from '@/features/tree/hooks/useStableParentSize';
import { treeZoomConfig } from '@/features/tree/lib/zoomConfig';

const TreeCanvas = () => {
  const { parentRef, width, height } = useStableParentSize();
  const dimensions = useMemo(() => ({ width, height }), [width, height]);

  return (
    <section className="gt-map-region" aria-label="Chess tree">
      <div className="gt-map-header">
        <TreeEdgeLegend />
      </div>
      <div ref={parentRef} className="gt-treeview-canvas">
        <TreeDimensionsContext.Provider value={dimensions}>
          <Zoom<SVGSVGElement> width={width} height={height} {...treeZoomConfig}>
            {(zoom) => (
              <ZoomProvider zoom={zoom}>
                <TreeScene />
              </ZoomProvider>
            )}
          </Zoom>
        </TreeDimensionsContext.Provider>
      </div>
    </section>
  );
};

export default TreeCanvas;
