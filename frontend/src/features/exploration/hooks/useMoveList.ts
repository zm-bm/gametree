import { useCallback, useLayoutEffect, useRef } from 'react';
import type { TreeSource } from '../types';

export function useMoveList({
  id,
  source,
  visible,
  recovering,
  compact,
}: {
  id: string;
  source: TreeSource;
  visible: boolean;
  recovering: boolean;
  compact: boolean;
}) {
  const panel = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const list = useRef<HTMLDivElement>(null);

  // Options hides the list without unmounting it; defer resets until it is visible.
  const previousContext = useRef({ id, source });
  const resetPending = useRef(true);

  useLayoutEffect(() => {
    if (previousContext.current.id !== id || previousContext.current.source !== source) {
      resetPending.current = true;
    }

    previousContext.current = { id, source };

    if (visible && resetPending.current && list.current) {
      list.current.scrollTop = 0;
      resetPending.current = false;
    }
  }, [id, source, visible]);

  const retry = useRef<HTMLButtonElement | null>(null);

  // A successful retry removes its button. Restore focus only for that same route.
  const restoreRoute = useRef<string | null>(null);

  const bindRetry = useCallback(
    (element: HTMLButtonElement | null) => {
      if (!element && retry.current === document.activeElement) {
        restoreRoute.current = id;
      }

      retry.current = element;
    },
    [id],
  );

  useLayoutEffect(() => {
    if (recovering || restoreRoute.current === null) {
      return;
    }

    if (restoreRoute.current === id && document.activeElement === document.body) {
      (compact ? panel.current : heading.current)?.focus({ preventScroll: true });
    }

    restoreRoute.current = null;
  }, [recovering, id, compact]);

  const beforeSelect = () => {
    if (list.current?.contains(document.activeElement)) {
      (compact ? panel.current : heading.current)?.focus({ preventScroll: true });
    }
  };

  return { panel, heading, list, bindRetry, beforeSelect };
}
