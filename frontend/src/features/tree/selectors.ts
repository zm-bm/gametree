import {
  selectCurrentVisibleId,
  selectFoldedBranchIds,
  selectLogicalTreeStructure,
  selectTreeStructure,
} from '@/features/exploration/selectors';
import type { RootState } from '@/app/store';
import { createSelector } from '@reduxjs/toolkit';
import { createTreeLayout } from './lib/treeLayout';

export const selectTreeLayout = createSelector([selectTreeStructure], createTreeLayout);

export const selectCurrentLayoutNode = createSelector(
  [selectTreeLayout, selectCurrentVisibleId],
  (layout, id) => layout?.byId[id] ?? null,
);

export const selectNodeHasDisclosure = (state: RootState, id: string) =>
  Boolean(
    selectFoldedBranchIds(state)[id] ||
    selectLogicalTreeStructure(state)?.byId[id]?.childIds.length,
  );
