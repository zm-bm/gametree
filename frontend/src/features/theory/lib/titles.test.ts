import { getFenFromPathId } from '@/shared/chess/path';
import { describe, expect, it } from 'vitest';

import {
  getExactTheoryTitles,
  getPathIdFromTheoryTitle,
  getTheoryPositionKey,
  normalizeTheoryTitle,
} from '@/features/theory/lib/titles';

// Equal board placement is insufficient when turn or legal rights differ.
const boardPlacement = (id: string) => getFenFromPathId(id).split(' ')[0];

describe('theory title helpers', () => {
  it('reconstructs only legal numbered source routes', () => {
    expect(getPathIdFromTheoryTitle('Chess Opening Theory/1. e4/1...e5')).toBe('e2e4,e7e5');
    expect(getPathIdFromTheoryTitle('Chess_Opening_Theory')).toBe('');
    expect(getPathIdFromTheoryTitle('Chess_Opening_Theory/1._e5')).toBeNull();
    expect(getPathIdFromTheoryTitle('Chess_Opening_Theory/1._e4/2...e5')).toBeNull();
    expect(getPathIdFromTheoryTitle('Unrelated/1._e4')).toBeNull();
  });

  it('distinguishes turn, castling rights, and legal en-passant availability', () => {
    expect(getTheoryPositionKey('e2e4,e7e5')).not.toBe(getTheoryPositionKey('e2e3,e7e5,e3e4'));

    const rookCycle = 'h2h4,g8f6,h1h3,f6g8,h3h1,g8f6,g1f3,f6g8,f3g1';

    expect(boardPlacement(rookCycle)).toBe(boardPlacement('h2h4'));
    expect(getTheoryPositionKey(rookCycle)).not.toBe(getTheoryPositionKey('h2h4'));
    expect(boardPlacement('e2e4,a7a6,e4e5,d7d5')).toBe(boardPlacement('e2e4,d7d5,e4e5,a7a6'));
    expect(getTheoryPositionKey('e2e4,a7a6,e4e5,d7d5')).not.toBe(
      getTheoryPositionKey('e2e4,d7d5,e4e5,a7a6'),
    );
  });

  it('normalizes irrelevant counters and non-capturable en-passant targets', () => {
    expect(getTheoryPositionKey('g1f3,g8f6,g2g3,g7g6')).toBe(
      getTheoryPositionKey('g2g3,g7g6,g1f3,g8f6'),
    );
    expect(getTheoryPositionKey('e2e4').split(' ')[3]).toBe('-');
  });

  it('normalizes spaces to underscores', () => {
    expect(normalizeTheoryTitle('Chess Opening Theory/1. e4')).toBe('Chess_Opening_Theory/1._e4');
  });

  it('returns root title for empty SAN history', () => {
    expect(getExactTheoryTitles([])).toEqual(['Chess_Opening_Theory']);
  });

  it('builds exact-path title variants for SAN moves', () => {
    expect(getExactTheoryTitles(['e4', 'c5', 'Nf3'])).toEqual([
      'Chess_Opening_Theory/1._e4/1...c5/2._Nf3',
      'Chess_Opening_Theory/1._e4/1..._c5/2._Nf3',
      'Chess_Opening_Theory/1.e4/1...c5/2.Nf3',
    ]);
  });

  it('strips SAN annotations when building titles', () => {
    expect(getExactTheoryTitles(['e4!', 'c5?!', 'Nf3+'])).toEqual([
      'Chess_Opening_Theory/1._e4/1...c5/2._Nf3',
      'Chess_Opening_Theory/1._e4/1..._c5/2._Nf3',
      'Chess_Opening_Theory/1.e4/1...c5/2.Nf3',
    ]);
  });
});
