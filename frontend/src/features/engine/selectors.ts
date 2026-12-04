import { selectTerminalPosition } from '@/features/exploration/selectors';
import type { RootState } from '@/app/store';
import { selectEngineOpen } from '@/features/workspace/selectors';

export const selectEngineRunning = (state: RootState) =>
  selectEngineOpen(state) && !state.engine.paused && !selectTerminalPosition(state);
// Navigation and new searches clear output atomically; pausing retains that result.
export const selectEngineOutput = (state: RootState) =>
  selectEngineOpen(state) && !state.engine.error ? state.engine.output : null;
