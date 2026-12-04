import type { EngineSearch } from '@/features/engine/client';
import { parseEngineOutput } from '@/features/engine/lib/parser';
import type { EngineOutput } from '@/features/engine/types';
import { positionSelected } from '@/features/exploration/events';
import { workspace } from '@/features/workspace/model';
import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

interface EngineState {
  paused: boolean;
  request: EngineSearch | null;
  output: EngineOutput | null;
  error: string | null;
}

const initialState: EngineState = {
  paused: false,
  request: null,
  output: null,
  error: null,
};

export const engine = createSlice({
  name: 'engine',
  initialState,
  reducers: {
    setPaused(state, action: PayloadAction<boolean>) {
      state.paused = action.payload;
    },

    searchRequested(state, action: PayloadAction<EngineSearch>) {
      state.request = action.payload;
      state.output = null;
      state.error = null;
    },

    searchStopped(state) {
      state.request = null;
    },

    reportOutput(state, action: PayloadAction<{ requestId: number; fen: string; line: string }>) {
      if (
        !state.paused &&
        state.request?.id === action.payload.requestId &&
        state.request.fen === action.payload.fen
      ) {
        state.output = parseEngineOutput(action.payload.line);
      }
    },

    reportError(state, action: PayloadAction<string>) {
      state.error = action.payload;
      state.paused = true;
      state.request = null;
    },
  },

  extraReducers: (builder) => {
    builder.addCase(positionSelected, (state) => {
      state.output = null;
      state.request = null;
    });

    builder.addCase(workspace.actions.toggleEngine, (state) => {
      state.paused = false;
    });
  },
});
