import { useTreeZoom } from '@/features/tree/context/ZoomContext';
import { useAppSelector } from '@/app/hooks';
import {
  memo,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  useLayoutEffect,
  type PointerEvent,
  type KeyboardEvent,
} from 'react';
import { FaChevronDown, FaChevronUp } from 'react-icons/fa';

import { selectCurrentId } from '@/features/exploration/selectors';
import '@/features/tree/components/Overlays/TreeMinimap.css';
import { TreeDimensionsContext } from '@/features/tree/context/TreeDimensionsContext';
import {
  boundsFromPoints,
  fitBounds,
  fromSvgPoint,
  svgMatrix,
  toSvgRect,
  treeViewportCenter,
  treeViewportRect,
  type Point,
} from '@/features/tree/lib/svgMath';
import type { TreeLayout, TreeLayoutLink } from '@/features/tree/types';

interface TreeMinimapProps {
  layout: TreeLayout | null;
  onPan: (point: Point) => void;
  compact?: boolean;
  onCompactFocus?: () => void;
}

const storageKey = 'gtMinimapCollapsed';

const outlinePath = (links: readonly TreeLayoutLink[]) =>
  links
    .map(({ source, target }) => {
      const middle = (source.x + target.x) / 2;

      return `M${source.x},${source.y}C${middle},${source.y} ${middle},${target.y} ${target.x},${target.y}`;
    })
    .join(' ');

export const TreeMinimap = memo(function TreeMinimap({
  layout,
  onPan,
  compact = false,
  onCompactFocus,
}: TreeMinimapProps) {
  const { width, height } = useContext(TreeDimensionsContext);
  const { zoom } = useTreeZoom();
  const currentId = useAppSelector(selectCurrentId);
  const mapRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ pointerId: number; offset: Point } | null>(null);
  const [dragging, setDragging] = useState(false);

  const endDrag = useCallback((pointerId?: number) => {
    const active = drag.current;

    if (!active || (pointerId !== undefined && active.pointerId !== pointerId)) {
      return;
    }

    drag.current = null;
    setDragging(false);

    if (mapRef.current?.hasPointerCapture(active.pointerId)) {
      mapRef.current.releasePointerCapture(active.pointerId);
    }
  }, []);

  const mapFocused = useRef(false);

  useLayoutEffect(() => {
    if (compact && mapFocused.current) {
      mapFocused.current = false;
      onCompactFocus?.();
    }
  }, [compact, onCompactFocus]);

  const [collapsedPreference, setCollapsed] = useState<boolean | null>(() => {
    try {
      const stored = localStorage.getItem(storageKey);

      return stored === null ? null : stored === '1';
    } catch {
      return null;
    }
  });

  const collapsed = compact || (collapsedPreference ?? height < 400);
  const mapWidth = width < 640 ? 144 : 240;
  // An explicitly opened map must still leave tree content visible on short canvases.
  const mapHeight = Math.min(width < 640 ? 96 : 160, Math.max(28, Math.floor(height / 3)));

  const geometry = useMemo(() => {
    if (!layout || collapsed) {
      return null;
    }

    const bounds = boundsFromPoints(layout.nodes);

    if (!bounds) {
      return null;
    }

    const transform = fitBounds(
      {
        left: bounds.left - 24,
        right: bounds.right + 24,
        top: bounds.top - 24,
        bottom: bounds.bottom + 24,
      },
      { width: mapWidth, height: mapHeight },
      0.9,
    );
    const { links } = layout;

    return { transform, branches: outlinePath(links), links };
  }, [layout, collapsed, mapWidth, mapHeight]);

  const route = useMemo(
    () =>
      geometry
        ? outlinePath(
            geometry.links.filter(
              (link) => link.target.id === currentId || currentId.startsWith(`${link.target.id},`),
            ),
          )
        : '',
    [geometry, currentId],
  );

  const current = layout?.byId[currentId];
  const viewport = geometry
    ? toSvgRect(treeViewportRect(zoom.transformMatrix, { width, height }), geometry.transform)
    : null;

  // A resize or topology change can change the map transform beneath the pointer.
  useLayoutEffect(() => {
    endDrag();
  }, [geometry, endDrag]);

  // Pointer coordinates start in screen pixels; undo both SVG and overview transforms.
  const pointerTreePoint = (event: PointerEvent<SVGSVGElement>) => {
    const inverse = event.currentTarget.getScreenCTM()?.inverse();

    if (!geometry || !inverse) {
      return null;
    }

    return fromSvgPoint(
      {
        x: inverse.a * event.clientX + inverse.c * event.clientY + inverse.e,
        y: inverse.b * event.clientX + inverse.d * event.clientY + inverse.f,
      },
      geometry.transform,
    );
  };

  function startDrag(event: PointerEvent<SVGSVGElement>) {
    if (event.button !== 0 || drag.current) {
      return;
    }

    const point = pointerTreePoint(event);

    if (!point) {
      return;
    }

    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });

    const bounds = treeViewportRect(zoom.transformMatrix, { width, height });
    const inside =
      point.x >= bounds.left &&
      point.x <= bounds.left + bounds.width &&
      point.y >= bounds.top &&
      point.y <= bounds.top + bounds.height;
    const center = treeViewportCenter(zoom.transformMatrix, { width, height });

    drag.current = {
      pointerId: event.pointerId,
      offset: inside ? { x: center.x - point.x, y: center.y - point.y } : { x: 0, y: 0 },
    };
    setDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);

    onPan(inside ? center : point);
  }

  function moveDrag(event: PointerEvent<SVGSVGElement>) {
    if (drag.current?.pointerId !== event.pointerId) {
      return;
    }

    const point = pointerTreePoint(event);

    if (point) {
      onPan({ x: point.x + drag.current.offset.x, y: point.y + drag.current.offset.y });
    }
  }

  function panWithKeyboard(event: KeyboardEvent<SVGSVGElement>) {
    const moves: Record<string, Point> = {
      ArrowLeft: { x: -1, y: 0 },
      ArrowRight: { x: 1, y: 0 },
      ArrowUp: { x: 0, y: -1 },
      ArrowDown: { x: 0, y: 1 },
    };
    const direction = moves[event.key];

    if (!direction) {
      return;
    }

    event.preventDefault();

    const center = treeViewportCenter(zoom.transformMatrix, { width, height });

    onPan({
      x: center.x + (direction.x * width) / zoom.transformMatrix.scaleX / 4,
      y: center.y + (direction.y * height) / zoom.transformMatrix.scaleY / 4,
    });
  }

  function toggleCollapsed() {
    const next = !collapsed;

    setCollapsed(next);

    try {
      localStorage.setItem(storageKey, next ? '1' : '0');
    } catch {
      // Storage is optional; the preference still applies for this session.
    }
  }

  // Keep preference state mounted even when all map UI/geometry is unavailable.
  if (compact) {
    return null;
  }

  return (
    <section
      onFocusCapture={() => {
        mapFocused.current = true;
      }}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          mapFocused.current = false;
        }
      }}
      className="gt-minimap gt-tree-panel"
      data-collapsed={collapsed}
      aria-label="Exploration overview"
      style={{ width: collapsed ? undefined : mapWidth }}
    >
      <button
        type="button"
        className="gt-minimap-toggle"
        aria-label="Exploration map"
        aria-expanded={!collapsed}
        title={collapsed ? 'Show minimap' : 'Collapse minimap'}
        onClick={toggleCollapsed}
      >
        {collapsed ? (
          <>
            Map <FaChevronUp aria-hidden="true" />
          </>
        ) : (
          <FaChevronDown aria-hidden="true" />
        )}
      </button>
      {!collapsed && geometry && viewport && (
        <svg
          ref={mapRef}
          data-testid="minimap-svg"
          data-own-navigation
          data-dragging={dragging || undefined}
          role="group"
          aria-label="Pan exploration map; arrow keys move the viewport"
          tabIndex={0}
          width={mapWidth}
          height={mapHeight}
          viewBox={`0 0 ${mapWidth} ${mapHeight}`}
          onPointerDown={startDrag}
          onPointerMove={moveDrag}
          onPointerUp={(event) => endDrag(event.pointerId)}
          onPointerCancel={(event) => endDrag(event.pointerId)}
          onLostPointerCapture={(event) => endDrag(event.pointerId)}
          onKeyDown={panWithKeyboard}
        >
          <g transform={svgMatrix(geometry.transform)} fill="none" strokeLinecap="round">
            <path
              d={geometry.branches}
              stroke="var(--gt-text-muted)"
              strokeWidth={1 / geometry.transform.scale}
            />
            <path
              d={route}
              stroke="var(--gt-accent)"
              strokeWidth={1.8 / geometry.transform.scale}
            />
            {current && (
              <circle
                cx={current.x}
                cy={current.y}
                r={3 / geometry.transform.scale}
                fill="var(--gt-accent)"
              />
            )}
          </g>
          <rect
            className="gt-minimap-viewport"
            data-testid="minimap-viewport"
            x={viewport.x}
            y={viewport.y}
            width={viewport.width}
            height={viewport.height}
            fill="var(--gt-accent-soft)"
            stroke="var(--gt-accent)"
            strokeWidth={1}
          />
        </svg>
      )}
    </section>
  );
});
