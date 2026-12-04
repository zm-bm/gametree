import type { RootState } from '@/app/store';
import { isProperAncestor } from './lib/path';
import { exploration } from './model';
import { selectLogicalTreeStructure } from './selectors';
import type { Id } from '@/shared/chess/types';
import type { ThunkAction, UnknownAction } from '@reduxjs/toolkit';

export const toggleBranchFold =
  (id: Id): ThunkAction<void, RootState, unknown, UnknownAction> =>
  (dispatch, getState) => {
    const state = getState();
    const folded = Boolean(state.exploration.foldedBranchIds[id]);

    if (isProperAncestor(id, state.exploration.currentId)) {
      return;
    }

    if (!folded && !selectLogicalTreeStructure(state)?.byId[id]?.childIds.length) {
      return;
    }

    dispatch(exploration.actions.setBranchFolded({ id, folded: !folded }));
  };
