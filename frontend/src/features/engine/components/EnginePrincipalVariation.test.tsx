import { act, fireEvent, screen } from '@testing-library/react';
import { DEFAULT_POSITION } from 'chess.js';
import { expect, it, vi } from 'vitest';
import { positionSelected } from '@/features/exploration/events';
import { renderWithProviders } from '@/test/renderWithProviders';
import EnginePrincipalVariation from './EnginePrincipalVariation';
it('previews the displayed legal prefix and navigation invalidates its owner', () => {
  vi.useFakeTimers();

  const { store, container } = renderWithProviders(
    <EnginePrincipalVariation
      fen={DEFAULT_POSITION}
      pvMoves={['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'a7a6', 'b5a4']}
    />,
  );
  const tokens = container.querySelectorAll('.gt-engine-pv-token');

  expect(tokens).toHaveLength(6);
  expect(tokens[0]).toHaveTextContent('1.e4');
  expect(tokens[2]).toHaveTextContent('2.Nf3');
  expect(container.querySelector('.gt-engine-pv-ellipsis')).toBeInTheDocument();

  fireEvent.mouseEnter(tokens[1]);

  act(() => {
    vi.advanceTimersByTime(200);
  });

  expect(store.getState().exploration.hoverId).toBe('e2e4,e7e5');

  act(() => {
    store.dispatch(positionSelected({ id: 'e2e4' }));
  });

  expect(store.getState().exploration.hoverId).toBeNull();
});

it('previews on keyboard focus or touch activation without navigating, and owns its arrow keys', () => {
  const { store } = renderWithProviders(
    <>
      <EnginePrincipalVariation fen={DEFAULT_POSITION} pvMoves={['e2e4', 'e7e5', 'g1f3']} />
      <button>Elsewhere</button>
    </>,
  );
  const buttons = screen.getAllByRole('button', { name: /^Preview / });

  act(() => buttons[0].focus());
  expect(store.getState().exploration.hoverId).toBe('e2e4');

  fireEvent.keyDown(buttons[0], { key: 'ArrowRight' });
  expect(buttons[1]).toHaveFocus();
  expect(store.getState().exploration.hoverId).toBe('e2e4,e7e5');

  fireEvent.mouseLeave(buttons[1]);
  expect(store.getState().exploration.hoverId).toBe('e2e4,e7e5');

  act(() => screen.getByText('Elsewhere').focus());
  expect(store.getState().exploration.hoverId).toBeNull();

  fireEvent.click(buttons[2]);
  expect(store.getState().exploration.hoverId).toBe('e2e4,e7e5,g1f3');
  expect(store.getState().exploration.currentId).toBe('');

  act(() => store.dispatch(positionSelected({ id: 'e2e4' })));
  expect(store.getState().exploration.hoverId).toBeNull();
});

it('clears active and pending previews when output removes their move', () => {
  vi.useFakeTimers();

  const { store, rerender } = renderWithProviders(
    <EnginePrincipalVariation fen={DEFAULT_POSITION} pvMoves={['e2e4', 'e7e5']} />,
  );

  act(() => screen.getByRole('button', { name: 'Preview e5' }).focus());
  expect(store.getState().exploration.hoverId).toBe('e2e4,e7e5');

  rerender(<EnginePrincipalVariation fen={DEFAULT_POSITION} pvMoves={['d2d4', 'd7d5']} />);
  expect(store.getState().exploration.hoverId).toBeNull();
  expect(screen.getByRole('group', { name: 'Suggested line previews' })).toHaveFocus();

  fireEvent.mouseEnter(screen.getByRole('button', { name: 'Preview d5' }));
  rerender(<EnginePrincipalVariation fen={DEFAULT_POSITION} pvMoves={[]} />);
  act(() => vi.runAllTimers());
  expect(store.getState().exploration.hoverId).toBeNull();
});
