import { useAppDispatch } from '@/app/hooks';
import { toggleBranchFold } from '@/features/exploration/folding';
import { TREE_METRICS } from '@/features/tree/lib/treeMetrics';
import { useLayoutEffect, useRef, useState } from 'react';

export function TreeBranchDisclosure({
  id,
  label,
  folded,
  tabIndex,
  x,
}: {
  id: string;
  label: string;
  folded: boolean;
  tabIndex: number;
  x: number;
}) {
  const dispatch = useAppDispatch();
  const controlRef = useRef<SVGGElement>(null);
  const [pointerFocus, setPointerFocus] = useState(false);

  useLayoutEffect(() => {
    const control = controlRef.current;

    return () => {
      // Filters can leave an unfolded branch without a disclosure to retain focus.
      if (control && document.activeElement === control) {
        control.parentElement
          ?.querySelector<SVGGElement>('.gt-tree-node')
          ?.focus({ preventScroll: true });
      }
    };
  }, []);

  const activate = () => dispatch(toggleBranchFold(id));
  const name = `${folded ? 'Unfold' : 'Fold'} continuations after ${label}`;

  // React capture runs before the canvas's native gesture and click filters.
  return (
    <g
      ref={controlRef}
      className="gt-tree-fold-control"
      data-fold-id={id}
      data-folded={folded}
      data-pointer-focus={pointerFocus || undefined}
      transform={`translate(${x},0)`}
      role="button"
      tabIndex={tabIndex}
      aria-label={name}
      aria-expanded={!folded}
      onPointerDownCapture={(event) => {
        event.stopPropagation();
        // Scripted SVG focus can retain :focus-visible from an earlier keyboard interaction.
        setPointerFocus(true);
        event.currentTarget.focus({ preventScroll: true });
      }}
      onMouseDownCapture={(event) => event.stopPropagation()}
      onMouseUpCapture={(event) => event.stopPropagation()}
      onTouchStartCapture={(event) => event.stopPropagation()}
      onTouchEndCapture={(event) => event.stopPropagation()}
      onClickCapture={(event) => {
        event.stopPropagation();
        activate();
      }}
      onBlur={() => setPointerFocus(false)}
      onKeyDown={(event) => {
        setPointerFocus(false);

        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          event.stopPropagation();

          if (!event.repeat) {
            activate();
          }
        }
      }}
    >
      <rect
        className="gt-tree-fold-target"
        x={0}
        y={-TREE_METRICS.hitTargetSize / 2}
        width={TREE_METRICS.disclosureTargetWidth}
        height={TREE_METRICS.hitTargetSize}
        rx={3}
        fill="transparent"
      />
      <g
        transform={`translate(${(TREE_METRICS.disclosureWidth - TREE_METRICS.markerSize) / 2},-6)`}
        aria-hidden="true"
        pointerEvents="none"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.25}
        strokeLinecap="round"
      >
        <path d={folded ? 'M4 3l3 3-3 3' : 'M3 4l3 3 3-3'} />
      </g>
    </g>
  );
}
