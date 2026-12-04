import type { RootState } from '@/app/store';

export const selectEngineOpen = (state: RootState) => state.workspace.engineOpen;
export const selectTheoryOpen = (state: RootState) => state.workspace.theoryOpen;
export const selectBoardPromotionTarget = (state: RootState) =>
  state.workspace.boardPromotionTarget;
