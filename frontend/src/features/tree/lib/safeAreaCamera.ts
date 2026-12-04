import type { TransformMatrix } from '@visx/zoom/lib/types';

import type { BoundsRect, Point, ViewportSize } from '@/features/tree/lib/svgMath';

export type SafeAreaReservedRect = BoundsRect & { margin?: number };

const DEFAULT_RESERVED_RECT_MARGIN = 16;

const isUsableReservedRect = (rect: SafeAreaReservedRect) =>
  rect.right > rect.left && rect.bottom > rect.top;

export function getSafeAreaEdgePadding(viewport: ViewportSize): number {
  return Math.min(viewport.width, viewport.height) < 640 ? 12 : 16;
}

// Aim above the two bottom controls. Precise fitting below can also use the
// open corners when a whole position cannot fit above them at the user's zoom.
export function computeSafeViewport(view: ViewportSize, controls: SafeAreaReservedRect[]) {
  const padding = getSafeAreaEdgePadding(view);
  const left = Math.min(padding, view.width / 2);
  const top = Math.min(padding, view.height / 2);
  const right = view.width - left;
  const minimumHeight = Math.min(96, view.height / 3);
  const controlsTop = controls.reduce(
    (edge, rect) => Math.min(edge, rect.top - (rect.margin ?? DEFAULT_RESERVED_RECT_MARGIN)),
    view.height - top,
  );
  const bottom = Math.max(top + minimumHeight, controlsTop);
  return { left, right, top, bottom, width: right - left, height: bottom - top };
}

export function frameTreePointInSafeArea(
  transformMatrix: TransformMatrix,
  viewport: ViewportSize,
  treePoint: Point,
  reservedRects: SafeAreaReservedRect[],
  anchor: { xRatio: number; yRatio: number },
): TransformMatrix {
  const safeViewport = computeSafeViewport(viewport, reservedRects);

  return {
    ...transformMatrix,
    translateX:
      -treePoint.x * transformMatrix.scaleX +
      safeViewport.left +
      safeViewport.width * anchor.xRatio,
    translateY:
      -treePoint.y * transformMatrix.scaleY +
      safeViewport.top +
      safeViewport.height * anchor.yRatio,
  };
}

/** Translate a readable context above or beside controls; never change the user's scale. */
export function fitTreeBoundsAroundControls(
  transform: TransformMatrix,
  viewport: ViewportSize,
  bounds: BoundsRect,
  reservedRects: SafeAreaReservedRect[],
  {
    verticalClearance = 0,
    edgePadding = getSafeAreaEdgePadding(viewport),
  }: { verticalClearance?: number; edgePadding?: number } = {},
): TransformMatrix | null {
  const padding = edgePadding;
  const controls = reservedRects.filter(isUsableReservedRect);
  const viewportBounds = {
    left: padding,
    top: padding,
    right: viewport.width - padding,
    bottom: viewport.height - padding,
  };
  const screenBounds = {
    left: bounds.left * transform.scaleX + transform.translateX,
    right: bounds.right * transform.scaleX + transform.translateX,
    top: bounds.top * transform.scaleY + transform.translateY,
    bottom: bounds.bottom * transform.scaleY + transform.translateY,
  };

  const fits = (clearance: number) =>
    screenBounds.left >= viewportBounds.left &&
    screenBounds.right <= viewportBounds.right &&
    screenBounds.top - clearance >= viewportBounds.top &&
    screenBounds.bottom + clearance <= viewportBounds.bottom &&
    !controls.some(
      (rect) =>
        screenBounds.left < rect.right &&
        screenBounds.right > rect.left &&
        screenBounds.top - clearance < rect.bottom &&
        screenBounds.bottom + clearance > rect.top,
    );

  if (fits(verticalClearance)) {
    return transform;
  }

  // Both controls sit in bottom corners. Each control top gives one candidate
  // floor. Below that floor, leave horizontal room for whichever controls reach it.
  const floors = [
    viewportBounds.bottom,
    ...controls.map((rect) => rect.top - (rect.margin ?? DEFAULT_RESERVED_RECT_MARGIN)),
  ];
  const regions = floors.map((floor) => {
    const region = { ...viewportBounds, bottom: Math.min(floor, viewportBounds.bottom) };
    for (const rect of controls) {
      const margin = rect.margin ?? DEFAULT_RESERVED_RECT_MARGIN;
      if (region.bottom <= rect.top - margin) continue;
      if (rect.left < viewport.width - rect.right) {
        region.left = Math.max(region.left, rect.right + margin);
      } else {
        region.right = Math.min(region.right, rect.left - margin);
      }
    }
    return region;
  });

  let bestTransform: TransformMatrix | null = null;
  let bestClearance = -1;
  let bestDistance = Infinity;

  for (const region of regions) {
    if (
      (bounds.right - bounds.left) * transform.scaleX > region.right - region.left ||
      (bounds.bottom - bounds.top) * transform.scaleY > region.bottom - region.top
    ) {
      continue;
    }

    const clearance = Math.min(
      verticalClearance,
      (region.bottom - region.top - (bounds.bottom - bounds.top) * transform.scaleY) / 2,
    );
    const candidateTransform = {
      ...transform,
      translateX: Math.max(
        region.left - bounds.left * transform.scaleX,
        Math.min(region.right - bounds.right * transform.scaleX, transform.translateX),
      ),
      translateY: Math.max(
        region.top + clearance - bounds.top * transform.scaleY,
        Math.min(
          region.bottom - clearance - bounds.bottom * transform.scaleY,
          transform.translateY,
        ),
      ),
    };
    const movementDistance = Math.hypot(
      candidateTransform.translateX - transform.translateX,
      candidateTransform.translateY - transform.translateY,
    );

    // Preserve full targets first, then prefer breathing room, then minimal movementDistance.
    if (
      clearance > bestClearance ||
      (clearance === bestClearance && movementDistance < bestDistance)
    ) {
      bestTransform = candidateTransform;
      bestClearance = clearance;
      bestDistance = movementDistance;
    }
  }

  // Preferred margins are soft; retain full targets whenever the actual corners allow it.
  if (!bestTransform && fits(0)) {
    return transform;
  }

  if (
    !bestTransform &&
    controls.some((control) => (control.margin ?? DEFAULT_RESERVED_RECT_MARGIN) > 0)
  ) {
    return fitTreeBoundsAroundControls(
      transform,
      viewport,
      bounds,
      controls.map((control) => ({ ...control, margin: 0 })),
      { verticalClearance, edgePadding },
    );
  }

  if (!bestTransform && padding > 0) {
    return fitTreeBoundsAroundControls(transform, viewport, bounds, controls, {
      verticalClearance,
      edgePadding: 0,
    });
  }

  return bestTransform ?? (fits(0) ? transform : null);
}
