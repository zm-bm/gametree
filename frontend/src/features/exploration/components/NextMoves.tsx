import type { KeyboardEvent, ReactNode } from 'react';
import { useAppDispatch } from '@/app/hooks';
import { navigateToId } from '../navigation';
import { useMoveOptions } from '../hooks/useMoveOptions';
import { useMoveResults } from '../hooks/useMoveResults';
import { useMoveList } from '../hooks/useMoveList';
import { MoveOptionsButton, MoveOptionsEditor } from './MoveOptions';
import MoveResultRow from './MoveResultRow';
import './NextMoves.css';

export default function NextMoves({ compact }: { compact: boolean }) {
  const dispatch = useAppDispatch();
  const results = useMoveResults();
  const options = useMoveOptions(results.source);
  const view = useMoveList({
    id: results.id,
    source: results.source,
    visible: !options.expanded,
    recovering: results.recovering,
    compact,
  });

  const { kind, isFetching, recovering, retained } = results;

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (
      event.key !== 'Escape' ||
      event.defaultPrevented ||
      !options.expanded ||
      !(event.target instanceof Element) ||
      !event.target.closest('[data-move-options]')
    ) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    options.close();
  }

  function selectMove(id: string) {
    view.beforeSelect();
    dispatch(navigateToId(id));
  }

  let recoveryMessage: string;

  if (retained) {
    recoveryMessage = isFetching ? 'Updating saved moves…' : 'Update failed; showing saved moves.';
  } else {
    recoveryMessage = isFetching ? 'Retrying moves…' : 'Could not load moves.';
  }

  let content: ReactNode = null;

  switch (kind) {
    case 'initial-error':
      break;

    case 'terminal':
      content = <p role="status">No legal moves in this position.</p>;
      break;

    case 'unknown':
      content = <p role="status">Loading next moves…</p>;
      break;

    case 'unrecorded':
      content = <p role="status">No recorded continuations. Keep exploring on the board.</p>;
      break;

    default:
      content = results.rows.map((move) => (
        <MoveResultRow key={move.id} move={move} compact={compact} onSelect={selectMove} />
      ));
  }

  return (
    <section
      ref={view.panel}
      tabIndex={-1}
      className="gt-child-comparison"
      aria-label="Next moves"
      data-presentation={compact ? 'compact' : 'regular'}
      aria-busy={isFetching}
      onKeyDown={handleKeyDown}
    >
      <header className="gt-child-comparison-header">
        <div>
          <h2 ref={view.heading} tabIndex={-1}>
            Next moves
          </h2>
          {!compact && <p className="gt-recorded-games-caption">{results.caption}</p>}
        </div>
        <MoveOptionsButton options={options} />
      </header>

      <MoveOptionsEditor options={options} />

      <div className="gt-child-columns" hidden={compact || options.expanded}>
        <div className="gt-outcome-legend" aria-label="Result colors">
          <span>
            <i className="gt-outcome-white" />
            White
          </span>
          <span>
            <i className="gt-outcome-draw" />
            Draw
          </span>
          <span>
            <i className="gt-outcome-black" />
            Black
          </span>
        </div>
      </div>

      <div ref={view.list} className="gt-child-list" hidden={options.expanded}>
        {recovering && (
          <div className="gt-child-recovery" data-retained={retained}>
            <p role="status">{recoveryMessage}</p>
            <button
              ref={view.bindRetry}
              type="button"
              className="gt-child-retry"
              aria-label="Retry loading next moves"
              aria-disabled={isFetching}
              onClick={results.retry}
            >
              {isFetching ? 'Retrying…' : 'Retry'}
            </button>
          </div>
        )}
        {content}
      </div>
    </section>
  );
}
