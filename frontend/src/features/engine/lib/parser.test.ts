import { describe, expect, it } from 'vitest';
import { parseEngineOutput } from './parser';

describe('engine output parsing', () => {
  it('reads the displayed score, depth, and principal variation while ignoring other statistics', () => {
    const output = parseEngineOutput(
      'info depth 20 seldepth 32 multipv 1 score cp 34 nodes 12345 nps 456 hashfull 8 tbhits 2 time 100 pv e2e4 e7e5 g1f3',
    );

    expect(output).toEqual({
      depth: 20,
      cp: 34,
      mate: undefined,
      pv: ['e2e4', 'e7e5', 'g1f3'],
    });
  });

  it('reads signed mate scores and promotions, defaulting missing depth to zero', () => {
    expect(parseEngineOutput('info score mate -3 pv e7e8q')).toEqual({
      depth: 0,
      cp: undefined,
      mate: -3,
      pv: ['e7e8q'],
    });
  });

  it.each([
    ['info seldepth 32 depth 20 score cp -34 pv e2e4', 20],
    ['info seldepth 32 score cp -34 pv e2e4', 0],
  ])('does not mistake selective depth for depth: %s', (line, depth) => {
    expect(parseEngineOutput(line)).toEqual({
      depth,
      cp: -34,
      mate: undefined,
      pv: ['e2e4'],
    });
  });

  it.each([
    { name: 'text', value: 'unknown' },
    { name: 'numeric prefix', value: '12abc' },
    { name: 'decimal', value: '1.5' },
    { name: 'infinity', value: 'Infinity' },
    { name: 'overflow', value: '9'.repeat(400) },
  ])('rejects invalid integer tokens: $name', ({ value }) => {
    const output = parseEngineOutput(`info depth ${value} score cp ${value} score mate ${value}`);

    expect(output).toEqual({ depth: 0, cp: undefined, mate: undefined, pv: [] });
  });

  it('keeps zero scores and accepts fields at the end of the line', () => {
    expect(parseEngineOutput('info depth 0 score cp 0')).toEqual({
      depth: 0,
      cp: 0,
      mate: undefined,
      pv: [],
    });
    expect(parseEngineOutput('info score mate 0').mate).toBe(0);
  });
});
