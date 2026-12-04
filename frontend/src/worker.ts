import { createEngineClient } from '@/features/engine/client';
import { store } from './store';
import { engine } from './store/slices';
import { selectBoardFen } from './store/selectors';

const client = createEngineClient(async () => {
  const { createStockfishWorker } = await import('@/features/engine/stockfish');
  return createStockfishWorker();
});
let generation = 0;

client.subscribe({
  output: (request, line) => {
    if (request.id === generation) store.dispatch(engine.actions.reportEngineOutput(line));
  },
  error: (message) => store.dispatch(engine.actions.reportEngineError(message)),
});

export const startEngine = () => client.search({
  id: ++generation,
  fen: selectBoardFen(store.getState()),
});

export const stopEngine = () => {
  generation++;
  client.stop();
};
