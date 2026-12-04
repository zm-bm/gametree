import { useAppDispatch, useAppSelector, useAppStore } from '@/app/hooks';
import { exploration } from '@/features/exploration/model';
import type { Id } from '@/shared/chess/types';
import { useCallback, useEffect, useId, useRef } from 'react';

export function useHoverPreview(enterDelayMs: number, leaveDelayMs: number) {
  const dispatch = useAppDispatch();
  const store = useAppStore();
  const generation = useAppSelector((state) => state.exploration.hoverGeneration);
  const ownerPrefix = useId();
  const sequence = useRef(0);
  const intent = useRef<{ generation: number; owner: string } | null>(null);
  const timers = useRef<{ enter?: number; leave?: number }>({});

  const clearTimers = useCallback(() => {
    window.clearTimeout(timers.current.enter);
    window.clearTimeout(timers.current.leave);
    timers.current = {};
  }, []);

  const cancel = useCallback(() => {
    clearTimers();

    if (intent.current) {
      dispatch(exploration.actions.endHoverIntent(intent.current));
    }

    intent.current = null;
  }, [clearTimers, dispatch]);

  const enter = useCallback(
    (id: Id | null, delayMs = enterDelayMs) => {
      if (id === null) {
        return;
      }

      clearTimers();

      // Another event can invalidate previews before React renders the new generation.
      const token = {
        owner: `${ownerPrefix}:${++sequence.current}`,
        generation: store.getState().exploration.hoverGeneration,
      };

      intent.current = token;
      dispatch(exploration.actions.beginHoverIntent(token));

      const show = () => {
        dispatch(exploration.actions.previewHover({ ...token, id }));
        timers.current.enter = undefined;
      };

      if (delayMs === 0) {
        show();
      } else {
        timers.current.enter = window.setTimeout(show, delayMs);
      }
    },
    [clearTimers, dispatch, enterDelayMs, ownerPrefix, store],
  );

  const leave = useCallback(() => {
    clearTimers();

    if (!intent.current) {
      return;
    }

    const token = intent.current;
    const end = () => dispatch(exploration.actions.endHoverIntent(token));

    if (leaveDelayMs === 0) {
      end();
    } else {
      timers.current.leave = window.setTimeout(end, leaveDelayMs);
    }
  }, [clearTimers, dispatch, leaveDelayMs]);

  // Store guards are synchronous; cleanup also removes timers after the invalidating render.
  useEffect(
    () => () => {
      if (intent.current?.generation === generation) {
        cancel();
      }
    },
    [cancel, generation],
  );

  useEffect(() => cancel, [cancel]);

  return { enter, leave, cancel };
}
