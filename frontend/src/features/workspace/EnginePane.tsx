import { useRef } from 'react';
import LazyTool from './LazyTool';
import { engine } from '@/features/engine/model';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { selectEngineOpen } from './selectors';
import { useToolPanelFocus } from './useToolPanelFocus';

const loadEngine = () => import('@/features/engine/components/EngineView');

export default function EnginePane({ compact = false }: { compact?: boolean }) {
  const dispatch = useAppDispatch();
  const active = useAppSelector(selectEngineOpen);
  const panel = useRef<HTMLElement>(null);

  useToolPanelFocus('engine', panel);

  return (
    active && (
      <aside
        ref={panel}
        id="workspace-engine-panel"
        className="gt-engine-pane"
        data-compact={compact}
        tabIndex={-1}
        aria-label="Engine"
        title="Stockfish 19 analysis"
      >
        <LazyTool
          name="Engine"
          load={loadEngine}
          compact={compact}
          onFailure={() => dispatch(engine.actions.setPaused(true))}
        />
      </aside>
    )
  );
}
