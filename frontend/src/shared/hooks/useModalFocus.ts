import { useLayoutEffect, type KeyboardEvent, type RefObject } from 'react';

interface ModalFocusOptions {
  open: boolean;
  dialog: RefObject<HTMLElement>;
  initialFocus: string;
  fallbackFocus: () => HTMLElement | null;
}

/** Own background isolation and focus for one mounted modal, not its dismissal policy. */
export function useModalFocus({ open, dialog, initialFocus, fallbackFocus }: ModalFocusOptions) {
  useLayoutEffect(() => {
    if (!open) {
      return;
    }

    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const root = document.getElementById('root');
    const wasInert = root?.hasAttribute('inert');

    root?.setAttribute('inert', '');
    dialog.current?.querySelector<HTMLElement>(initialFocus)?.focus({ preventScroll: true });

    return () => {
      if (!wasInert) {
        root?.removeAttribute('inert');
      }

      const target = opener?.isConnected && opener !== document.body ? opener : fallbackFocus();

      target?.focus({ preventScroll: true });
    };
  }, [open, dialog, initialFocus, fallbackFocus]);

  return (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== 'Tab') {
      return;
    }

    const items = [
      ...event.currentTarget.querySelectorAll<HTMLElement>(
        'button:not(:disabled), select:not(:disabled), input:not(:disabled):not([type="hidden"]), textarea:not(:disabled), a[href], [tabindex="0"]',
      ),
    ];
    const first = items[0];
    const last = items.at(-1);

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  };
}
