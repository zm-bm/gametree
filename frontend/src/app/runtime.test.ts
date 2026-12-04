import { expect, it, vi } from 'vitest';
import { createBrowserRuntime } from './runtime';

it('does not create a worker until analysis is requested, including during disposal', () => {
  const worker = vi.fn();

  vi.stubGlobal('Worker', worker);

  const runtime = createBrowserRuntime();

  try {
    expect(runtime.store.getState().engine.request).toBeNull();

    runtime.dispose();
    runtime.dispose();
    expect(worker).not.toHaveBeenCalled();
  } finally {
    runtime.dispose();
  }
});
