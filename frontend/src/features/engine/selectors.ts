import { selectCurrentFen, selectTerminalPosition } from '@/features/exploration/selectors';
import type { RootState } from '@/app/store';
import { selectEngineOpen } from '@/features/workspace/selectors';

export const selectEngineEnabled = (state: RootState) =>
  selectEngineOpen(state) && !state.engine.paused && !selectTerminalPosition(state);
export const selectEngineRunning = (state: RootState) =>
  selectEngineEnabled(state) && !state.engine.complete;

export const selectEngineOutput = (state: RootState) =>
  selectEngineOpen(state) && !state.engine.error
    ? (state.engine.evaluations[selectCurrentFen(state)] ?? null)
    : null;
