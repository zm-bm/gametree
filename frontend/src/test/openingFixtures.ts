import { Chess } from 'chess.js';
import type { OpeningTotals } from '@/features/exploration/types';

const priorities = [
  'e2e4',
  'd2d4',
  'g1f3',
  'c2c4',
  'f2f4',
  'g2g3',
  'b2b3',
  'e7e5',
  'c7c5',
  'e7e6',
  'c7c6',
  'd7d5',
  'g8f6',
  'd7d6',
  'b8c6',
  'f1b5',
  'f1c4',
  'g1f3',
  'b1c3',
];

export function openingTotals(play: string[]): OpeningTotals {
  const chess = new Chess();

  play.forEach((move) => chess.move(move));

  const moves = chess.moves({ verbose: true }).sort((a, b) => {
    const rank = (uci: string) => (priorities.includes(uci) ? priorities.indexOf(uci) : 1000);

    return rank(a.lan) - rank(b.lan) || a.lan.localeCompare(b.lan);
  });

  const stats = (total: number, rank: number) => {
    const white = Math.round(total * (rank === 6 ? 0.36 : 0.36 + (rank % 4) * 0.02));
    const black = Math.round(total * (rank === 6 ? 0.35 : 0.33 + (rank % 3) * 0.025));

    return { total, white, black, draws: total - white - black };
  };

  return {
    play,
    otb: stats(10_000, 0),
    online: stats(10_000, 0),
    moves: moves.map((move, index) => {
      const count = [4500, 3200, 780, 660, 65, 60, 52][index] ?? 1;

      return {
        uci: move.lan,
        total: count * 2,
        otb: stats(count, index),
        online: stats(count, index),
      };
    }),
  };
}
