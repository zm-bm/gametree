export interface EngineSearch {
  id: number;
  fen: string;
}

export interface EngineObserver {
  output: (request: EngineSearch, line: string) => void;
  complete: (request: EngineSearch) => void;
  error: (message: string) => void;
}

export interface EngineClient {
  search(request: EngineSearch): void;
  stop(): void;
  subscribe(observer: EngineObserver): () => void;
  dispose(): void;
}

export interface EngineWorker {
  postMessage(command: string): void;
  onmessage: ((event: MessageEvent<unknown>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
  terminate(): void;
}

// UCI does not label output. Drain a stopped search through bestmove before
// starting its replacement, so an old info line cannot acquire a new identity.
export function createEngineClient(
  createWorker: () => EngineWorker | Promise<EngineWorker>,
): EngineClient {
  const observers = new Set<EngineObserver>();

  let worker: EngineWorker | null = null;
  let initializing: Promise<void> | null = null;
  let ready = false;
  let disposed = false;

  let activeSearch: EngineSearch | null = null;
  let requestedSearch: EngineSearch | null = null;
  let stopping = false;

  const send = (command: string) => worker?.postMessage(command);

  const startRequestedSearch = () => {
    if (!ready || activeSearch || !requestedSearch || disposed) {
      return;
    }

    activeSearch = requestedSearch;
    send(`position fen ${activeSearch.fen}`);

    send('go depth 30');
  };

  const terminateWorker = () => {
    if (worker) {
      worker.onmessage = null;
      worker.onerror = null;
      worker.terminate();
    }

    worker = null;
  };

  const failWorker = (message: string) => {
    activeSearch = null;
    requestedSearch = null;
    stopping = false;
    ready = false;
    terminateWorker();
    initializing = null;

    if (!disposed) {
      observers.forEach((observer) => observer.error(message));
    }
  };

  const handleUciLine = (line: string) => {
    if (line === 'uciok') {
      send('setoption name Hash value 32');
      send('isready');
      return;
    }

    if (line === 'readyok') {
      ready = true;
      startRequestedSearch();
      return;
    }

    if (line.startsWith('bestmove')) {
      const finishedSearch = activeSearch;

      activeSearch = null;
      stopping = false;

      if (finishedSearch && requestedSearch?.id === finishedSearch.id) {
        requestedSearch = null;
        observers.forEach((observer) => observer.complete(finishedSearch));
      }

      startRequestedSearch();

      return;
    }

    if (!activeSearch || stopping || requestedSearch?.id !== activeSearch.id) {
      return;
    }

    const hasExactVariation =
      line.startsWith('info ') &&
      line.includes(' pv ') &&
      !line.includes('upperbound') &&
      !line.includes('lowerbound');

    if (hasExactVariation) {
      // Observers can request another search, so all receive this line's original owner.
      const request = activeSearch;

      observers.forEach((observer) => observer.output(request, line));
    }
  };

  const ensureWorker = () => {
    if (worker || initializing || disposed) {
      return;
    }

    initializing = Promise.resolve()
      .then(createWorker)
      .then((createdWorker) => {
        if (disposed) {
          createdWorker.terminate();
          return;
        }

        worker = createdWorker;

        worker.onmessage = ({ data }) => {
          // Failed workers may still deliver events after a replacement is installed.
          if (disposed || worker !== createdWorker || typeof data !== 'string') {
            return;
          }

          for (const line of data.split(/\r?\n/)) {
            handleUciLine(line);
          }
        };

        worker.onerror = (event) => {
          if (worker === createdWorker) {
            failWorker(event.message);
          }
        };

        send('uci');
      })
      .catch((error) => failWorker(error instanceof Error ? error.message : String(error)));
  };

  const stopActiveSearch = () => {
    if (activeSearch && !stopping) {
      stopping = true;
      send('stop');
    }
  };

  return {
    search(request) {
      if (disposed) {
        return;
      }

      requestedSearch = request;
      ensureWorker();

      if (activeSearch) {
        stopActiveSearch();
      } else {
        startRequestedSearch();
      }
    },

    stop() {
      requestedSearch = null;
      stopActiveSearch();
    },

    subscribe(observer) {
      observers.add(observer);

      return () => {
        observers.delete(observer);
      };
    },

    dispose() {
      if (disposed) {
        return;
      }

      disposed = true;
      requestedSearch = null;
      activeSearch = null;
      observers.clear();
      terminateWorker();
    },
  };
}
