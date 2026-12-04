import { useLayoutEffect, useRef, useState } from 'react';
import type { SafeAreaReservedRect } from '../lib/safeAreaCamera';
import { COMPACT_TREE_HEIGHT } from '../lib/treeMetrics';

// These controls are separate obstructions. Combining their bounds would reserve
// the entire bottom strip and unnecessarily reduce the camera's usable area.
export function useTreeControls(width: number, height: number) {
  const sceneRef = useRef<HTMLDivElement>(null);
  const bottomLeftControlsRef = useRef<HTMLDivElement>(null);
  const bottomRightControlsRef = useRef<HTMLDivElement>(null);
  const [safeAreaRects, setSafeAreaRects] = useState<SafeAreaReservedRect[]>([]);
  const compact = height < COMPACT_TREE_HEIGHT;

  useLayoutEffect(() => {
    const sceneElement = sceneRef.current;
    if (!sceneElement) return;
    const controls = [bottomLeftControlsRef.current, bottomRightControlsRef.current];

    const measure = () => {
      const scene = sceneElement.getBoundingClientRect();
      const measured: SafeAreaReservedRect[] = [];

      for (const element of controls) {
        if (!element) {
          continue;
        }

        const rect = element.getBoundingClientRect();
        const left = Math.max(0, rect.left - scene.left);
        const top = Math.max(0, rect.top - scene.top);
        const right = Math.min(scene.width, rect.right - scene.left);
        const bottom = Math.min(scene.height, rect.bottom - scene.top);

        if (right > left && bottom > top) {
          measured.push({
            left,
            top,
            right,
            bottom,
            margin: compact ? 8 : 16,
          });
        }
      }

      setSafeAreaRects((current) =>
        JSON.stringify(current) === JSON.stringify(measured) ? current : measured,
      );
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(sceneElement);
    for (const element of controls) {
      if (element) observer.observe(element);
    }

    return () => observer.disconnect();
  }, [width, height, compact]);

  return { sceneRef, bottomLeftControlsRef, bottomRightControlsRef, safeAreaRects, compact };
}
