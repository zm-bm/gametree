import type { RootState } from '@/app/store';
import { positionSelected } from '@/features/exploration/events';
import { eligibleChildIds } from '@/features/exploration/lib/treeStructure';
import { getChildPathId, getParentPathId } from '@/features/exploration/lib/path';
import {
  selectCurrentTreeNode,
  selectLogicalTreeStructure,
  selectTreeStructure,
} from '@/features/exploration/selectors';
import type { Id, Move } from '@/shared/chess/types';
import type { ThunkAction, UnknownAction } from '@reduxjs/toolkit';

type NavigationIntent =
  | { kind: 'to'; id: Id }
  | { kind: 'move'; move: Move }
  | { kind: 'parent' | 'child' | 'previous-sibling' | 'next-sibling' };

function resolveNavigation(state: RootState, intent: NavigationIntent): Id | null {
  const {
    currentId,
    nodes,
    lastVisitedChildByParent,
    treeMinFrequencyPct,
    treeMoveLimit,
    treeSource,
  } = state.exploration;

  if (intent.kind === 'move') {
    return getChildPathId(currentId, intent.move);
  }

  if (intent.kind === 'to') {
    return nodes[intent.id] ? intent.id : null;
  }

  if (intent.kind === 'parent') {
    const parentId = getParentPathId(currentId);

    return parentId !== null && nodes[parentId] ? parentId : null;
  }

  const current = selectCurrentTreeNode(state);

  if (intent.kind === 'child') {
    const children =
      selectLogicalTreeStructure(state)?.byId[currentId]?.childIds ??
      nodes[currentId]?.children ??
      [];
    const remembered = lastVisitedChildByParent[currentId];

    if (remembered && children.includes(remembered) && nodes[remembered]) {
      return remembered;
    }

    return (
      eligibleChildIds(nodes, currentId, treeMinFrequencyPct, treeMoveLimit, treeSource).find(
        (id) => children.includes(id),
      ) ?? null
    );
  }

  const parentId = current?.parentId;
  const siblings =
    parentId !== null && parentId !== undefined
      ? (selectTreeStructure(state)?.byId[parentId]?.childIds ?? [])
      : [];
  const index = siblings.indexOf(currentId);

  if (index < 0) {
    return null;
  }

  return siblings[index + (intent.kind === 'next-sibling' ? 1 : -1)] ?? null;
}

type NavigationThunk = ThunkAction<void, RootState, unknown, UnknownAction>;

function navigate(intent: NavigationIntent): NavigationThunk {
  return (dispatch, getState) => {
    const id = resolveNavigation(getState(), intent);

    if (id !== null) {
      dispatch(positionSelected({ id, ...(intent.kind === 'move' ? { move: intent.move } : {}) }));
    }
  };
}

export const navigateToId = (id: Id) => navigate({ kind: 'to', id });
export const commitMove = (move: Move) => navigate({ kind: 'move', move });
export const navigateToParent = () => navigate({ kind: 'parent' });
export const navigateToChild = () => navigate({ kind: 'child' });
export const navigatePrevSibling = () => navigate({ kind: 'previous-sibling' });
export const navigateNextSibling = () => navigate({ kind: 'next-sibling' });
