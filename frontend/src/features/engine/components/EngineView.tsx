import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { engine } from '@/features/engine/model';
import { selectEngineOutput, selectEngineRunning } from '@/features/engine/selectors';
import { formatEngineEval } from '@/features/engine/lib/eval';
import {
  selectCurrentFen,
  selectCurrentId,
  selectSideToMove,
  selectTerminalPosition,
} from '@/features/exploration/selectors';
import { useCallback, useRef } from 'react';
import { FiPause, FiPlay, FiRotateCw } from 'react-icons/fi';
import EnginePrincipalVariation from './EnginePrincipalVariation';
import './EngineView.css';

export default function EngineView({ compact = false }: { compact?: boolean }) {
  const dispatch = useAppDispatch();
  const terminal = useAppSelector(selectTerminalPosition);
  const running = useAppSelector(selectEngineRunning);
  const complete = useAppSelector((state) => state.engine.complete);
  const error = useAppSelector((state) => state.engine.error);
  const current = useAppSelector(selectEngineOutput);
  const fen = useAppSelector(selectCurrentFen);
  const route = useAppSelector(selectCurrentId);
  const sideToMove = useAppSelector(selectSideToMove);

  const control = useRef<HTMLButtonElement | null>(null);
  const setControl = useCallback((button: HTMLButtonElement | null) => {
    // A natural finish can remove Pause while a keyboard user is focused on it.
    if (!button && control.current && document.activeElement === control.current) {
      control.current.closest<HTMLElement>('.gt-engine-pane')?.focus({ preventScroll: true });
    }
    control.current = button;
  }, []);

  const evaluation = current ? formatEngineEval(current, sideToMove, navigator.language) : '';
  const score = evaluation === '-' ? '' : evaluation;
  const pausedLine = !running && !complete && !error && !terminal && Boolean(current?.pv?.length);

  let status = '';

  if (terminal !== null) {
    status = terminal;
  } else if (error) {
    status = 'Analysis unavailable';
  } else if (!running && !complete && !pausedLine) {
    status = 'Paused';
  } else if (running && !current) {
    status = 'Analyzing…';
  }

  const variation = (
    <EnginePrincipalVariation
      fen={fen}
      routeId={route}
      pvMoves={current?.pv ?? []}
      compact={compact}
      status={status}
    />
  );

  const depth = current?.depth;
  const explanation =
    terminal ??
    `Stockfish 19. Depth ${depth ?? 'unavailable'}. White perspective: positive pawn scores favor White, negative favor Black. M means moves to mate.`;

  const depthLabel = (
    <span className="gt-engine-depth">
      <span>depth</span>
      <b>{depth ?? '—'}</b>
    </span>
  );

  let action = 'Resume analysis';
  let ActionIcon = FiPlay;

  if (error) {
    action = 'Retry engine analysis';
    ActionIcon = FiRotateCw;
  } else if (running) {
    action = 'Pause analysis';
    ActionIcon = FiPause;
  }

  return (
    <>
      <header
        className="gt-engine-header"
        data-compact={compact}
        data-complete={complete || undefined}
      >
        <div className="gt-engine-eval" title={explanation}>
          <span className="gt-engine-header-score" data-testid="engine-header-score">
            {score || '—'}
          </span>
        </div>

        {compact && variation}
        {compact ? (
          depthLabel
        ) : (
          <div className="gt-engine-identity">
            <span className="gt-engine-name">Stockfish 19</span>
            {depthLabel}
          </div>
        )}

        {complete && (
          <span className="gt-engine-control-status" role="status">
            Complete
          </span>
        )}
        {!terminal && !complete && (
          <div className="gt-engine-actions">
            {pausedLine && !compact && (
              <span className="gt-engine-control-status" role="status">
                Paused
              </span>
            )}
            <button
              ref={setControl}
              type="button"
              className="gt-engine-control"
              data-running={running}
              onClick={() => dispatch(engine.actions.setPaused(error ? false : running))}
              aria-label={action}
              title={action}
            >
              <ActionIcon
                aria-hidden="true"
                fill={error ? 'none' : 'currentColor'}
                stroke={error ? 'currentColor' : 'none'}
              />
            </button>
          </div>
        )}
      </header>

      {!compact && variation}
    </>
  );
}
