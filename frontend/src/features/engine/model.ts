import type { EngineSearch } from '@/features/engine/client';
import { parseEngineOutput } from '@/features/engine/lib/parser';
import type { EngineOutput } from '@/features/engine/types';
import { positionSelected } from '@/features/exploration/events';
import { workspace } from '@/features/workspace/model';
import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export const ENGINE_CACHE_LIMIT = 128;

interface EngineState {
  paused: boolean;
  complete: boolean;
  request: EngineSearch | null;
  evaluations: Record<string, EngineOutput>;
  error: string | null;
}

const initialState: EngineState = {
  paused: false,
  complete: false,
  request: null,
  evaluations: {},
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
      state.complete = false;
      state.request = action.payload;
      state.error = null;
    },

    searchCompleted(state, action: PayloadAction<EngineSearch>) {
      if (state.request?.id === action.payload.id && state.request.fen === action.payload.fen) {
        state.complete = true;
        state.request = null;
      }
    },

    searchStopped(state) {
      state.complete = false;
      state.request = null;
    },

    reportOutput(state, action: PayloadAction<{ requestId: number; fen: string; line: string }>) {
      const { requestId, fen, line } = action.payload;
      if (state.paused || state.request?.id !== requestId || state.request.fen !== fen) {
        return;
      }

      const output = parseEngineOutput(line);
      const previous = state.evaluations[fen];
      if (previous && previous.depth > output.depth) {
        return;
      }

      if (!previous) {
        // FEN keys retain insertion order. Evict the oldest position when the cache fills.
        const positions = Object.keys(state.evaluations);
        if (positions.length >= ENGINE_CACHE_LIMIT) {
          delete state.evaluations[positions[0]];
        }
      }
      state.evaluations[fen] = output;
    },

    reportError(state, action: PayloadAction<string>) {
      state.complete = false;
      state.error = action.payload;
      state.paused = true;
      state.request = null;
    },
  },

  extraReducers: (builder) => {
    builder.addCase(positionSelected, (state) => {
      state.complete = false;
      state.request = null;
    });

    builder.addCase(workspace.actions.toggleEngine, (state) => {
      state.paused = false;
    });
  },
});
