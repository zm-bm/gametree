import { engine } from '@/features/engine/model';
import { expect, it } from 'vitest';

it('accepts output only for the active request and matching position', () => {
  const request = { id: 2, fen: 'current-position' };
  let state = engine.reducer(undefined, engine.actions.searchRequested(request));
  const report = {
    requestId: 2,
    fen: 'current-position',
    line: 'info depth 18 seldepth 24 score cp 56 nps 1000 time 40 pv e2e4 e7e5',
  };

  expect(
    engine.reducer(state, engine.actions.reportOutput({ ...report, requestId: 1 })).output,
  ).toBeNull();
  expect(
    engine.reducer(state, engine.actions.reportOutput({ ...report, fen: 'old-position' })).output,
  ).toBeNull();

  state = engine.reducer(state, engine.actions.reportOutput(report));
  expect(state.output).toMatchObject({ depth: 18, cp: 56, pv: ['e2e4', 'e7e5'] });

  state = engine.reducer(state, engine.actions.searchStopped());
  expect(
    engine.reducer(
      state,
      engine.actions.reportOutput({ ...report, line: 'info depth 30 score cp 99 pv e2e4' }),
    ).output?.cp,
  ).toBe(56);
});
