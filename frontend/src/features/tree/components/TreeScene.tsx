import { useTreeZoom } from '@/features/tree/context/ZoomContext';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { useCallback, useContext, useRef } from 'react';

import { dismissPreview } from '@/features/exploration/preview';
import { openingsApi } from '@/features/exploration/api';
import { selectCurrentId } from '@/features/exploration/selectors';
import { TreeErrorOverlays } from '@/features/tree/components/Overlays/TreeErrorOverlays';
import { TreeZoomControls } from '@/features/tree/components/Overlays/TreeZoomControls';
import { TreeMinimap } from '@/features/tree/components/Overlays/TreeMinimap';
import { TreeContents } from '@/features/tree/components/TreeContents';
import { TreeGrid } from '@/features/tree/components/TreeGrid';
import { TreeDimensionsContext } from '@/features/tree/context/TreeDimensionsContext';
import { useTreeNavigation } from '@/features/tree/hooks/useTreeNavigation';
import { useContinuationPreviews } from '@/features/exploration/hooks/useContinuationPreviews';
import { useTreeControls } from '@/features/tree/hooks/useTreeControls';
import { isZoomWheel } from '@/features/tree/lib/zoomConfig';
import { selectTreeLayout } from '@/features/tree/selectors';

export const TreeScene = () => {
  const { height, width } = useContext(TreeDimensionsContext);
  const dispatch = useAppDispatch();

  useContinuationPreviews();

  const { zoom, transformRef } = useTreeZoom();
  const currentNodeId = useAppSelector(selectCurrentId);
  const layout = useAppSelector(selectTreeLayout);
  const hasTree = Boolean(layout);
  const { sceneRef, bottomLeftControlsRef, bottomRightControlsRef, safeAreaRects, compact } =
    useTreeControls(width, height);
  const centerButtonRef = useRef<HTMLButtonElement>(null);
  const restoreMapFocus = useCallback(
    () => centerButtonRef.current?.focus({ preventScroll: true }),
    [],
  );
  const { interruptCamera, handleZoom, centerCurrent, revealCurrent, panTo } = useTreeNavigation({
    zoom,
    transformRef,
    width,
    height,
    safeAreaRects,
    viewportRef: sceneRef,
  });
  const { isError, isFetching, error, refetch } = openingsApi.useGetNodesQuery({
    nodeId: currentNodeId,
  });

  return (
    <div ref={sceneRef} className="relative h-full">
      <svg
        className="touch-none"
        width={width}
        height={height}
        cursor={zoom.isDragging ? 'grabbing' : 'grab'}
        ref={zoom.containerRef}
        onPointerDownCapture={() => dispatch(dismissPreview())}
        onMouseDown={interruptCamera}
        onTouchStart={interruptCamera}
        onWheelCapture={(event) => {
          if (isZoomWheel(event)) {
            interruptCamera();
          }
          // Filter before the native gesture listeners, including zero-delta pinch events.
          else {
            event.stopPropagation();
          }
        }}
        onMouseUp={interruptCamera}
        onTouchEnd={interruptCamera}
      >
        <g transform={zoom.toString()}>
          <TreeGrid />
          {layout && (
            <TreeContents
              layout={layout}
              reservedRects={safeAreaRects}
              onRevealCurrent={revealCurrent}
            />
          )}
        </g>
      </svg>

      <TreeErrorOverlays
        hasTree={hasTree}
        isError={isError}
        isFetching={isFetching}
        error={error}
        onRetry={() => void refetch()}
      />

      <div
        ref={bottomLeftControlsRef}
        data-testid="tree-bottom-left-controls"
        data-horizontal={height < 120}
        data-compact={compact || width < 640}
        className="absolute bottom-2 left-2 z-40"
      >
        <TreeZoomControls
          handleZoom={handleZoom}
          scale={zoom.transformMatrix.scaleX}
          onCenterCurrent={centerCurrent}
          centerButtonRef={centerButtonRef}
        />
      </div>
      <div
        ref={bottomRightControlsRef}
        className="absolute bottom-2 right-2 z-40"
        data-testid="tree-bottom-right-controls"
      >
        <TreeMinimap
          layout={layout}
          onPan={panTo}
          compact={compact}
          onCompactFocus={restoreMapFocus}
        />
      </div>
    </div>
  );
};
