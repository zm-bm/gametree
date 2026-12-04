import { memo, useCallback, type Ref } from 'react';
import { FaCrosshairs, FaMinus, FaPlus } from 'react-icons/fa';
import { MAX_ZOOM_SCALE, MIN_ZOOM_SCALE } from '@/features/tree/lib/zoomConfig';
import './TreeZoomControls.css';

const buttonClass =
  'inline-flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--gt-accent)] gt-treeview-hoverable';
const iconClass = 'h-4 w-4';

interface TreeZoomControlsProps {
  handleZoom: (direction: 'in' | 'out') => void;
  onCenterCurrent: () => void;
  scale: number;
  centerButtonRef?: Ref<HTMLButtonElement>;
}

export const TreeZoomControls = memo(function TreeZoomControls({
  handleZoom,
  onCenterCurrent,
  scale,
  centerButtonRef,
}: TreeZoomControlsProps) {
  const zoomIn = useCallback(() => handleZoom('in'), [handleZoom]);
  const zoomOut = useCallback(() => handleZoom('out'), [handleZoom]);

  return (
    <div className="gt-camera-controls" role="group" aria-label="Tree view controls">
      <button
        ref={centerButtonRef}
        type="button"
        className={`${buttonClass} gt-tree-panel`}
        onClick={onCenterCurrent}
        aria-label="Center current"
        title="Center current position"
      >
        <FaCrosshairs className={iconClass} />
      </button>
      <div className="gt-zoom-controls">
        <button
          type="button"
          className={`${buttonClass} gt-tree-panel`}
          onClick={zoomIn}
          disabled={scale >= MAX_ZOOM_SCALE}
          aria-label="Zoom in"
          title="Zoom in"
        >
          <FaPlus className={iconClass} />
        </button>
        <button
          type="button"
          className={`${buttonClass} gt-tree-panel`}
          onClick={zoomOut}
          disabled={scale <= MIN_ZOOM_SCALE}
          aria-label="Zoom out"
          title="Zoom out"
        >
          <FaMinus className={iconClass} />
        </button>
      </div>
    </div>
  );
});
