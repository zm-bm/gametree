import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { commitMove } from '@/features/exploration/navigation';
import {
  selectCurrentFen,
  selectCurrentMove,
  selectPreviewPosition,
} from '@/features/exploration/selectors';
import { selectEngineOutput } from '@/features/engine/selectors';
import { workspace } from '@/features/workspace/model';
import { selectBoardPromotionTarget } from '@/features/workspace/selectors';
import { serializeMove } from '@/shared/chess/move';
import { Chess, type Square } from 'chess.js';
import type { Config } from 'chessground/config';
import type { Key } from 'chessground/types';
import { useCallback, useMemo } from 'react';

export function useChessgroundConfig(): Config {
  const dispatch = useAppDispatch();
  const reducedMotion = useReducedMotion();
  const fen = useAppSelector(selectCurrentFen);
  const currentMove = useAppSelector(selectCurrentMove);
  const preview = useAppSelector(selectPreviewPosition);
  const engineOutput = useAppSelector(selectEngineOutput);
  const promotion = useAppSelector(selectBoardPromotionTarget);

  const displayFen = preview?.fen ?? fen;
  const displayMove = preview ? preview.move : currentMove;
  const isPreview = preview !== null;

  const position = useMemo(() => {
    const chess = new Chess(displayFen);
    const dests = new Map<Key, Key[]>();

    for (const move of chess.moves({ verbose: true })) {
      const destinations = dests.get(move.from) ?? [];

      destinations.push(move.to);
      dests.set(move.from, destinations);
    }

    return {
      turnColor: chess.turn() === 'w' ? ('white' as const) : ('black' as const),
      check: chess.inCheck(),
      dests,
    };
  }, [displayFen]);

  const moveCallback = useCallback(
    (from: Key, to: Key) => {
      const move = new Chess(fen).move(`${from}${to}`);

      if (!move.promotion) {
        dispatch(commitMove(serializeMove(move)));
      } else {
        dispatch(workspace.actions.setPromotionTarget([from as Square, to as Square]));
      }
    },
    [fen, dispatch],
  );

  return useMemo(() => {
    const bestMove = engineOutput?.pv?.[0];

    return {
      coordinates: false,
      animation: { enabled: !reducedMotion, duration: 200 },
      fen: displayFen,
      lastMove: displayMove ? [displayMove.from, displayMove.to] : [],
      orientation: 'white' as const,
      turnColor: position.turnColor,
      check: position.check,
      movable: { dests: isPreview || promotion ? new Map() : position.dests, free: false },
      events: { move: moveCallback },
      drawable: {
        autoShapes:
          !isPreview && bestMove
            ? [
                {
                  orig: bestMove.slice(0, 2) as Key,
                  dest: bestMove.slice(2, 4) as Key,
                  brush: 'blue',
                },
              ]
            : [],
      },
    };
  }, [
    displayFen,
    displayMove,
    position,
    isPreview,
    moveCallback,
    engineOutput,
    promotion,
    reducedMotion,
  ]);
}
