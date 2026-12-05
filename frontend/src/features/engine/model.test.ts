import { ENGINE_CACHE_LIMIT, engine } from '@/features/engine/model';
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
    engine.reducer(state, engine.actions.reportOutput({ ...report, requestId: 1 })).evaluations[
      request.fen
    ],
  ).toBeUndefined();
  expect(
    engine.reducer(state, engine.actions.reportOutput({ ...report, fen: 'old-position' }))
      .evaluations[request.fen],
  ).toBeUndefined();

  state = engine.reducer(state, engine.actions.reportOutput(report));
  expect(state.evaluations[request.fen]).toMatchObject({ depth: 18, cp: 56, pv: ['e2e4', 'e7e5'] });

  state = engine.reducer(state, engine.actions.searchStopped());
  expect(
    engine.reducer(
      state,
      engine.actions.reportOutput({ ...report, line: 'info depth 30 score cp 99 pv e2e4' }),
    ).evaluations[request.fen]?.cp,
  ).toBe(56);
});

it('bounds the session cache and retains the newest position at capacity', () => {
  let state = engine.getInitialState();
  for (let id = 0; id <= ENGINE_CACHE_LIMIT; id++) {
    const fen = `position-${id}`;
    state = engine.reducer(state, engine.actions.searchRequested({ id, fen }));
    state = engine.reducer(
      state,
      engine.actions.reportOutput({ requestId: id, fen, line: 'info depth 8 score cp 15 pv e2e4' }),
    );
  }
  expect(Object.keys(state.evaluations)).toHaveLength(ENGINE_CACHE_LIMIT);
  expect(state.evaluations['position-0']).toBeUndefined();
  expect(state.evaluations[`position-${ENGINE_CACHE_LIMIT}`]?.depth).toBe(8);
});
