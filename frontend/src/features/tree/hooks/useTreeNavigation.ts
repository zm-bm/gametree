import { useAppSelector } from '@/app/hooks';
import {
  selectCurrentId,
  selectFoldedBranchIds,
  selectTreeNodeMap,
} from '@/features/exploration/selectors';
import {
  initialCameraState,
  planCamera,
  planCameraIntent,
  shiftTranslation,
  type CameraIntent,
  type CameraPlan,
} from '@/features/tree/lib/camera';
import type { SafeAreaReservedRect } from '@/features/tree/lib/safeAreaCamera';
import type { Point } from '@/features/tree/lib/svgMath';
import { selectCurrentLayoutNode, selectTreeLayout } from '@/features/tree/selectors';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import type { TransformMatrix } from '@visx/zoom/lib/types';
import { useCallback, useLayoutEffect, useMemo, useRef, type RefObject } from 'react';

const EMPTY_RECTS: SafeAreaReservedRect[] = [];
// Critically damped motion. At 26/s a pan from rest covers 95% of its distance in ~180ms.
const PAN_RATE = 26;

function advanceAxis(position: number, target: number, velocity: number, seconds: number) {
  const offset = position - target;
  const slope = velocity + PAN_RATE * offset;
  const decay = Math.exp(-PAN_RATE * seconds);
  return {
    position: target + (offset + slope * seconds) * decay,
    velocity: (velocity - PAN_RATE * slope * seconds) * decay,
  };
}

interface CameraPort {
  initialTransformMatrix: TransformMatrix;
  setTransformMatrix(matrix: TransformMatrix): void;
}

interface TreeNavigationOptions {
  zoom: CameraPort;
  transformRef: React.MutableRefObject<TransformMatrix>;
  width: number;
  height: number;
  safeAreaRects?: SafeAreaReservedRect[];
  viewportRef?: RefObject<HTMLElement>;
}

export function useTreeNavigation({
  zoom,
  transformRef,
  width,
  height,
  safeAreaRects = EMPTY_RECTS,
  viewportRef,
}: TreeNavigationOptions) {
  const currentId = useAppSelector(selectCurrentId);
  const node = useAppSelector(selectCurrentLayoutNode);
  const layout = useAppSelector(selectTreeLayout);
  const data = useAppSelector(selectTreeNodeMap);
  const folded = useAppSelector(selectFoldedBranchIds);

  const foldKey = useMemo(() => JSON.stringify(Object.keys(folded).sort()), [folded]);

  const cameraState = useRef(initialCameraState());
  const pan = useRef<{ frame: number; target: TransformMatrix } | null>(null);
  const reducedMotion = useReducedMotion();

  const view = useMemo(
    () => ({
      width,
      height,
      currentId,
      node,
      layout,
      data,
      controls: safeAreaRects,
      foldKey,
      initialScale: {
        x: zoom.initialTransformMatrix.scaleX,
        y: zoom.initialTransformMatrix.scaleY,
      },
    }),
    [
      width,
      height,
      currentId,
      node,
      layout,
      data,
      safeAreaRects,
      foldKey,
      zoom.initialTransformMatrix.scaleX,
      zoom.initialTransformMatrix.scaleY,
    ],
  );

  const setTransformMatrix = zoom.setTransformMatrix;
  const apply = useCallback(
    (matrix: TransformMatrix) => {
      transformRef.current = matrix;
      setTransformMatrix(matrix);
    },
    [transformRef, setTransformMatrix],
  );

  const stopPan = useCallback(() => {
    if (pan.current) {
      cancelAnimationFrame(pan.current.frame);
      pan.current = null;
    }
  }, []);

  useLayoutEffect(() => stopPan, [stopPan]);
  useLayoutEffect(() => {
    if (reducedMotion && pan.current) {
      const { target } = pan.current;
      stopPan();
      apply(target);
    }
  }, [reducedMotion, stopPan, apply]);

  const execute = useCallback(
    ({ state, matrix: target, animatePan, layoutShift }: CameraPlan) => {
      cameraState.current = state;
      if (!target) return;
      if (!animatePan || reducedMotion) {
        stopPan();
        apply(target);
        return;
      }

      // Repacking changes world coordinates instantly. Keep the move at the
      // same screen pixel, then continue toward the updated framing.
      if (layoutShift) apply(shiftTranslation(transformRef.current, layoutShift));
      if (pan.current) {
        pan.current.target = target;
        return;
      }
      const from = transformRef.current;
      if (from.translateX === target.translateX && from.translateY === target.translateY) return;
      let last = performance.now();
      let vx = 0;
      let vy = 0;
      const tick = (now: number) => {
        const seconds = Math.max(0, (now - last) / 1000);
        last = now;
        const current = transformRef.current;
        const goal = active.target;
        const x = advanceAxis(current.translateX, goal.translateX, vx, seconds);
        const y = advanceAxis(current.translateY, goal.translateY, vy, seconds);
        vx = x.velocity;
        vy = y.velocity;
        if (
          Math.hypot(x.position - goal.translateX, y.position - goal.translateY) < 0.25 &&
          Math.hypot(vx, vy) < 5
        ) {
          pan.current = null;
          apply(goal);
          return;
        }
        active.frame = requestAnimationFrame(tick);
        apply({ ...goal, translateX: x.position, translateY: y.position });
      };
      const active = { target, frame: requestAnimationFrame(tick) };
      pan.current = active;
    },
    [apply, reducedMotion, stopPan, transformRef],
  );

  useLayoutEffect(() => {
    // ResizeObserver reports the new size after the layout commit. Avoid camera
    // work against the old canvas while a tray/dock/filter transition settles.
    const actual = viewportRef?.current?.getBoundingClientRect();

    if (
      actual &&
      (Math.abs(actual.width - width) > 0.5 || Math.abs(actual.height - height) > 0.5)
    ) {
      return;
    }

    const previous = cameraState.current;
    if (previous.foldKey !== view.foldKey) stopPan();
    // Refine the planned destination as replies load, independently of how
    // far along the pan happens to be when the response arrives.
    const basis =
      previous.anchor?.id === view.node?.id && pan.current
        ? pan.current.target
        : transformRef.current;
    execute(planCamera(previous, view, basis));
  }, [execute, view, transformRef, viewportRef, width, height, stopPan]);

  const intent = useCallback(
    (command: CameraIntent) => {
      if (command.kind !== 'center') stopPan();
      execute(planCameraIntent(cameraState.current, view, transformRef.current, command));
    },
    [execute, stopPan, view, transformRef],
  );

  return {
    interruptCamera: useCallback(() => intent({ kind: 'manual' }), [intent]),
    centerCurrent: useCallback(() => intent({ kind: 'center' }), [intent]),
    revealCurrent: useCallback(() => intent({ kind: 'reveal' }), [intent]),
    handleZoom: useCallback(
      (direction: 'in' | 'out') => intent({ kind: direction === 'in' ? 'zoom-in' : 'zoom-out' }),
      [intent],
    ),
    panTo: useCallback((point: Point) => intent({ kind: 'pan', point }), [intent]),
  };
}
