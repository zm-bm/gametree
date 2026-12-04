import { createContext } from 'react';

interface TreeDimensions {
  width: number;
  height: number;
}

export const TreeDimensionsContext = createContext<TreeDimensions>({ width: 0, height: 0 });
