import type { Id, Move } from '@/shared/chess/types';
import { createAction } from '@reduxjs/toolkit';

export const positionSelected = createAction<{ id: Id; move?: Move }>(
  'exploration/positionSelected',
);
