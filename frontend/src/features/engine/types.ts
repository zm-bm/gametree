export type EngineOutput = {
  depth: number;
  cp?: number;
  mate?: number;
  pv?: string[];
};

export interface NormalizedEngineScore {
  cp?: number;
  mate?: number;
}
