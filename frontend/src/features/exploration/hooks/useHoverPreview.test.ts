import { positionSelected } from '@/features/exploration/events';
import { useHoverPreview } from '@/features/exploration/hooks/useHoverPreview';
import { workspace } from '@/features/workspace/model';
import { dismissPreview } from '@/features/exploration/preview';
import { setupTestStore } from '@/test/renderWithProviders';
import { act, renderHook } from '@testing-library/react';
import { createElement, type PropsWithChildren } from 'react';
import { Provider } from 'react-redux';
import { beforeEach, describe, expect, it, vi } from 'vitest';

function setup() {
  const store = setupTestStore();
  const wrapper = ({ children }: PropsWithChildren) => createElement(Provider, { store, children });

  return { store, wrapper };
}

beforeEach(() => vi.useFakeTimers());

describe('hover preview intents shared by history and engine variations', () => {
  it.each([false, true])(
    'dismisses pending/active previews and invalidates late callbacks (shown: %s)',
    (shown) => {
      const { store, wrapper } = setup();
      const { result } = renderHook(() => useHoverPreview(200, 200), { wrapper });
      const nodes = store.getState().exploration.nodes;

      act(() => {
        result.current.enter('e2e4');

        if (shown) {
          vi.advanceTimersByTime(200);
        }
      });

      act(() => {
        expect(store.dispatch(dismissPreview())).toBe(true);

        vi.runAllTimers();
      });

      expect(store.getState().exploration.hoverId).toBeNull();
      expect(store.getState().exploration.currentId).toBe('');
      expect(store.getState().exploration.nodes).toBe(nodes);
      expect(store.dispatch(dismissPreview())).toBe(false);
    },
  );

  it('preserves enter/leave delays and cancels quick departures', () => {
    const { store, wrapper } = setup();
    const { result } = renderHook(() => useHoverPreview(200, 200), { wrapper });

    act(() => {
      result.current.enter('e2e4');
      vi.advanceTimersByTime(199);
    });

    expect(store.getState().exploration.hoverId).toBeNull();

    act(() => {
      vi.advanceTimersByTime(1);
    });

    expect(store.getState().exploration.hoverId).toBe('e2e4');

    act(() => {
      result.current.leave();
      vi.advanceTimersByTime(199);
    });

    expect(store.getState().exploration.hoverId).toBe('e2e4');

    act(() => {
      vi.advanceTimersByTime(1);
    });

    expect(store.getState().exploration.hoverId).toBeNull();

    act(() => {
      result.current.enter('d2d4');
      result.current.leave();
      vi.runAllTimers();
    });

    expect(store.getState().exploration.hoverId).toBeNull();
  });

  it.each([false, true])(
    'navigation invalidates pending and active previews (already shown: %s)',
    (shown) => {
      const { store, wrapper } = setup();
      const { result } = renderHook(() => useHoverPreview(200, 200), { wrapper });

      act(() => {
        result.current.enter('e2e4');

        if (shown) {
          vi.advanceTimersByTime(200);
        }
      });

      act(() => {
        store.dispatch(positionSelected({ id: 'd2d4' }));
        store.dispatch(positionSelected({ id: '' }));
        vi.runAllTimers();
      });

      expect(store.getState().exploration.hoverId).toBeNull();

      act(() => {
        result.current.enter('d2d4');
        vi.advanceTimersByTime(200);
      });

      expect(store.getState().exploration.hoverId).toBe('d2d4');

      act(() => {
        store.dispatch(positionSelected({ id: '' }));
        vi.runAllTimers();
      });

      expect(store.getState().exploration.hoverId).toBeNull();
    },
  );

  it('stale leave and unmount callbacks cannot clear a newer owner', () => {
    const { store, wrapper } = setup();
    const older = renderHook(() => useHoverPreview(200, 200), { wrapper });
    const newer = renderHook(() => useHoverPreview(140, 0), { wrapper });

    act(() => {
      older.result.current.enter('e2e4');
      vi.advanceTimersByTime(200);
      older.result.current.leave();
    });

    act(() => {
      newer.result.current.enter('d2d4');
      vi.advanceTimersByTime(140);
    });

    expect(store.getState().exploration.hoverId).toBe('d2d4');

    act(() => {
      vi.advanceTimersByTime(100);
      older.unmount();
    });

    expect(store.getState().exploration.hoverId).toBe('d2d4');

    act(() => {
      newer.unmount();
      vi.runAllTimers();
    });

    expect(store.getState().exploration.hoverId).toBeNull();
  });

  it.each(['tool', 'help'] as const)('invalidates pending intents on %s transitions', (target) => {
    const { store, wrapper } = setup();
    const { result, unmount } = renderHook(() => useHoverPreview(200, 200), { wrapper });

    act(() => {
      result.current.enter('e2e4');
    });

    act(() => {
      store.dispatch(
        target === 'tool' ? workspace.actions.toggleEngine() : workspace.actions.openHelp(),
      );
      vi.runAllTimers();
    });

    expect(store.getState().exploration.hoverId).toBeNull();

    act(() => {
      result.current.enter('d2d4');
      unmount();
      vi.runAllTimers();
    });

    expect(store.getState().exploration.hoverId).toBeNull();
  });
});
