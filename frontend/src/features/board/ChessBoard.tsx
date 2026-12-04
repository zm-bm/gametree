import { Chessground } from 'chessground';
import type { Api } from 'chessground/api';
import { useLayoutEffect, useRef } from 'react';
import { useAppDispatch } from '@/app/hooks';
import { dismissPreview } from '@/features/exploration/preview';
import PromotionOverlay from './PromotionOverlay';
import { useChessgroundConfig } from './useChessground';
import { useBoardSize } from './useBoardSize';
import 'chessground/assets/chessground.base.css';
import './chessground.board.css';
import './chessground.pieces.css';

export default function ChessBoard({
  className,
  layoutKey,
}: {
  className?: string;
  layoutKey?: string;
}) {
  const config = useChessgroundConfig();
  const dispatch = useAppDispatch();
  const chessgroundRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<Api>();
  const initialConfig = useRef(config);
  const { ref, boardSize } = useBoardSize();

  useLayoutEffect(() => {
    if (!chessgroundRef.current) {
      return;
    }

    const api = Chessground(chessgroundRef.current, initialConfig.current);

    apiRef.current = api;

    return () => {
      api.destroy();
      apiRef.current = undefined;
    };
  }, []);

  useLayoutEffect(() => {
    apiRef.current?.set(config);
  }, [config]);

  useLayoutEffect(() => {
    apiRef.current?.redrawAll();
  }, [boardSize, layoutKey]);

  return (
    <div
      className="aspect-square h-auto relative"
      onPointerEnter={() => dispatch(dismissPreview())}
      onPointerDownCapture={() => dispatch(dismissPreview())}
    >
      <div ref={ref} className="w-full h-full">
        <div
          id="position-board"
          role="group"
          tabIndex={-1}
          aria-label="Chessboard, White perspective"
          style={{ width: `${boardSize}px`, height: `${boardSize}px` }}
          className="relative mx-auto"
          data-testid="board-wrapper"
        >
          <div
            ref={chessgroundRef}
            aria-hidden="true"
            className={`w-full h-full table shadow-xl cg-wrap${className ? ` ${className}` : ''}`}
          />
          <PromotionOverlay />
        </div>
      </div>
    </div>
  );
}
