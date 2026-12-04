import type { ReactElement } from 'react';
import { TreeDimensionsContext } from '@/features/tree/context/TreeDimensionsContext';
import { ZoomContext } from '@/features/tree/context/ZoomContext';
import type { TreeZoom } from '@/features/tree/types';
import { renderWithProviders, type RenderOptionsWithStore } from './renderWithProviders';
import { createTestZoom } from './treeFixtures';

type TreeViewRenderOptions = RenderOptionsWithStore & {
  dimensions?: { width?: number; height?: number };
  zoomOverrides?: Partial<TreeZoom>;
};

export function renderTreeViewWithContexts(ui: ReactElement, options: TreeViewRenderOptions = {}) {
  const { dimensions: overrides, zoomOverrides, ...renderOptions } = options;
  const dimensions = { width: 900, height: 500, ...overrides };
  const zoom = { ...createTestZoom(), ...zoomOverrides };
  const transformRef = { current: zoom.transformMatrix };

  const wrap = (content: ReactElement) => (
    <TreeDimensionsContext.Provider value={dimensions}>
      <ZoomContext.Provider value={{ zoom, transformRef }}>{content}</ZoomContext.Provider>
    </TreeDimensionsContext.Provider>
  );

  const result = renderWithProviders(wrap(ui), renderOptions);

  return { ...result, rerender: (content: ReactElement) => result.rerender(wrap(content)) };
}
