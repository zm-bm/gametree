import { useModalFocus } from '@/shared/hooks/useModalFocus';
import { useCallback, useRef, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { Chess, type PieceSymbol } from 'chess.js';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { commitMove } from '@/features/exploration/navigation';
import { selectCurrentFen, selectSideToMove } from '@/features/exploration/selectors';
import { workspace } from '@/features/workspace/model';
import { selectBoardPromotionTarget } from '@/features/workspace/selectors';
import { serializeMove } from '@/shared/chess/move';
import './PromotionOverlay.css';

const choices = [
  { name: 'queen', symbol: 'q' },
  { name: 'rook', symbol: 'r' },
  { name: 'bishop', symbol: 'b' },
  { name: 'knight', symbol: 'n' },
] as const;

const boardFallback = () => document.getElementById('position-board');

export default function PromotionOverlay() {
  const dispatch = useAppDispatch();
  const fen = useAppSelector(selectCurrentFen);
  const side = useAppSelector(selectSideToMove);
  const target = useAppSelector(selectBoardPromotionTarget);
  const dialog = useRef<HTMLElement>(null);
  const open = target !== null;
  const cancel = useCallback(
    () => dispatch(workspace.actions.setPromotionTarget(null)),
    [dispatch],
  );

  const trapKeys = useModalFocus({
    open,
    dialog,
    initialFocus: 'button',
    fallbackFocus: boardFallback,
  });

  if (!target) {
    return null;
  }

  const promote = (promotion: PieceSymbol) => {
    const [from, to] = target;

    dispatch(commitMove(serializeMove(new Chess(fen).move({ from, to, promotion }))));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      cancel();
    } else {
      trapKeys(event);
    }
  };

  return createPortal(
    <div id="promotion-overlay" className="gt-promotion-layer">
      <section
        ref={dialog}
        className="gt-promotion-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="promotion-title"
        onKeyDown={onKeyDown}
      >
        <h2 id="promotion-title">Promote pawn</h2>
        <div className="gt-promotion-choices">
          {choices.map(({ name, symbol }) => (
            <button
              key={symbol}
              type="button"
              aria-label={`Promote to ${name}`}
              onClick={() => promote(symbol)}
            >
              <span aria-hidden="true" className={`piece ${side} ${name}`} />
              <span>{name}</span>
            </button>
          ))}
        </div>
        <button type="button" className="gt-promotion-cancel" onClick={cancel}>
          Cancel
        </button>
      </section>
    </div>,
    document.body,
  );
}
