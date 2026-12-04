import { useLayoutEffect, useRef, type RefObject } from 'react';
import { useAppSelector } from '@/app/hooks';
import type { WorkspaceTool } from './model';
import { selectEngineOpen, selectTheoryOpen } from './selectors';

/** Both panel placements use the same opening, closing, and modal restoration rules. */
export function useToolPanelFocus(tool: WorkspaceTool, panel: RefObject<HTMLElement>) {
  const open = useAppSelector(tool === 'engine' ? selectEngineOpen : selectTheoryOpen);
  const helpOpen = useAppSelector((state) => state.workspace.helpOpen);
  const previous = useRef({ open: false, helpOpen });

  useLayoutEffect(() => {
    if (!helpOpen && !previous.current.helpOpen) {
      if (open && !previous.current.open) {
        panel.current?.focus({ preventScroll: true });
      } else if (!open && previous.current.open) {
        document.getElementById(`workspace-tool-${tool}`)?.focus({ preventScroll: true });
      }
    }

    previous.current = { open, helpOpen };
  }, [open, helpOpen, panel, tool]);
}
