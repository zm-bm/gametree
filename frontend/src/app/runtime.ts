import { createAppStore } from '@/app/store';
import { createEngineClient } from '@/features/engine/client';

export function createBrowserRuntime() {
  return createAppStore({
    engine: createEngineClient(async () => {
      const { createStockfishWorker } = await import('@/features/engine/stockfish');

      return createStockfishWorker();
    }),
  });
}
