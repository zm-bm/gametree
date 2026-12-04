import { engine } from '@/features/engine/model';
import { selectEngineRunning } from '@/features/engine/selectors';
import { positionSelected } from '@/features/exploration/events';
import { exploration } from '@/features/exploration/model';
import { workspace } from '@/features/workspace/model';
import { setupTestStore } from '@/test/renderWithProviders';
import { expect, it } from 'vitest';

it('keeps tool visibility independent while retaining pause state and invalidating previews', () => {
  const store = setupTestStore();

  store.dispatch(exploration.actions.setHover('e2e4'));
  store.dispatch(workspace.actions.toggleEngine());
  store.dispatch(engine.actions.setPaused(true));
  expect(store.getState().workspace.engineOpen).toBe(true);
  expect(selectEngineRunning(store.getState())).toBe(false);
  expect(store.getState().exploration.hoverId).toBeNull();

  store.dispatch(workspace.actions.toggleTheory());
  expect(store.getState().workspace).toMatchObject({ engineOpen: true, theoryOpen: true });
  expect(store.getState().engine.paused).toBe(true);

  store.dispatch(workspace.actions.closeEngine());
  store.dispatch(workspace.actions.toggleEngine());
  expect(selectEngineRunning(store.getState())).toBe(true);
  expect(store.getState().workspace.theoryOpen).toBe(true);

  store.dispatch(workspace.actions.closeTheory());
  expect(store.getState().workspace).toMatchObject({ engineOpen: true, theoryOpen: false });
});

it('clears a pending promotion on navigation', () => {
  const store = setupTestStore({ workspace: { boardPromotionTarget: ['a7', 'a8'] } });

  store.dispatch(positionSelected({ id: 'e2e4' }));
  expect(store.getState().workspace.boardPromotionTarget).toBeNull();
});
