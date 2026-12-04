import { fireEvent, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { routeFixture } from '@/test/chessFixtures';
import { renderWithProviders } from '@/test/renderWithProviders';
import PositionToolbar from './PositionToolbar';

it('orders navigation before tools and disables navigation at the starting position', () => {
  const { store } = renderWithProviders(<PositionToolbar />, {
    preloadedState: { exploration: routeFixture(['e4', 'e5']) },
  });
  const navigation = within(screen.getByRole('group', { name: 'Position navigation' }));
  const start = navigation.getByRole('button', { name: 'Start' });
  const previous = navigation.getByRole('button', { name: 'Previous move' });

  expect(screen.getAllByRole('button').map((button) => button.getAttribute('aria-label'))).toEqual([
    'Start',
    'Previous move',
    'Show engine',
    'Show theory',
  ]);
  expect(start).toHaveAttribute('id', 'workspace-start');
  expect(start).toBeEnabled();

  fireEvent.click(previous);
  expect(store.getState().exploration.currentId).toBe('e2e4');

  fireEvent.click(start);
  expect(store.getState().exploration.currentId).toBe('');
  expect(start).toBeDisabled();
  expect(previous).toBeDisabled();
});

it('toggles tools independently and identifies their separate panels', () => {
  const { store } = renderWithProviders(<PositionToolbar />);
  const actions = within(screen.getByRole('group', { name: 'Board actions' }));
  const engine = actions.getByRole('button', { name: 'Show engine' });
  const theory = actions.getByRole('button', { name: 'Show theory' });

  for (const [button, tool] of [
    [engine, 'engine'],
    [theory, 'theory'],
  ] as const) {
    expect(button).toHaveAttribute('id', `workspace-tool-${tool}`);
    expect(button).toHaveAttribute('aria-controls', `workspace-${tool}-panel`);

    fireEvent.click(button);
    expect(store.getState().workspace[tool === 'engine' ? 'engineOpen' : 'theoryOpen']).toBe(true);
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(button).toHaveAccessibleName(`Hide ${tool}`);
  }

  expect(engine).toHaveAttribute('aria-pressed', 'true');

  fireEvent.click(theory);
  expect(store.getState().workspace.theoryOpen).toBe(false);
  expect(store.getState().workspace.engineOpen).toBe(true);
  expect(theory).toHaveAttribute('aria-pressed', 'false');
});
