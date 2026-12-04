import { TransformMatrix } from '@visx/zoom/lib/types';
import { createContext, useContext } from 'react';

import type { TreeZoom } from '@/features/tree/types';

type ZoomContextType = {
  zoom: TreeZoom;
  transformRef: React.MutableRefObject<TransformMatrix>;
};

export const ZoomContext = createContext<ZoomContextType | null>(null);

export function useTreeZoom() {
  const context = useContext(ZoomContext);

  if (!context) {
    throw new Error('Tree zoom requires a ZoomProvider');
  }

  return context;
}
