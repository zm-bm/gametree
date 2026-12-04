import { useModalFocus } from '@/shared/hooks/useModalFocus';
import { useCallback, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { workspace } from '../model';
import HelpReference from './HelpReference';
import './Help.css';

const helpFallback = () => document.getElementById('workspace-help');

export default function HelpLayer() {
  const open = useAppSelector((state) => state.workspace.helpOpen);
  const dispatch = useAppDispatch();
  const dialog = useRef<HTMLElement>(null);
  const trapKeys = useModalFocus({
    open,
    dialog,
    initialFocus: '[data-autofocus]',
    fallbackFocus: helpFallback,
  });
  const close = useCallback(() => dispatch(workspace.actions.closeHelp()), [dispatch]);

  useEffect(() => {
    if (!open) {
      return;
    }

    const escape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      close();
    };

    window.addEventListener('keydown', escape, true);

    return () => window.removeEventListener('keydown', escape, true);
  }, [open, close]);

  if (!open) {
    return null;
  }

  return createPortal(
    <div
      className="gt-help-layer"
      onMouseDown={(event) => {
        if (!dialog.current?.contains(event.target as Node)) {
          close();
        }
      }}
    >
      <section
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="workspace-help-title"
        onKeyDown={trapKeys}
        className="gt-help-dialog"
      >
        <header className="gt-help-dialog-header">
          <h2 id="workspace-help-title">Using Gametree</h2>
          <button type="button" onClick={close} aria-label="Close help" data-autofocus>
            ×
          </button>
        </header>
        <div className="gt-help-dialog-body" tabIndex={0}>
          <HelpReference />
        </div>
        <footer className="gt-help-dialog-footer">
          <button type="button" className="gt-help-primary" onClick={close}>
            Done
          </button>
        </footer>
      </section>
    </div>,
    document.body,
  );
}
