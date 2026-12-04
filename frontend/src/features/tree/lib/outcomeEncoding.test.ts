import { encodeWinGap, treeOutcomeEncoding } from '@/features/tree/lib/outcomeEncoding';
import { describe, expect, it } from 'vitest';

describe('treeOutcomeEncoding', () => {
  const parent = { white: 400, draws: 300, black: 300, total: 1000 }; // +10 pp
  const missing = { white: 0, draws: 0, black: 0, total: 0 };

  it.each([
    [{ white: 38, draws: 30, black: 32, total: 100 }, -4, 'black'],
    [{ white: 42, draws: 30, black: 28, total: 100 }, 4, 'white'],
    [{ white: 0, draws: 100, black: 0, total: 100 }, -10, 'black'],
  ] as const)(
    'colors the shift from the parent, including draws in each total',
    (move, change, side) => {
      const encoding = treeOutcomeEncoding('parent', parent, move)!;
      expect(encoding.points).toBeCloseTo(change);
      expect(encoding.color).toContain(`var(--gt-tree-balance-${side})`);
    },
  );

  it('keeps equal nonzero gaps neutral even with different draw shares and sample sizes', () => {
    expect(
      treeOutcomeEncoding('parent', parent, { white: 6, draws: 10, black: 4, total: 20 }),
    ).toEqual({
      points: 0,
      strength: 0,
      color: 'var(--gt-tree-balance-neutral)',
    });
  });

  it.each([
    [missing, parent],
    [parent, missing],
    [undefined, parent],
    [parent, undefined],
  ])('omits the color when either sample is missing', (position, move) => {
    expect(treeOutcomeEncoding('parent', position, move)).toBeNull();
  });

  it('compares wins across all games without needing parent records in equal-wins mode', () => {
    const move = { white: 25, draws: 65, black: 10, total: 100 };
    const outcome = treeOutcomeEncoding('equal', undefined, move)!;
    expect(outcome.points).toBe(15);
    expect(outcome.strength).toBeCloseTo(0.8);
    expect(treeOutcomeEncoding('equal', parent, { ...missing, draws: 5, total: 5 })?.points).toBe(
      0,
    );
    expect(treeOutcomeEncoding('equal', parent, missing)).toBeNull();
  });
});

describe('win gap color scale', () => {
  it.each([
    [0.001, 0.0001],
    [4, 0.4],
    [8, 0.8],
    [10, 0.926424],
    [16, 0.996337],
    [200, 1],
  ])('maps a shift of %i points symmetrically on the fixed scale', (change, strength) => {
    expect(encodeWinGap(change, 'parent').strength).toBeCloseTo(strength, 6);
    expect(encodeWinGap(-change, 'parent').strength).toBe(encodeWinGap(change, 'parent').strength);
  });
});
