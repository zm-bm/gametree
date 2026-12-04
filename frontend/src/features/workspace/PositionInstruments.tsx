import { useAppSelector } from '@/app/hooks';
import ChessBoard from '@/features/board/ChessBoard';
import RouteHistory from '@/features/exploration/components/RouteHistory';
import '@/features/workspace/PositionInstruments.css';
import NextMoves from '@/features/exploration/components/NextMoves';
import EnginePane from './EnginePane';
import type { WorkspaceLayout } from './useWorkspaceLayout';
import { useOpeningEntry } from '@/features/exploration/hooks/useOpeningEntry';
import { selectCurrentId } from '@/features/exploration/selectors';
import PositionToolbar from './PositionToolbar';
import HelpButton from './help/HelpButton';

export default function PositionInstruments({ layout }: { layout: WorkspaceLayout }) {
  const { instruments } = layout;
  const compact = instruments !== 'regular-sidebar';
  const id = useAppSelector(selectCurrentId);
  const opening = useOpeningEntry(id);
  const name = opening?.name || (id ? 'Current position' : 'Starting position');
  // Keep visual and keyboard order aligned without remounting either pane.
  const comparison = (
    <div key="moves" className="gt-instrument-details" data-compact={compact}>
      <NextMoves compact={compact} />
    </div>
  );
  const analysis = <EnginePane key="engine" compact={compact} />;
  const identity = (
    <div key="identity" className="gt-instrument-summary">
      <div className="gt-position-summary-overview">
        <h1
          className="gt-position-summary-title"
          title={opening?.eco ? `${name} (${opening.eco})` : name}
        >
          {name}
        </h1>
        {opening?.eco && <span className="gt-position-summary-eco">{opening.eco}</span>}
      </div>
      <HelpButton />
    </div>
  );
  const route = (
    <div key="route" className="gt-position-route-row">
      <PositionToolbar />
      <RouteHistory />
    </div>
  );
  const board = (
    <section
      key="board"
      className="gt-board-hud"
      data-testid="board-hud"
      aria-label="Current position board"
    >
      <div className="gt-board-hud-board" data-testid="board-hud-board">
        <ChessBoard className="gt-board-hud-board-surface" layoutKey={instruments} />
      </div>
    </section>
  );

  return (
    <section
      className="gt-board-hud-region"
      data-testid="board-hud-region"
      data-instrument-layout={instruments}
      aria-label="Position instruments"
    >
      {[identity, route, board, ...(compact ? [comparison, analysis] : [analysis, comparison])]}
    </section>
  );
}
