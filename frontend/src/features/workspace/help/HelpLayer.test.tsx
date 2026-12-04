import { act, fireEvent, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { engine } from '@/features/engine/model';
import { exploration } from '@/features/exploration/model';
import { workspace } from '../model';
import { useKeyboardActions } from '../useKeyboardActions';
import { renderWithProviders } from '@/test/renderWithProviders';
import { routeFixture } from '@/test/chessFixtures';
import HelpButton from './HelpButton';
import HelpLayer from './HelpLayer';

function Harness() {
  useKeyboardActions();

  return (
    <>
      <div id="root">
        <HelpButton />
        <div>Board</div>
      </div>
      <HelpLayer />
    </>
  );
}

it('preserves paused analysis, selection, settings, and focus while isolating Help', () => {
  const { store, container } = renderWithProviders(<Harness />, {
    preloadedState: { exploration: routeFixture(['e4', 'e5']) },
  });
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(store.getState().workspace.helpOpen).toBe(false);

  act(() => {
    store.dispatch(workspace.actions.toggleEngine());
    store.dispatch(engine.actions.setPaused(true));
    store.dispatch(workspace.actions.toggleTheory());
    store.dispatch(workspace.actions.setMoveOptionsExpanded(true));
    store.dispatch(exploration.actions.setHover('e2e4'));
  });

  const before = store.getState().exploration;
  const opener = screen.getByRole('button', { name: 'Open help' });

  opener.focus();
  fireEvent.click(opener);
  expect(store.getState().exploration.hoverId).toBeNull();
  expect(container.querySelector('#root')).toHaveAttribute('inert');

  const close = screen.getByRole('button', { name: 'Close help' });
  expect(close).toHaveFocus();

  fireEvent.keyDown(close, { key: 'ArrowLeft' });
  fireEvent.keyDown(close, { key: 'e' });
  fireEvent.keyDown(close, { key: 't' });
  expect(store.getState().exploration.currentId).toBe(before.currentId);
  expect(store.getState().workspace).toMatchObject({
    engineOpen: true,
    theoryOpen: true,
    moveOptionsExpanded: true,
  });
  expect(store.getState().engine.paused).toBe(true);

  fireEvent.keyDown(close, { key: 'Escape' });
  expect(store.getState().workspace).toMatchObject({
    helpOpen: false,
    engineOpen: true,
    theoryOpen: true,
    moveOptionsExpanded: true,
  });
  expect(store.getState().engine.paused).toBe(true);
  expect(store.getState().exploration.explored).toBe(before.explored);
  expect(container.querySelector('#root')).not.toHaveAttribute('inert');
  expect(opener).toHaveFocus();
});

it.each(['done', 'escape', 'close', 'backdrop'] as const)(
  'dismisses Help and restores focus after %s',
  (action) => {
    renderWithProviders(<Harness />);
    const opener = screen.getByRole('button', { name: 'Open help' });
    opener.focus();
    fireEvent.click(opener);

    if (action === 'done') {
      fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    } else if (action === 'close') {
      fireEvent.click(screen.getByRole('button', { name: 'Close help' }));
    } else if (action === 'backdrop') {
      fireEvent.mouseDown(document.querySelector('.gt-help-layer')!);
    } else {
      fireEvent.keyDown(screen.getByRole('button', { name: 'Close help' }), { key: 'Escape' });
    }

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  },
);

it('handles Escape even when focus has moved outside the dialog', () => {
  const { store } = renderWithProviders(<Harness />);

  act(() => {
    store.dispatch(workspace.actions.openHelp());
  });

  (document.activeElement as HTMLElement).blur();
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(store.getState().workspace.helpOpen).toBe(false);
});

it('names the Help sections and explains how draws count toward win rates', () => {
  renderWithProviders(<Harness />);
  fireEvent.click(screen.getByRole('button', { name: 'Open help' }));
  const dialog = within(screen.getByRole('dialog', { name: 'Using Gametree' }));

  for (const name of [
    'Explore the tree',
    'Next moves',
    'Sources and filters',
    'Engine and Theory',
    'Keyboard shortcuts',
  ]) {
    const section = dialog.getByRole('region', { name });
    expect(within(section).getByRole('heading', { name })).toBeInTheDocument();
  }

  expect(dialog.getByRole('table', { name: 'Keyboard shortcuts' })).toBeInTheDocument();
  expect(dialog.getByRole('figure', { name: 'Next moves' })).toHaveTextContent(
    /wins as a percentage of all games, including draws/,
  );
});
