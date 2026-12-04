import { positionSelected } from '@/features/exploration/events';
import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { Square } from 'chess.js';

export type WorkspaceTool = 'engine' | 'theory';

interface WorkspaceState {
  engineOpen: boolean;
  theoryOpen: boolean;
  helpOpen: boolean;
  boardPromotionTarget: [Square, Square] | null;
  moveOptionsExpanded: boolean;
}

const initialState: WorkspaceState = {
  engineOpen: false,
  theoryOpen: false,
  helpOpen: false,
  boardPromotionTarget: null,
  moveOptionsExpanded: false,
};

export const workspace = createSlice({
  name: 'workspace',
  initialState,
  reducers: {
    openHelp(state) {
      state.helpOpen = true;
    },

    closeHelp(state) {
      state.helpOpen = false;
    },

    setMoveOptionsExpanded(state, action: PayloadAction<boolean>) {
      state.moveOptionsExpanded = action.payload;
    },

    setPromotionTarget(state, action: PayloadAction<[Square, Square] | null>) {
      state.boardPromotionTarget = action.payload;
    },

    closeEngine(state) {
      state.engineOpen = false;
    },

    closeTheory(state) {
      state.theoryOpen = false;
    },

    toggleTheory(state) {
      state.theoryOpen = !state.theoryOpen;
    },

    toggleEngine(state) {
      state.engineOpen = !state.engineOpen;
    },
  },

  extraReducers: (builder) => {
    builder.addCase(positionSelected, (state) => {
      state.boardPromotionTarget = null;
    });
  },
});
