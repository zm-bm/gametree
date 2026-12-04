import {
  navigateToChild,
  navigateNextSibling,
  navigatePrevSibling,
  navigateToParent,
} from '@/features/exploration/navigation';
import { dismissPreview } from '@/features/exploration/preview';
import { navigationDirection } from '@/features/workspace/keyboard';
import { workspace } from '@/features/workspace/model';
import { useEffect, useRef } from 'react';

import { useAppDispatch, useAppStore } from '@/app/hooks';

const THROTTLE_MS = 333;

const isEditableTarget = (target: EventTarget | null) => {
  if (!(target instanceof HTMLElement)) {
    return false;
  }

  if (target.isContentEditable) {
    return true;
  }

  const tag = target.tagName;

  if (tag === 'TEXTAREA' || tag === 'SELECT') {
    return true;
  }

  if (tag === 'INPUT') {
    const input = target as HTMLInputElement;
    const type = input.type.toLowerCase();

    // Let text-entry and numeric controls keep native arrow behavior.
    return ['text', 'search', 'email', 'url', 'tel', 'password', 'number', 'range'].includes(type);
  }

  return false;
};

const isArrowOwningTarget = (target: EventTarget | null) => {
  if (!(target instanceof HTMLElement)) {
    return false;
  }

  return Boolean(
    target.closest(
      [
        "[role='radio']",
        "[role='slider']",
        "[role='spinbutton']",
        "[role='listbox']",
        "[role='textbox']",
        "[contenteditable='true']",
      ].join(','),
    ),
  );
};

const canHandleShortcut = (event: KeyboardEvent) => {
  if (document.querySelector('[aria-modal="true"]')) {
    return false;
  }

  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) {
    return false;
  }

  if (isEditableTarget(event.target) || isArrowOwningTarget(event.target)) {
    return false;
  }

  return true;
};

export const useKeyboardActions = () => {
  const dispatch = useAppDispatch();
  const store = useAppStore();
  const lastHandled = useRef<number | null>(null);

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !canHandleShortcut(event)) {
        return;
      }

      // Consume preview dismissal before tool/focus listeners; held Escape closes one layer.
      if (event.repeat || dispatch(dismissPreview())) {
        event.preventDefault();
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (!canHandleShortcut(event)) {
        return;
      }

      const direction = navigationDirection(event);
      const ownsNavigation =
        event.target instanceof Element && event.target.closest('[data-own-navigation]');

      if (direction && !ownsNavigation) {
        // Consume browser scrolling only for app-level arrow navigation.
        event.preventDefault();

        const now = Date.now();

        if (lastHandled.current !== null && now - lastHandled.current < THROTTLE_MS) {
          return;
        }

        lastHandled.current = now;

        switch (direction) {
          case 'previous-sibling':
            dispatch(navigatePrevSibling());

            return;
          case 'next-sibling':
            dispatch(navigateNextSibling());

            return;
          case 'parent':
            dispatch(navigateToParent());

            return;
          case 'child':
            dispatch(navigateToChild());

            return;
          default:
            return;
        }
      }

      if (event.repeat) {
        return;
      }

      if (event.key === 'Escape') {
        const { engineOpen, theoryOpen } = store.getState().workspace;
        const target = event.target instanceof Element ? event.target : null;
        const inEngine =
          engineOpen && target?.closest('#workspace-engine-panel, #workspace-tool-engine');

        // Local controls consume Escape before this window-level handler.
        if (engineOpen && inEngine) {
          dispatch(workspace.actions.closeEngine());
        } else if (theoryOpen) {
          dispatch(workspace.actions.closeTheory());
        } else if (engineOpen) {
          dispatch(workspace.actions.closeEngine());
        } else {
          return;
        }

        event.preventDefault();
        return;
      }

      if (event.key.toLowerCase() === 'e') {
        event.preventDefault();
        dispatch(workspace.actions.toggleEngine());
      } else if (event.key.toLowerCase() === 't') {
        event.preventDefault();
        dispatch(workspace.actions.toggleTheory());
      }
    };

    const handleKeyUp = () => {
      lastHandled.current = null;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keydown', handleEscape, true);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keydown', handleEscape, true);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [dispatch, store]);
};
