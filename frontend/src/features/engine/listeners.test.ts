import { routeFixture } from '@/test/chessFixtures';
import { engine } from '@/features/engine/model';
import { selectEngineOutput, selectEngineRunning } from '@/features/engine/selectors';
import { positionSelected } from '@/features/exploration/events';
import { workspace } from '@/features/workspace/model';
import { setupTestStore } from '@/test/renderWithProviders';
import { createTestServices } from '@/test/services';
import { describe, expect, it, vi } from 'vitest';

describe('engine lifecycle', () => {
  it('keeps running and paused analysis independent of Theory, and stops only when Engine closes', () => {
    const services = createTestServices();
    const store = setupTestStore({}, services);

    store.dispatch(workspace.actions.toggleEngine());
    const first = store.getState().engine.request!;
    services.engine.emit(first, 'info depth 10 score cp 30 pv e2e4');
    const firstOutput = selectEngineOutput(store.getState());

    store.dispatch(workspace.actions.toggleTheory());
    expect(store.getState().workspace).toMatchObject({ engineOpen: true, theoryOpen: true });
    expect(store.getState().engine.request).toBe(first);
    expect(selectEngineOutput(store.getState())).toBe(firstOutput);
    expect(services.engine.search).toHaveBeenCalledOnce();
    expect(services.engine.stop).not.toHaveBeenCalled();

    store.dispatch(positionSelected({ id: 'e2e4' }));
    const next = store.getState().engine.request!;
    expect(next.id).not.toBe(first.id);
    expect(services.engine.search).toHaveBeenCalledTimes(2);
    services.engine.emit(next, 'info depth 10 score cp 20 pv e7e5');
    const pausedOutput = selectEngineOutput(store.getState());

    store.dispatch(engine.actions.setPaused(true));
    store.dispatch(workspace.actions.closeTheory());
    store.dispatch(workspace.actions.toggleTheory());
    expect(store.getState().engine.paused).toBe(true);
    expect(selectEngineOutput(store.getState())).toBe(pausedOutput);
    expect(services.engine.search).toHaveBeenCalledTimes(2);
    expect(services.engine.stop).toHaveBeenCalledOnce();

    store.dispatch(engine.actions.setPaused(false));
    expect(services.engine.search).toHaveBeenCalledTimes(3);
    store.dispatch(workspace.actions.closeEngine());
    expect(services.engine.stop).toHaveBeenCalledTimes(2);
    expect(store.getState().workspace).toMatchObject({ engineOpen: false, theoryOpen: true });
  });

  it('restores the deepest result on revisit, including while paused', () => {
    const services = createTestServices();
    const store = setupTestStore({}, services);

    store.dispatch(workspace.actions.toggleEngine());
    expect(selectEngineOutput(store.getState())).toBeNull();

    const first = services.engine.search.mock.calls[0][0];

    services.engine.emit(first, 'info depth 10 seldepth 12 score cp 30 pv e2e4');
    expect(selectEngineOutput(store.getState())?.cp).toBe(30);

    store.dispatch(engine.actions.setPaused(true));
    expect(selectEngineOutput(store.getState())?.cp).toBe(30);

    store.dispatch(engine.actions.setPaused(false));
    store.dispatch(positionSelected({ id: 'e2e4' }));
    expect(selectEngineOutput(store.getState())).toBeNull();

    store.dispatch(engine.actions.setPaused(true));
    store.dispatch(positionSelected({ id: '' }));
    expect(selectEngineOutput(store.getState())).toMatchObject({ depth: 10, cp: 30 });

    store.dispatch(engine.actions.setPaused(false));
    const revisit = services.engine.search.mock.calls.at(-1)![0];
    services.engine.emit(revisit, 'info depth 5 score cp 70 pv d2d4');
    expect(selectEngineOutput(store.getState())).toMatchObject({ depth: 10, cp: 30, pv: ['e2e4'] });
    services.engine.emit(revisit, 'info depth 11 score cp 80 pv d2d4');
    expect(selectEngineOutput(store.getState())).toMatchObject({ depth: 11, cp: 80, pv: ['d2d4'] });
  });

  it('rejects late output after replacement and after pausing', () => {
    const services = createTestServices();
    const store = setupTestStore({}, services);

    store.dispatch(workspace.actions.toggleEngine());

    const old = services.engine.search.mock.calls[0][0];

    store.dispatch(positionSelected({ id: 'e2e4' }));
    services.engine.emit(old, 'info depth 10 score cp 99 pv e2e4');
    expect(selectEngineOutput(store.getState())).toBeNull();

    const current = services.engine.search.mock.calls.at(-1)![0];

    services.engine.emit(current, 'info depth 10 score cp 12 pv e7e5');
    expect(selectEngineOutput(store.getState())?.cp).toBe(12);

    store.dispatch(engine.actions.setPaused(true));
    services.engine.emit(current, 'info depth 11 score cp 99 pv e7e5');
    expect(selectEngineOutput(store.getState())?.cp).toBe(12);
  });

  it('pauses on an engine error', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});

    const services = createTestServices();
    const store = setupTestStore({}, services);

    store.dispatch(workspace.actions.toggleEngine());
    services.engine.fail('boom');
    expect(selectEngineRunning(store.getState())).toBe(false);
    expect(services.engine.stop).toHaveBeenCalledOnce();

    log.mockRestore();
  });
});

it.each([
  ['f3', 'e5', 'g4', 'Qh4#'],
  ['e4', 'e5', 'Qh5', 'Nc6', 'Bc4', 'Nf6', 'Qxf7#'],
])('does not start an engine for a finished game: %j', (...moves) => {
  const services = createTestServices();
  const store = setupTestStore({ exploration: routeFixture(moves) }, services);

  store.dispatch(workspace.actions.toggleEngine());
  expect(selectEngineRunning(store.getState())).toBe(false);
  expect(services.engine.search).not.toHaveBeenCalled();

  store.dispatch(positionSelected({ id: '' }));
  expect(services.engine.search).toHaveBeenCalledOnce();
});
