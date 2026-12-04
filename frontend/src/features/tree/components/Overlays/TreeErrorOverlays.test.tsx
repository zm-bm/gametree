import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { OpeningsQueryError } from '@/features/exploration/api';

import { TreeErrorOverlays } from '@/features/tree/components/Overlays/TreeErrorOverlays';

describe('TreeErrorOverlays', () => {
  it('renders initial tree load error and retries', () => {
    const onRetry = vi.fn();
    const error = { status: 429, data: {} } as OpeningsQueryError;

    const { container, rerender } = render(
      <TreeErrorOverlays hasTree={false} isError={false} isFetching={false} onRetry={onRetry} />,
    );
    expect(container).toBeEmptyDOMElement();

    rerender(
      <TreeErrorOverlays
        hasTree={false}
        isError
        isFetching={false}
        error={error}
        onRetry={onRetry}
      />,
    );

    expect(screen.getByText('Unable to load tree')).toBeInTheDocument();
    expect(
      screen.getByText('The openings service is rate limiting requests. Please retry shortly.'),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it.each([
    [200, 'The openings service returned an invalid response.'],
    [204, 'The openings service returned an invalid response.'],
    [401, 'The openings request was unauthorized.'],
    [403, 'The openings request was forbidden.'],
    [404, 'The openings endpoint was not found.'],
    [429, 'The openings service is rate limiting requests. Please retry shortly.'],
    [503, 'The openings service returned a server error (503).'],
  ])('explains malformed responses with HTTP status %s', (originalStatus, message) => {
    render(
      <TreeErrorOverlays
        hasTree={false}
        isError
        isFetching={false}
        error={{ status: 'PARSING_ERROR', originalStatus, data: '<html>', error: 'Invalid JSON' }}
        onRetry={vi.fn()}
      />,
    );

    expect(screen.getByText(message)).toBeInTheDocument();
  });

  it('leaves an existing tree unobscured when expansion fails', () => {
    const { container } = render(
      <TreeErrorOverlays
        hasTree
        isError
        isFetching={false}
        error={{ status: 'FETCH_ERROR', error: 'network' } as OpeningsQueryError}
        onRetry={vi.fn()}
      />,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it('does not cover an empty canvas while retrying the initial load', () => {
    const { container } = render(
      <TreeErrorOverlays hasTree={false} isError isFetching onRetry={vi.fn()} />,
    );

    expect(container).toBeEmptyDOMElement();
  });
});
