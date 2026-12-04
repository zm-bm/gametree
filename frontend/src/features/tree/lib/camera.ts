import type { TreeStore } from '@/features/exploration/types';
import type { TreeLayout, TreeLayoutNode } from '@/features/tree/types';
import type { TransformMatrix } from '@visx/zoom/lib/types';
import { nodeHitBounds } from './nodeVisibility';
import {
  computeSafeViewport,
  fitTreeBoundsAroundControls,
  frameTreePointInSafeArea,
  type SafeAreaReservedRect,
} from './safeAreaCamera';
import { centerTreePoint, zoomAtPoint, type BoundsRect, type Point } from './svgMath';
import { MAX_ZOOM_SCALE, MIN_ZOOM_SCALE } from './zoomConfig';

const ZOOM_BUTTON_SCALE_STEP = 1.3;
const PAN_TARGET_X_RATIO = 1 / 3;
const PAN_TARGET_Y_RATIO = 1 / 2;

type CameraMode = 'opening' | 'center' | 'reveal' | 'manual';

type Anchor = { id: string; x: number; y: number };

interface CameraState {
  mode: CameraMode;
  anchor: Anchor | null;
  layout: TreeLayout | null;
  viewportKey: string;
  controls: SafeAreaReservedRect[];
  familyKey: string;
  foldKey: string;
}

export interface CameraView {
  width: number;
  height: number;
  currentId: string;
  node: TreeLayoutNode | null;
  layout: TreeLayout | null;
  data: TreeStore;
  controls: SafeAreaReservedRect[];
  initialScale: { x: number; y: number };
  foldKey?: string;
}

export type CameraPlan = {
  state: CameraState;
  matrix?: TransformMatrix;
  animatePan?: boolean;
  layoutShift?: Point;
};

export type CameraIntent =
  { kind: 'manual' | 'center' | 'reveal' | 'zoom-in' | 'zoom-out' } | { kind: 'pan'; point: Point };

export const initialCameraState = (): CameraState => ({
  mode: 'opening',
  anchor: null,
  layout: null,
  viewportKey: '',
  controls: [],
  familyKey: '',
  foldKey: '',
});

const viewportKey = (view: CameraView) => `${view.width}|${view.height}`;

function positionContext(view: CameraView) {
  const node = view.node;

  if (!node) {
    return null;
  }

  const current = nodeHitBounds(node, view.data[node.id]?.move?.san);
  const primary = node.primaryChildId === null ? null : view.layout?.byId[node.primaryChildId];
  const child = primary ? nodeHitBounds(primary, view.data[primary.id]?.move?.san) : current;
  const bounds: BoundsRect = {
    left: Math.min(current.left, child.left),
    right: Math.max(current.right, child.right),
    top: Math.min(current.top, child.top),
    bottom: Math.max(current.bottom, child.bottom),
  };

  return {
    current,
    bounds,
    key: [primary?.id ?? '', bounds.left, bounds.top, bounds.right, bounds.bottom].join('|'),
  };
}

function fitPosition(view: CameraView, matrix: TransformMatrix): TransformMatrix {
  const context = positionContext(view);

  if (!context) {
    return matrix;
  }

  // Keep branching context in screen pixels; relax it before losing the primary child.
  const options = { verticalClearance: Math.min(96, view.height / 6) };
  const fit = (bounds: BoundsRect) =>
    fitTreeBoundsAroundControls(matrix, view, bounds, view.controls, options);

  return fit(context.bounds) ?? fit(context.current) ?? matrix;
}

export const shiftTranslation = (matrix: TransformMatrix, shift: Point): TransformMatrix => ({
  ...matrix,
  translateX: matrix.translateX + shift.x,
  translateY: matrix.translateY + shift.y,
});

function framePosition(
  view: CameraView,
  matrix: TransformMatrix,
  opening = false,
): TransformMatrix {
  const node = view.node;

  if (!node) {
    return matrix;
  }

  const base = opening
    ? { ...matrix, scaleX: view.initialScale.x, scaleY: view.initialScale.y }
    : matrix;
  const target = frameTreePointInSafeArea(base, view, node, view.controls, {
    xRatio: PAN_TARGET_X_RATIO,
    yRatio: PAN_TARGET_Y_RATIO,
  });

  return fitPosition(view, target);
}

// Follow horizontally; pan vertically only to the nearest edge of the middle
// third of usable height. Control clearance can override this preferred band.
function followPosition(view: CameraView, matrix: TransformMatrix): TransformMatrix {
  if (!view.node) {
    return matrix;
  }

  const safe = computeSafeViewport(view, view.controls);
  const screenY = view.node.y * matrix.scaleY + matrix.translateY;
  const targetY = Math.max(
    safe.top + safe.height / 3,
    Math.min(safe.top + (safe.height * 2) / 3, screenY),
  );
  const anchored = {
    ...matrix,
    translateX: safe.left + safe.width * PAN_TARGET_X_RATIO - view.node.x * matrix.scaleX,
    translateY: matrix.translateY + targetY - screenY,
  };

  return fitPosition(view, anchored);
}

export function planCamera(
  state: CameraState,
  view: CameraView,
  matrix: TransformMatrix,
): CameraPlan {
  const node = view.node;
  if (!node || view.width <= 0 || view.height <= 0) {
    return { state };
  }

  const next = {
    mode: state.mode,
    anchor: { id: node.id, x: node.x, y: node.y },
    layout: view.layout,
    viewportKey: viewportKey(view),
    controls: view.controls,
    familyKey: positionContext(view)?.key ?? '',
    foldKey: view.foldKey ?? '',
  };
  const previous = state.anchor;
  if (!previous) {
    next.mode = view.currentId === '' ? 'opening' : 'center';
    return { state: next, matrix: framePosition(view, matrix, next.mode === 'opening') };
  }
  const selected = previous.id !== node.id;
  // Pin the clicked move across repacking. A newly inserted move has no old
  // coordinates, so anchor its approach to the previously selected move.
  const before = selected ? (state.layout?.byId[node.id] ?? previous) : previous;
  const after = before.id === node.id ? node : view.layout?.byId[before.id];
  const layoutShift =
    after && (after.x !== before.x || after.y !== before.y)
      ? { x: (before.x - after.x) * matrix.scaleX, y: (before.y - after.y) * matrix.scaleY }
      : undefined;
  const base = layoutShift ? shiftTranslation(matrix, layoutShift) : matrix;
  if (selected) {
    next.mode = 'reveal';
    return { state: next, matrix: followPosition(view, base), animatePan: true, layoutShift };
  }

  const resized = state.viewportKey !== next.viewportKey || state.controls !== next.controls;
  // Folding keeps the selected node in place. Browsing retains the user's framing.
  if (state.mode === 'manual' || (!resized && state.foldKey !== next.foldKey)) {
    return { state: next, matrix: layoutShift ? base : undefined };
  }
  if (!layoutShift && !resized && state.familyKey === next.familyKey) {
    return { state: next };
  }
  return {
    state: next,
    layoutShift,
    animatePan: !resized && state.mode !== 'opening',
    matrix:
      state.mode === 'reveal'
        ? followPosition(view, base)
        : framePosition(view, base, state.mode === 'opening'),
  };
}

export function planCameraIntent(
  state: CameraState,
  view: CameraView,
  matrix: TransformMatrix,
  intent: CameraIntent,
): CameraPlan {
  if (intent.kind === 'center' || intent.kind === 'reveal') {
    return view.node
      ? {
          state: { ...state, mode: intent.kind },
          animatePan: intent.kind === 'center',
          matrix:
            intent.kind === 'center' ? framePosition(view, matrix) : followPosition(view, matrix),
        }
      : { state };
  }

  const manual: CameraState = { ...state, mode: 'manual' };
  if (intent.kind === 'manual') return { state: manual };
  if (intent.kind === 'pan')
    return { state: manual, matrix: centerTreePoint(matrix, view, intent.point) };

  const factor = intent.kind === 'zoom-in' ? ZOOM_BUTTON_SCALE_STEP : 1 / ZOOM_BUTTON_SCALE_STEP;
  const scale = Math.max(MIN_ZOOM_SCALE, Math.min(MAX_ZOOM_SCALE, matrix.scaleX * factor));
  return {
    state: manual,
    matrix:
      scale === matrix.scaleX
        ? undefined
        : {
            ...zoomAtPoint(
              matrix,
              { x: view.width / 2, y: view.height / 2 },
              scale / matrix.scaleX,
            ),
            scaleX: scale,
            scaleY: scale,
          },
  };
}
