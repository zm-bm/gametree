import type { WheelEvent as ReactWheelEvent } from 'react';

type WheelInput = Pick<WheelEvent, 'deltaX' | 'deltaY' | 'ctrlKey' | 'shiftKey'>;

/** Ctrl-wheel represents a trackpad pinch; ordinary diagonal input follows its dominant axis. */
export function isZoomWheel(event: WheelInput): boolean {
  return (
    event.deltaY !== 0 &&
    (event.ctrlKey || (!event.shiftKey && Math.abs(event.deltaY) > Math.abs(event.deltaX)))
  );
}

export const MIN_ZOOM_SCALE = 0.5;
export const MAX_ZOOM_SCALE = 4;

export const treeZoomConfig = {
  scaleXMin: MIN_ZOOM_SCALE,
  scaleYMin: MIN_ZOOM_SCALE,
  scaleXMax: MAX_ZOOM_SCALE,
  scaleYMax: MAX_ZOOM_SCALE,

  wheelDelta: (event: WheelEvent | ReactWheelEvent) => {
    const step = 0.06;
    const factor = isZoomWheel(event) ? (event.deltaY < 0 ? 1 + step : 1 - step) : 1;

    return {
      scaleX: factor,
      scaleY: factor,
    };
  },

  initialTransformMatrix: {
    translateX: 0,
    translateY: 0,
    scaleX: 1,
    scaleY: 1,
    skewX: 0,
    skewY: 0,
  },
};
