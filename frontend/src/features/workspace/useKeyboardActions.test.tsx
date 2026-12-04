import { useKeyboardActions } from '@/features/workspace/useKeyboardActions';
import { exploration } from '@/features/exploration/model';
import { workspace } from '@/features/workspace/model';
import { routeFixture } from '@/test/chessFixtures';
import { renderWithProviders } from '@/test/renderWithProviders';
import { fireEvent } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

function Keyboard() {
  useKeyboardActions();

  return (
    <>
      <input aria-label="Text" />
      <div role="slider" tabIndex={0} aria-label="Range" />
    </>
  );
}

function renderKeyboard() {
  return renderWithProviders(<Keyboard />, {
    preloadedState: { exploration: { ...routeFixture(['e4', 'e5']), currentId: 'e2e4' } },
  });
}

function key(key: string, options: KeyboardEventInit = {}) {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...options });

  window.dispatchEvent(event);

  return event;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-01-01'));
});

describe('workspace keyboard commands', () => {
  it('consumes Escape for a preview before tools close, while preserving local-input handling', () => {
    const { store, getByLabelText } = renderKeyboard();

    store.dispatch(workspace.actions.toggleEngine());
    store.dispatch(exploration.actions.setHover(''));

    const event = key('Escape');

    expect(event.defaultPrevented).toBe(true);
    expect(store.getState().exploration.hoverId).toBeNull();
    expect(store.getState().workspace.engineOpen).toBe(true);
    expect(key('Escape', { repeat: true }).defaultPrevented).toBe(true);
    expect(key('Escape').defaultPrevented).toBe(true);
    expect(store.getState().workspace.engineOpen).toBe(false);
    expect(key('Escape').defaultPrevented).toBe(false);

    store.dispatch(exploration.actions.setHover(''));
    fireEvent.keyDown(getByLabelText('Text'), { key: 'Escape' });
    expect(store.getState().exploration.hoverId).toBe('');
  });

  it('navigates the real route and throttles repeats until key release', () => {
    const { store } = renderKeyboard();

    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(store.getState().exploration.currentId).toBe('e2e4,e7e5');

    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(store.getState().exploration.currentId).toBe('e2e4,e7e5');

    fireEvent.keyUp(window, { key: 'ArrowRight' });
    fireEvent.keyDown(window, { key: 'h' });
    expect(store.getState().exploration.currentId).toBe('e2e4');
  });

  it('uses the same engine transition as toolbar controls', () => {
    const { store } = renderKeyboard();

    fireEvent.keyDown(window, { key: 'e' });
    expect(store.getState().workspace.engineOpen).toBe(true);

    fireEvent.keyDown(window, { key: 'p' });
    expect(store.getState().workspace.engineOpen).toBe(true);

    fireEvent.keyDown(window, { key: 'e' });
    expect(store.getState().workspace).toMatchObject({ engineOpen: false, theoryOpen: false });
  });

  it('toggles Theory without restarting or stopping active engine analysis', () => {
    const { store } = renderKeyboard();

    expect(key('t').defaultPrevented).toBe(true);
    expect(store.getState().workspace.theoryOpen).toBe(true);
    key('T');
    expect(store.getState().workspace).toMatchObject({ engineOpen: false, theoryOpen: false });

    key('e');
    const request = store.getState().engine.request;
    expect(request).not.toBeNull();
    store.dispatch(exploration.actions.setHover(''));

    key('t');
    expect(store.getState().workspace).toMatchObject({ engineOpen: true, theoryOpen: true });
    expect(store.getState().engine.request).toBe(request);
    expect(store.getState().exploration.hoverId).toBeNull();
  });

  it('closes the focused tool or Theory first outside tools, one layer per Escape', () => {
    const { store, container } = renderKeyboard();
    store.dispatch(workspace.actions.toggleEngine());
    store.dispatch(workspace.actions.toggleTheory());

    const panel = document.createElement('section');
    panel.id = 'workspace-engine-panel';
    const child = document.createElement('button');
    panel.append(child);
    container.append(panel);

    fireEvent.keyDown(child, { key: 'Escape' });
    expect(store.getState().workspace).toMatchObject({ engineOpen: false, theoryOpen: true });

    store.dispatch(workspace.actions.toggleEngine());
    const toggle = document.createElement('button');
    toggle.id = 'workspace-tool-theory';
    container.append(toggle);
    fireEvent.keyDown(toggle, { key: 'Escape' });
    expect(store.getState().workspace).toMatchObject({ engineOpen: true, theoryOpen: false });

    store.dispatch(workspace.actions.toggleTheory());
    store.dispatch(exploration.actions.setHover(''));
    key('Escape');
    expect(store.getState().workspace).toMatchObject({ engineOpen: true, theoryOpen: true });
    expect(store.getState().exploration.hoverId).toBeNull();

    key('Escape');
    expect(store.getState().workspace).toMatchObject({ engineOpen: true, theoryOpen: false });
    key('Escape', { repeat: true });
    expect(store.getState().workspace.engineOpen).toBe(true);
    key('Escape');
    expect(store.getState().workspace.engineOpen).toBe(false);
  });

  it('leaves editable controls, owned navigation, and modal input alone', () => {
    const { store, getByLabelText, container } = renderKeyboard();

    fireEvent.keyDown(getByLabelText('Text'), { key: 'ArrowRight' });
    fireEvent.keyDown(getByLabelText('Range'), { key: 'ArrowRight' });
    fireEvent.keyDown(getByLabelText('Text'), { key: 't' });
    fireEvent.keyDown(getByLabelText('Range'), { key: 't' });
    expect(store.getState().workspace).toMatchObject({ engineOpen: false, theoryOpen: false });

    const reader = document.createElement('div');

    reader.dataset.ownNavigation = '';
    container.append(reader);
    fireEvent.keyDown(reader, { key: 'ArrowRight' });

    const modal = document.createElement('div');

    modal.setAttribute('aria-modal', 'true');
    container.append(modal);
    fireEvent.keyDown(window, { key: 'e' });
    fireEvent.keyDown(window, { key: 't' });
    expect(store.getState().exploration.currentId).toBe('e2e4');
    expect(store.getState().workspace).toMatchObject({ engineOpen: false, theoryOpen: false });
  });

  it('ignores modified, prevented, and repeated shortcut events', () => {
    const { store } = renderKeyboard();

    key('ArrowRight', { ctrlKey: true });
    key('e', { repeat: true });
    key('t', { repeat: true });
    key('t', { ctrlKey: true });
    key('t', { altKey: true });
    key('t', { metaKey: true });

    const prevented = new KeyboardEvent('keydown', {
      key: 'ArrowRight',
      bubbles: true,
      cancelable: true,
    });

    const preventedTheory = new KeyboardEvent('keydown', { key: 't', cancelable: true });
    preventedTheory.preventDefault();
    window.dispatchEvent(preventedTheory);

    prevented.preventDefault();
    window.dispatchEvent(prevented);
    expect(store.getState().exploration.currentId).toBe('e2e4');
    expect(store.getState().workspace).toMatchObject({ engineOpen: false, theoryOpen: false });
  });
});
