import type { EngineObserver, EngineSearch } from '@/features/engine/client';
import { vi } from 'vitest';

export function createTestServices() {
  const observers = new Set<EngineObserver>();

  return {
    engine: {
      search: vi.fn<(request: EngineSearch) => void>(),
      stop: vi.fn(),
      dispose: vi.fn(() => observers.clear()),

      subscribe(observer: EngineObserver) {
        observers.add(observer);

        return () => {
          observers.delete(observer);
        };
      },

      emit(request: EngineSearch, line: string) {
        observers.forEach((observer) => observer.output(request, line));
      },

      fail(message: string) {
        observers.forEach((observer) => observer.error(message));
      },
    },
  };
}
