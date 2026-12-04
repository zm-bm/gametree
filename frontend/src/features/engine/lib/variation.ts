import { Chess } from 'chess.js';

export interface VariationToken {
  id: string;
  san: string;
  prefix: string;
}

export function variationTokens(fen: string, moves: string[], route: string): VariationToken[] {
  const chess = new Chess(fen);
  const tokens: VariationToken[] = [];
  let id = route;

  for (const uci of moves.slice(0, 6)) {
    try {
      const move = chess.move(uci);

      id = [id, move.lan].filter(Boolean).join(',');

      const number = move.before.split(' ')[5];

      tokens.push({
        id,
        san: move.san,
        prefix: move.color === 'w' ? `${number}.` : tokens.length === 0 ? `${number}...` : '',
      });
    } catch {
      break;
    }
  }

  return tokens;
}
