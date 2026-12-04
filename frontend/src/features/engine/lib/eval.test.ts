import { describe, expect, it } from 'vitest';

import {
  formatEngineEval,
  getEngineBarCp,
  getNormalizedEngineScore,
} from '@/features/engine/lib/eval';

describe('engine eval helpers', () => {
  it.each(['white', 'black'] as const)(
    'normalizes cp and mate to White perspective when %s moves',
    (side) => {
      const sign = side === 'white' ? 1 : -1;

      expect(getNormalizedEngineScore({ depth: 10, cp: 120 }, side)).toEqual({
        cp: 120 * sign,
        mate: undefined,
      });
      expect(getNormalizedEngineScore({ depth: 10, mate: -3 }, side)).toEqual({
        cp: undefined,
        mate: -3 * sign,
      });
    },
  );

  it('formats cp and mate output', () => {
    expect(formatEngineEval({ depth: 10, cp: 134 }, 'white', 'en-US')).toBe('+1.34');

    expect(formatEngineEval({ depth: 10, mate: -3 }, 'white')).toBe('-M3');

    expect(formatEngineEval(null, 'white')).toBe('-');
  });

  it('maps normalized scores to engine bar cp values', () => {
    expect(getEngineBarCp({ cp: 85 })).toBe(85);
    expect(getEngineBarCp({ mate: 4 })).toBe(1000);
    expect(getEngineBarCp({ mate: -1 })).toBe(-1000);
    expect(getEngineBarCp({})).toBe(0);
  });
});
