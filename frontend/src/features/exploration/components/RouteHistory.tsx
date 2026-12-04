import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { navigateToId } from '@/features/exploration/navigation';
import { useLayoutEffect, useRef } from 'react';

import '@/features/exploration/components/RouteHistory.css';
import { useHoverPreview } from '@/features/exploration/hooks/useHoverPreview';
import { selectCurrentId, selectMoveRoute } from '@/features/exploration/selectors';

const RouteHistory = () => {
  const dispatch = useAppDispatch();
  const currentId = useAppSelector(selectCurrentId);
  const moveLineTokens = useAppSelector(selectMoveRoute);
  const line = useRef<HTMLElement>(null);
  const { enter, leave } = useHoverPreview(200, 200);

  useLayoutEffect(() => {
    const element = line.current;
    if (!element) return;
    const reveal = () => {
      element.scrollLeft = element.scrollWidth;
    };
    reveal();
    const observer = new ResizeObserver(reveal);
    observer.observe(element);
    return () => observer.disconnect();
  }, [currentId]);

  return (
    <nav
      id="move-history"
      ref={line}
      className="gt-position-summary-line"
      aria-label="Move route from starting position"
    >
      <div className="gt-history-content">
        {moveLineTokens.length === 0
          ? 'No moves yet'
          : moveLineTokens.map((token) => (
              <span key={token.id}>
                {token.prefix}
                <span
                  data-id={token.id}
                  className="gt-position-summary-line-token"
                  onMouseEnter={() => enter(token.id)}
                  onMouseLeave={leave}
                >
                  <button
                    type="button"
                    onClick={() => dispatch(navigateToId(token.id))}
                    aria-label={`Go to ${token.label}`}
                    aria-current={token.id === currentId ? 'step' : undefined}
                  >
                    {token.san}
                  </button>
                </span>
              </span>
            ))}
      </div>
    </nav>
  );
};

export default RouteHistory;
