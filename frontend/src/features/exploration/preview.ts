import type { RootState } from '@/app/store';
import { exploration } from './model';
import type { ThunkAction, UnknownAction } from '@reduxjs/toolkit';

// Invalidating the generation also cancels pending intent callbacks and stale leaves.
export const dismissPreview =
  (): ThunkAction<boolean, RootState, unknown, UnknownAction> => (dispatch, getState) => {
    const { hoverId, hoverOwner } = getState().exploration;

    if (hoverId === null && hoverOwner === null) {
      return false;
    }

    dispatch(exploration.actions.setHover(null));

    return true;
  };
