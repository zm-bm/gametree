import { createSelector } from '@reduxjs/toolkit';
import { getChildPathId } from '@/features/exploration/lib/path';
import {
  selectCurrentFen,
  selectCurrentId,
  selectTerminalPosition,
} from '@/features/exploration/selectors';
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

export const selectEngineSuggestionId = createSelector(
  [selectCurrentId, (state: RootState) => selectEngineOutput(state)?.pv?.[0]],
  (parentId, lan) => (lan ? getChildPathId(parentId, { lan }) : null),
);
