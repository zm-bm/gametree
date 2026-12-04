import type { TreeLayout } from '@/features/tree/types';
import { navigationDirection } from '@/features/workspace/keyboard';
import type { Id } from '@/shared/chess/types';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
} from 'react';

export function useTreeFocus(
  layout: TreeLayout,
  currentId: Id,
  currentVisible: boolean,
  revealCurrent: () => void,
) {
  const rootRef = useRef<SVGGElement>(null);
  const [within, setWithin] = useState(false);
  const keyboardNavigation = useRef(false);
  const previousId = useRef(currentId);
  const [focusedId, setFocusedId] = useState<Id | null>(null);
  const [entering, setEntering] = useState(false);

  useLayoutEffect(() => {
    const changed = previousId.current !== currentId;

    previousId.current = currentId;

    if (!within || (!(changed && keyboardNavigation.current) && !(entering && currentVisible))) {
      return;
    }

    const target = [...(rootRef.current?.querySelectorAll<SVGGElement>('[data-id]') ?? [])].find(
      (node) => node.getAttribute('data-id') === currentId,
    );

    target?.focus({ preventScroll: true });
    setEntering(false);
  }, [currentId, currentVisible, entering, layout, within]);

  useEffect(() => {
    const outsidePointer = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) {
        keyboardNavigation.current = false;
      }
    };

    window.addEventListener('pointerdown', outsidePointer, true);

    return () => window.removeEventListener('pointerdown', outsidePointer, true);
  }, []);

  const onKeyDownCapture = (event: KeyboardEvent<SVGGElement>) => {
    keyboardNavigation.current = navigationDirection(event) !== null;
  };

  const onKeyUpCapture = () => {
    keyboardNavigation.current = false;
  };

  const onFocusCapture = (event: FocusEvent<SVGGElement>) => {
    setWithin(true);

    const id = (event.target as Element)
      .closest('[data-tree-node-id]')
      ?.getAttribute('data-tree-node-id');

    if (id != null) {
      setFocusedId(id);
    }

    if (event.target === rootRef.current) {
      setEntering(true);
      revealCurrent();
    }
  };

  const onBlurCapture = (event: FocusEvent<SVGGElement>) => {
    if (event.relatedTarget instanceof Node && rootRef.current?.contains(event.relatedTarget)) {
      return;
    }

    setWithin(false);
    keyboardNavigation.current = false;
    setFocusedId(null);
    setEntering(false);
  };

  // Keep the focused element mounted during manual pan and until focus transfers to a new selection.
  const pinned = new Set<Id>();

  if (within || entering) {
    pinned.add(currentId);
  }

  if (focusedId !== null) {
    pinned.add(focusedId);
  }

  return {
    rootRef,
    onFocusCapture,
    onBlurCapture,
    onKeyDownCapture,
    onKeyUpCapture,
    pinned,
    fallbackTabIndex: currentVisible ? -1 : 0,
  };
}
