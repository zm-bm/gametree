import { useMemo, useSyncExternalStore } from 'react';

type InstrumentLayout = 'regular-sidebar' | 'compact-sidebar' | 'compact-top';

export type WorkspaceLayout = Readonly<{
  instruments: InstrumentLayout;
  theoryDocked: boolean;
}>;

export function workspaceLayout(width: number, height: number): WorkspaceLayout {
  let instruments: InstrumentLayout;

  if (width >= 800 && height >= 600) {
    instruments = 'regular-sidebar';
  } else if (width >= 800 || (width >= 560 && width >= height && height < 600)) {
    instruments = 'compact-sidebar';
  } else {
    instruments = 'compact-top';
  }

  return {
    instruments,
    theoryDocked: width >= 1200,
  };
}

const subscribe = (notify: () => void) => {
  window.addEventListener('resize', notify);

  return () => window.removeEventListener('resize', notify);
};

const serverLayout = workspaceLayout(1280, 800);

export function useWorkspaceLayout(): WorkspaceLayout {
  const getSnapshot = useMemo(() => {
    let previous = serverLayout;

    return () => {
      const next = workspaceLayout(window.innerWidth, window.innerHeight);

      if (
        next.instruments !== previous.instruments ||
        next.theoryDocked !== previous.theoryDocked
      ) {
        previous = next;
      }

      return previous;
    };
  }, []);

  return useSyncExternalStore(subscribe, getSnapshot, () => serverLayout);
}
