import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import App from './App';
import { selectTreeMoveLimit } from '@/features/exploration/selectors';
import { routeFixture } from '@/test/chessFixtures';
import { jsonResponse } from '@/test/http';
import { openingTotals } from '@/test/openingFixtures';
import { renderWithProviders, setupTestStore } from '@/test/renderWithProviders';

const initialSize = { width: window.innerWidth, height: window.innerHeight };

function resize(width: number, height: number) {
  act(() => {
    Object.defineProperties(window, {
      innerWidth: { configurable: true, value: width },
      innerHeight: { configurable: true, value: height },
    });
    window.dispatchEvent(new Event('resize'));
  });
}

beforeEach(() => {
  resize(1280, 800);

  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const request = input as Request;

    if (request.url.endsWith('/api/totals')) {
      return jsonResponse(openingTotals((await request.json()).play));
    }

    const title = new URL(request.url).searchParams.get('page');

    return jsonResponse(
      title
        ? { parse: { title, text: { '*': '<p>Develop pieces and contest the center.</p>' } } }
        : { query: { search: [] } },
    );
  });
});

afterEach(() => {
  resize(initialSize.width, initialSize.height);
});

const renderApp = (store = setupTestStore()) =>
  renderWithProviders(
    <div id="root">
      <App />
    </div>,
    { store },
  );

it('preserves the real board, comparison, controls, analysis and editing drafts across profiles', async () => {
  const { store, container } = renderApp(
    setupTestStore({ exploration: routeFixture(['e4', 'c5']) }),
  );

  await screen.findByTitle('Sicilian Defense (B20)');

  const board = container.querySelector('.cg-wrap');
  const comparison = screen.getByRole('region', { name: 'Next moves' });
  const opener = screen.getByRole('button', { name: 'Show engine' });

  fireEvent.click(opener);

  const pane = await screen.findByRole('complementary', { name: 'Engine' });

  await screen.findByRole('button', { name: 'Pause analysis' });
  fireEvent.click(screen.getByRole('button', { name: 'Move options' }), { detail: 0 });
  expect(screen.getByRole('combobox', { name: 'Game source' })).toHaveFocus();

  const limit = screen.getByRole('spinbutton', { name: 'Maximum moves per position' });

  fireEvent.change(limit, { target: { value: '7' } });
  fireEvent.change(limit, { target: { value: '' } });
  act(() => limit.focus());

  const request = store.getState().engine.request;

  for (const [width, height] of [
    [844, 390],
    [390, 844],
    [1280, 800],
  ]) {
    resize(width, height);
    expect(container.querySelector('.cg-wrap')).toBe(board);
    expect(screen.getByRole('region', { name: 'Next moves' })).toBe(comparison);
    expect(screen.getByRole('complementary', { name: 'Engine' })).toBe(pane);
    expect(screen.getByRole('button', { name: 'Hide engine' })).toBe(opener);
    expect(limit).toHaveFocus();
    expect(limit).toHaveValue(null);
    expect(selectTreeMoveLimit(store.getState())).toBe(7);
    expect(store.getState().engine.request).toBe(request);
  }

  fireEvent.keyDown(limit, { key: 'Escape' });
  expect(screen.getByRole('button', { name: 'Move options' })).toHaveFocus();
  expect(screen.getByRole('button', { name: 'Hide engine' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  fireEvent.click(screen.getByRole('button', { name: 'Previous move' }));
  expect(store.getState().exploration.currentId).toBe('e2e4');

  fireEvent.click(screen.getByRole('button', { name: 'Start' }));
  expect(store.getState().exploration.currentId).toBe('');
  expect(screen.getByRole('button', { name: 'Start' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Previous move' })).toBeDisabled();
  expect(screen.getByText('No moves yet')).toBeVisible();
  expect(store.getState().exploration.nodes['e2e4,c7c5']).toBeDefined();
});
