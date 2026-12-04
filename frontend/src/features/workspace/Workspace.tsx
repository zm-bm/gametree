import { useAppDispatch, useAppSelector } from '@/app/hooks';
import TreeCanvas from '@/features/tree/TreeCanvas';
import { workspace } from '@/features/workspace/model';
import { selectTheoryOpen } from '@/features/workspace/selectors';
import '@/features/workspace/Workspace.css';
import type { WorkspaceLayout } from './useWorkspaceLayout';
import { useCallback, useLayoutEffect, useRef } from 'react';
import { useToolPanelFocus } from './useToolPanelFocus';
import LazyTool from './LazyTool';
import { selectTreeSource } from '@/features/exploration/selectors';
import { gameSourceLabel } from '@/features/exploration/lib/gameSource';

const loadTheory = () => import('@/features/theory/components/TheoryReader');

export default function Workspace({ layout }: { layout: WorkspaceLayout }) {
  const dispatch = useAppDispatch();
  const theoryOpen = useAppSelector(selectTheoryOpen);
  const source = useAppSelector(selectTreeSource);
  const { theoryDocked } = layout;
  const treeRef = useRef<HTMLDivElement>(null);
  const paneRef = useRef<HTMLElement>(null);
  const hidden = theoryOpen && !theoryDocked;

  const close = useCallback(() => dispatch(workspace.actions.closeTheory()), [dispatch]);

  useLayoutEffect(() => {
    treeRef.current?.toggleAttribute('inert', hidden);
  }, [hidden]);

  useToolPanelFocus('theory', paneRef);

  return (
    <section className="gt-workspace-region" aria-label="Exploration workspace">
      <div
        className="gt-workspace-body"
        data-theory-open={theoryOpen}
        data-theory-docked={theoryDocked}
      >
        <div
          ref={treeRef}
          className="gt-workspace-tree"
          aria-hidden={hidden || undefined}
          data-hidden={hidden}
        >
          <TreeCanvas />
        </div>

        {theoryOpen && (
          <aside
            ref={paneRef}
            id="workspace-theory-panel"
            className="gt-tool-pane"
            tabIndex={-1}
            data-own-navigation=""
            aria-label="Theory"
          >
            <header className="gt-tool-header">
              <div className="gt-tool-heading">
                <h2>Theory</h2>
                {hidden && (
                  <span
                    className="gt-tool-source"
                    title={`Next moves source: ${gameSourceLabel(source, 'full')}`}
                  >
                    Moves · {gameSourceLabel(source)}
                  </span>
                )}
              </div>

              <button type="button" aria-label="Close theory panel" onClick={close}>
                ×
              </button>
            </header>

            <div className="gt-tool-body gt-tool-body--theory" data-own-navigation="">
              <LazyTool name="Theory" load={loadTheory} />
            </div>
          </aside>
        )}
      </div>
    </section>
  );
}
