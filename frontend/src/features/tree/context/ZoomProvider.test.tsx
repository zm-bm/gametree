import { renderHook } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { expect, it } from 'vitest';
import { useTreeZoom } from './ZoomContext';
import { ZoomProvider } from './ZoomProvider';
import { createTestZoom } from '@/test/treeFixtures';

it('publishes each committed transform through the same imperative camera ref', () => {
  let zoom = createTestZoom(2, 10);

  const wrapper = ({ children }: PropsWithChildren) => (
    <ZoomProvider zoom={zoom}>{children}</ZoomProvider>
  );

  const { result, rerender } = renderHook(useTreeZoom, { wrapper });
  const ref = result.current.transformRef;

  expect(result.current.zoom).toBe(zoom);
  expect(ref.current).toBe(zoom.transformMatrix);

  zoom = createTestZoom(3, 25);
  rerender();
  expect(result.current.zoom).toBe(zoom);
  expect(result.current.transformRef).toBe(ref);
  expect(ref.current).toBe(zoom.transformMatrix);
});
