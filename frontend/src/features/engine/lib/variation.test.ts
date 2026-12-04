import { DEFAULT_POSITION, Chess } from 'chess.js';
import { expect, it } from 'vitest';
import { variationTokens } from './variation';

it('numbers Black-to-move lines and stops at an invalid move', () => {
  const chess = new Chess();

  chess.move('e4');
  expect(variationTokens(chess.fen(), ['c7c5', 'g1f3', 'a1a8', 'd7d6'], 'e2e4')).toEqual([
    { id: 'e2e4,c7c5', prefix: '1...', san: 'c5' },
    { id: 'e2e4,c7c5,g1f3', prefix: '2.', san: 'Nf3' },
  ]);
  expect(variationTokens(DEFAULT_POSITION, ['invalid'], '')).toEqual([]);
});
