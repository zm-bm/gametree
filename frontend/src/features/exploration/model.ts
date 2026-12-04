import { openingsApi } from '@/features/exploration/api';
import { engine } from '@/features/engine/model';
import { positionSelected } from '@/features/exploration/events';
import { addNodesToTree, addPlayedMoveToTree } from '@/features/exploration/lib/nodeRecords';
import { getParentPathId, getPathIds, isProperAncestor } from '@/features/exploration/lib/path';
import type {
  OpeningTotals,
  TreeSource,
  TreeStore,
  WinGapBaseline,
} from '@/features/exploration/types';
import { workspace } from '@/features/workspace/model';
import type { Id } from '@/shared/chess/types';
import { createSlice, isAnyOf, type PayloadAction } from '@reduxjs/toolkit';

type HoverIntent = { generation: number; owner: string };

interface ExplorationState {
  nodes: TreeStore;
  currentId: Id;
  lastVisitedChildByParent: Record<Id, Id>;
  explored: Record<Id, true>;
  foldedBranchIds: Record<Id, true>;
  hoverId: Id | null;
  hoverGeneration: number;
  hoverOwner: string | null;
  treeSource: TreeSource;
  winGapBaseline: WinGapBaseline;
  treeMinFrequencyPct: number;
  treeMoveLimit: number;
}

const initialState: ExplorationState = {
  nodes: {},
  currentId: '',
  lastVisitedChildByParent: {},
  explored: { '': true },
  foldedBranchIds: {},
  hoverId: null,
  hoverGeneration: 0,
  hoverOwner: null,
  treeSource: 'otb',
  winGapBaseline: 'parent',
  treeMinFrequencyPct: 0.5,
  treeMoveLimit: 5,
};

function invalidateHover(state: ExplorationState) {
  state.hoverId = null;
  state.hoverOwner = null;
  state.hoverGeneration++;
}

export const exploration = createSlice({
  name: 'exploration',
  initialState,
  reducers: {
    setBranchFolded(
      state,
      { payload: { id, folded } }: PayloadAction<{ id: Id; folded: boolean }>,
    ) {
      if (!state.nodes[id] || Boolean(state.foldedBranchIds[id]) === folded) {
        return;
      }

      if (folded && (isProperAncestor(id, state.currentId) || !state.nodes[id].children.length)) {
        return;
      }

      if (folded) {
        state.foldedBranchIds[id] = true;
      } else {
        delete state.foldedBranchIds[id];
      }

      invalidateHover(state);
    },

    addNodes(state, action: PayloadAction<{ nodeId: Id; openingData: OpeningTotals }>) {
      addNodesToTree(state.nodes, action.payload.nodeId, action.payload.openingData);
    },

    setHover(state, action: PayloadAction<Id | null>) {
      invalidateHover(state);
      state.hoverId = action.payload;
    },

    beginHoverIntent(state, { payload }: PayloadAction<HoverIntent>) {
      if (payload.generation === state.hoverGeneration) {
        state.hoverOwner = payload.owner;
      }
    },

    previewHover(state, { payload }: PayloadAction<HoverIntent & { id: Id }>) {
      if (payload.generation === state.hoverGeneration && payload.owner === state.hoverOwner) {
        state.hoverId = payload.id;
      }
    },

    endHoverIntent(state, { payload }: PayloadAction<HoverIntent>) {
      if (payload.generation === state.hoverGeneration && payload.owner === state.hoverOwner) {
        state.hoverId = null;
        state.hoverOwner = null;
      }
    },

    setTreeSource(state, action: PayloadAction<TreeSource>) {
      state.treeSource = action.payload;
    },

    setWinGapBaseline(state, action: PayloadAction<WinGapBaseline>) {
      state.winGapBaseline = action.payload;
    },

    setTreeMinFrequencyPct(state, action: PayloadAction<number>) {
      state.treeMinFrequencyPct = action.payload;
    },

    setTreeMoveLimit(state, action: PayloadAction<number>) {
      state.treeMoveLimit = action.payload;
    },
  },

  extraReducers: (builder) => {
    builder.addCase(positionSelected, (state, { payload }) => {
      if (payload.move) {
        addPlayedMoveToTree(state.nodes, state.currentId, payload.move);
      }

      state.currentId = payload.id;
      state.explored[payload.id] = true;

      for (const ancestor of getPathIds(payload.id)) {
        if (ancestor !== payload.id) {
          delete state.foldedBranchIds[ancestor];
        }
      }

      const parentId = getParentPathId(payload.id);

      if (parentId !== null) {
        state.lastVisitedChildByParent[parentId] = payload.id;
      }

      invalidateHover(state);
    });

    builder.addCase(engine.actions.setPaused, (state, action) => {
      if (!action.payload) {
        invalidateHover(state);
      }
    });

    builder.addMatcher(openingsApi.endpoints.getNodes.matchFulfilled, (state, action) => {
      addNodesToTree(state.nodes, action.meta.arg.originalArgs.nodeId, action.payload);
    });

    builder.addMatcher(
      isAnyOf(
        workspace.actions.closeEngine,
        workspace.actions.closeTheory,
        workspace.actions.toggleEngine,
        workspace.actions.toggleTheory,
        workspace.actions.openHelp,
        workspace.actions.closeHelp,
        workspace.actions.setMoveOptionsExpanded,
      ),
      invalidateHover,
    );
  },
});
