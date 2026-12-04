import { useHoverPreview } from '@/features/exploration/hooks/useHoverPreview';
import { useCallback, type MouseEvent } from 'react';

export function useTreeHoverPreview(id: string) {
  const { enter, leave } = useHoverPreview(140, 250);

  const onMouseEnter = useCallback(
    (event: MouseEvent<SVGElement>) => {
      // Moving across nodes and edges while dragging must not start previews.
      if (event.buttons === 0) {
        enter(id);
      }
    },
    [enter, id],
  );

  return { onMouseEnter, onMouseLeave: leave };
}
