import type { Id, Move } from '@/shared/chess/types';

export type SourceStats = {
  white: number;
  draws: number;
  black: number;
  total: number;
};

export type OpeningMove = {
  uci: string;
  otb: SourceStats;
  online: SourceStats;
  total: number;
};

export type OpeningTotals = {
  play: string[];
  otb: SourceStats;
  online: SourceStats;
  moves: OpeningMove[];
};

export type TreeSource = 'otb' | 'online';
export type WinGapBaseline = 'parent' | 'equal';

export type NodeStats = Record<TreeSource, SourceStats>;

export type TreeStoreNode = {
  id: Id;
  childrenLoaded: boolean;
  move: Move | null;
  edgeStats: NodeStats;
  positionStats: NodeStats;
  children: string[];
};

export type TreeStore = Record<Id, TreeStoreNode>;

export type TreeStructureNode = Readonly<{
  id: Id;
  parentId: Id | null;
  childIds: readonly Id[];
  primaryChildId: Id | null;
}>;

export type TreeStructure = Readonly<{
  rootId: Id;
  nodes: readonly TreeStructureNode[];
  byId: Readonly<Record<Id, TreeStructureNode>>;
}>;
