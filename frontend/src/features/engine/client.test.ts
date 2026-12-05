import { createEngineClient, type EngineSearch, type EngineWorker } from '@/features/engine/client';
import { describe, expect, it, vi } from 'vitest';

class WorkerFake implements EngineWorker {
  postMessage = vi.fn<(command: string) => void>();
  terminate = vi.fn();
  onmessage: EngineWorker['onmessage'] = null;
  onerror: EngineWorker['onerror'] = null;

  emit(data: string) {
    this.onmessage?.(new MessageEvent('message', { data }));
  }

  ready() {
    this.emit('uciok');
    this.emit('readyok');
  }
}

const search = (id: number): EngineSearch => ({
  id,
  fen: `position-${id}`,
});

async function setup() {
  const worker = new WorkerFake();
  const factory = vi.fn(() => worker);
  const client = createEngineClient(factory);
  const observer = { output: vi.fn(), complete: vi.fn(), error: vi.fn() };

  client.subscribe(observer);
  expect(factory).not.toHaveBeenCalled();

  client.search(search(1));
  await vi.waitFor(() => expect(worker.postMessage).toHaveBeenCalledWith('uci'));

  return { worker, client, observer };
}

describe('UCI engine client', () => {
  it('uses only the latest request while initialization is pending', async () => {
    const { worker, client } = await setup();

    client.search(search(2));
    worker.ready();
    expect(worker.postMessage.mock.calls.map(([command]) => command)).toEqual([
      'uci',
      'setoption name Hash value 32',
      'isready',
      'position fen position-2',
      'go depth 30',
    ]);

    client.dispose();
  });

  it('drains an interrupted search, ignores stale output, and skips superseded requests', async () => {
    const { worker, client, observer } = await setup();

    worker.ready();

    const info = 'info depth 12 score cp 20 pv e2e4';

    worker.emit(info);
    expect(observer.output).toHaveBeenLastCalledWith(search(1), info);

    client.search(search(2));
    client.search(search(3));
    worker.emit(info);
    expect(observer.output).toHaveBeenCalledOnce();
    expect(worker.postMessage.mock.calls.filter(([command]) => command === 'stop')).toHaveLength(1);
    expect(worker.postMessage).not.toHaveBeenCalledWith('position fen position-2');

    worker.emit('bestmove e2e4');
    expect(worker.postMessage).toHaveBeenLastCalledWith('go depth 30');
    expect(worker.postMessage).toHaveBeenCalledWith('position fen position-3');

    worker.emit(info);
    expect(observer.output).toHaveBeenLastCalledWith(search(3), info);

    client.stop();
    worker.emit(info);

    worker.emit('bestmove e2e4');
    expect(observer.output).toHaveBeenCalledTimes(2);
    expect(observer.complete).not.toHaveBeenCalled();
    expect(worker.postMessage).toHaveBeenLastCalledWith('stop');

    client.dispose();
  });

  it('announces natural completion once and stays idle on readiness messages', async () => {
    const { worker, client, observer } = await setup();

    worker.ready();

    worker.emit('bestmove e2e4');
    worker.emit('readyok');
    expect(observer.complete).toHaveBeenCalledExactlyOnceWith(search(1));
    expect(
      worker.postMessage.mock.calls.filter(([command]) => command.startsWith('go ')),
    ).toHaveLength(1);

    client.dispose();
  });

  it('stops initialization without ever starting analysis and disposes idempotently', async () => {
    const { worker, client, observer } = await setup();

    client.stop();
    worker.ready();
    expect(worker.postMessage).not.toHaveBeenCalledWith('go depth 30');

    client.dispose();
    client.dispose();

    client.search(search(2));
    worker.emit('info depth 12 pv e2e4');
    expect(worker.terminate).toHaveBeenCalledOnce();
    expect(observer.output).not.toHaveBeenCalled();
  });

  it('terminates a worker created after disposal', async () => {
    let resolve!: (worker: EngineWorker) => void;
    const worker = new WorkerFake();

    const client = createEngineClient(
      () =>
        new Promise<EngineWorker>((done) => {
          resolve = done;
        }),
    );

    client.search(search(1));
    await vi.waitFor(() => expect(resolve).toBeDefined());

    client.dispose();
    resolve(worker);
    await vi.waitFor(() => expect(worker.terminate).toHaveBeenCalledOnce());
    expect(worker.postMessage).not.toHaveBeenCalled();
  });

  it('reports worker failures and can initialize a replacement on explicit retry', async () => {
    const { worker, client, observer } = await setup();

    worker.onerror?.(new ErrorEvent('error', { message: 'failed' }));
    expect(observer.error).toHaveBeenCalledWith('failed');
    expect(worker.terminate).toHaveBeenCalledOnce();

    client.search(search(2));

    await vi.waitFor(() =>
      expect(worker.postMessage.mock.calls.filter(([command]) => command === 'uci')).toHaveLength(
        2,
      ),
    );

    client.dispose();
  });

  it('ignores queued callbacks from a failed worker after a replacement is created', async () => {
    const first = new WorkerFake();
    const second = new WorkerFake();
    const factory = vi.fn().mockReturnValueOnce(first).mockReturnValueOnce(second);
    const client = createEngineClient(factory);
    const observer = { output: vi.fn(), complete: vi.fn(), error: vi.fn() };

    client.subscribe(observer);
    client.search(search(1));
    await vi.waitFor(() => expect(first.onmessage).not.toBeNull());

    const oldMessage = first.onmessage!;
    const oldError = first.onerror!;

    first.onerror?.(new ErrorEvent('error', { message: 'failed' }));

    client.search(search(2));
    await vi.waitFor(() => expect(second.onmessage).not.toBeNull());

    oldMessage(new MessageEvent('message', { data: 'readyok' }));
    oldError(new ErrorEvent('error', { message: 'late error' }));
    expect(second.postMessage.mock.calls.map(([command]) => command)).toEqual(['uci']);
    expect(observer.error).toHaveBeenCalledOnce();

    second.ready();
    expect(second.postMessage).toHaveBeenLastCalledWith('go depth 30');

    client.search(search(3));
    expect(factory).toHaveBeenCalledTimes(2);

    client.dispose();
    expect(second.onmessage).toBeNull();
    expect(second.onerror).toBeNull();
  });
});
