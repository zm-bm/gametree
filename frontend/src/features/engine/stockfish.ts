import stockfishUrl from 'stockfish/bin/stockfish-19-lite.js?url';
import wasmUrl from 'stockfish/bin/stockfish-19-lite.wasm?url';

// Stockfish starts classic workers from its own URL; keep the script unbundled.
// Its URL fragment supplies the WASM location in both development and production.
export const createStockfishWorker = () =>
  new Worker(`${stockfishUrl}#${encodeURIComponent(wasmUrl)}`);
