import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { deferred } from '@/test/http';
import { useOpeningEntry } from './useOpeningEntry';

afterEach(() => {
  vi.doUnmock('@/shared/opening/eco');
});

it('labels the current route when the book arrives and clears the name at the root', async () => {
  const download = deferred<void>();
  vi.doMock(import('@/shared/opening/eco'), async (importOriginal) => {
    await download.promise;
    return importOriginal();
  });

  const { result, rerender } = renderHook(({ id }) => useOpeningEntry(id), {
    initialProps: { id: 'e2e4' },
  });
  rerender({ id: 'e2e4,e7e5' });
  expect(result.current).toBeNull();

  await act(async () => {
    download.resolve();
    await vi.dynamicImportSettled();
  });
  expect(result.current?.uci).toBe('e2e4,e7e5');

  rerender({ id: '' });
  expect(result.current).toBeNull();
});

it('leaves the position unnamed when the book fails to download', async () => {
  vi.doMock(import('@/shared/opening/eco'), () => {
    throw new Error('Book unavailable');
  });

  const { result } = renderHook(() => useOpeningEntry('e2e4'));
  await act(() => vi.dynamicImportSettled());
  expect(result.current).toBeNull();
});
