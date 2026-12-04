import { type CSSProperties } from 'react';
import { useAppSelector } from '@/app/hooks';
import { selectSideToMove, selectTerminalPosition } from '@/features/exploration/selectors';
import { selectEngineOpen } from '@/features/workspace/selectors';
import { selectEngineOutput } from '../selectors';
import {
  formatEngineEval,
  getEngineBarCp,
  getNormalizedEngineScore,
} from '@/features/engine/lib/eval';
import './EngineEvaluationBar.css';

const SCALE_PAWNS = 4;

const MARKS = Array.from(
  { length: SCALE_PAWNS * 2 - 1 },
  (_, i) => ((i + 1) / (SCALE_PAWNS * 2)) * 100,
);

/** Scores always use White’s perspective; CSS turns the boundary rail vertically on desktop. */
export default function EngineEvaluationBar() {
  const terminal = useAppSelector(selectTerminalPosition);
  const active = useAppSelector(selectEngineOpen);
  const output = useAppSelector(selectEngineOutput);
  const sideToMove = useAppSelector(selectSideToMove);
  const available =
    active && output != null && (output.cp !== undefined || output.mate !== undefined);
  const score = available ? formatEngineEval(output, sideToMove, navigator.language) : '';
  const cp = available ? getEngineBarCp(getNormalizedEngineScore(output, sideToMove)) : 0;
  const share = 0.5 + Math.max(-1, Math.min(1, cp / (SCALE_PAWNS * 100))) * 0.45;
  const description =
    terminal ??
    (available
      ? `Engine evaluation bar (${score}), White perspective`
      : 'Engine evaluation unavailable');

  return (
    <div
      className="gt-engine-evaluation"
      role={active ? 'img' : undefined}
      data-testid="engine-eval-bar"
      data-active={active}
      data-available={available}
      data-terminal={Boolean(terminal)}
      aria-hidden={!active || undefined}
      aria-label={active ? description : undefined}
    >
      {available && (
        <>
          <div className="gt-engine-bar-track" aria-hidden="true">
            <div
              className="gt-engine-bar-segment--white"
              style={{ flexBasis: `${share * 100}%` }}
              data-testid="engine-eval-bar-white"
            />
            <div
              className="gt-engine-bar-segment--black"
              style={{ flexBasis: `${(1 - share) * 100}%` }}
              data-testid="engine-eval-bar-black"
            />
          </div>
          <div className="gt-engine-bar-marks" aria-hidden="true">
            {MARKS.map((position) => (
              <span
                key={position}
                className="gt-engine-bar-mark"
                data-center={position === 50}
                style={{ '--gt-engine-mark-position': `${position}%` } as CSSProperties}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
