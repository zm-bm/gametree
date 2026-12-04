import type { MoveResult } from '../hooks/useMoveResults';
import { formatRecordedGames } from '../lib/formatRecordedGames';

export default function MoveResultRow({
  move,
  compact,
  onSelect,
}: {
  move: MoveResult;
  compact: boolean;
  onSelect: (id: string) => void;
}) {
  const percent = (value: number) => {
    const rounded = (value * 100).toFixed(compact ? 0 : 1).replace(/\.0$/, '');

    return value > 0 && Number(rounded) === 0 ? (compact ? '<1%' : '<0.1%') : `${rounded}%`;
  };

  const { id, san, games, frequency, white, draws, black } = move;

  return (
    <button
      type="button"
      className="gt-child-row"
      aria-label={`Play ${san}, ${percent(frequency)} frequency, ${games} ${games === 1 ? 'game' : 'games'}; White ${percent(white)}, Draw ${percent(draws)}, Black ${percent(black)}`}
      onClick={() => onSelect(id)}
    >
      {compact ? (
        <span className="gt-child-move">{san}</span>
      ) : (
        <span className="gt-child-move-summary">
          <span className="gt-child-move">{san}</span>
          <small className="gt-child-game-count">{formatRecordedGames(games)}</small>
        </span>
      )}
      <span className="gt-child-frequency" title="Move frequency">
        {compact && games < 100 && <small>{formatRecordedGames(games)}</small>}
        <span className="gt-child-percent">{percent(frequency)}</span>
      </span>
      <span className="gt-child-results" aria-hidden="true">
        <span className="gt-result-bar">
          <i className="gt-outcome-white" style={{ width: `${white * 100}%` }} />
          <i className="gt-outcome-draw" style={{ width: `${draws * 100}%` }} />
          <i className="gt-outcome-black" style={{ width: `${black * 100}%` }} />
        </span>
        <span className="gt-result-values">
          <span>
            {compact && 'W '}
            {percent(white)}
          </span>
          <span>
            {compact && 'D '}
            {percent(draws)}
          </span>
          <span>
            {compact && 'B '}
            {percent(black)}
          </span>
        </span>
      </span>
    </button>
  );
}
