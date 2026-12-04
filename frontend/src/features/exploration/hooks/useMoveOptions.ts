import { useLayoutEffect, useRef, type MouseEvent } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { workspace } from '@/features/workspace/model';
import type { TreeSource } from '../types';

/** One controller owns the opener and editor even when their placements change. */
export function useMoveOptions(source: TreeSource) {
  const dispatch = useAppDispatch();
  const expanded = useAppSelector((state) => state.workspace.moveOptionsExpanded);
  const button = useRef<HTMLButtonElement>(null);
  const firstSetting = useRef<HTMLSelectElement>(null);
  const focusRequest = useRef<'button' | 'setting' | null>(null);

  useLayoutEffect(() => {
    if (!expanded || !focusRequest.current) {
      return;
    }

    (focusRequest.current === 'setting' ? firstSetting.current : button.current)?.focus({
      preventScroll: true,
    });
    focusRequest.current = null;
  }, [expanded]);

  const close = () => {
    dispatch(workspace.actions.setMoveOptionsExpanded(false));
    button.current?.focus({ preventScroll: true });
  };

  const open = (keyboard: boolean) => {
    focusRequest.current = keyboard ? 'setting' : 'button';
    dispatch(workspace.actions.setMoveOptionsExpanded(true));
  };

  return {
    expanded,
    source,
    button,
    firstSetting,
    close,
    toggle: (event: MouseEvent<HTMLButtonElement>) =>
      expanded ? close() : open(event.detail === 0),
  };
}

export type MoveOptionsControls = ReturnType<typeof useMoveOptions>;
