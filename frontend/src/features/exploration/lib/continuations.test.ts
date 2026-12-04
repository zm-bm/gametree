import { openingsApi } from '@/features/exploration/api';
import { exploration } from '@/features/exploration/model';
import { positionSelected } from '@/features/exploration/events';
import { continuationAvailability, recordedChildIds } from './continuations';
import { setupTestStore } from '@/test/renderWithProviders';
import { createTestNodeStats } from '@/test/explorationFixtures';
import { getMoveFromPathId } from '@/shared/chess/path';
import { describe, expect, it } from 'vitest';

const stats = () => createTestNodeStats({ otb: { total: 100 }, online: { total: 100 } });

function loadedStore() {
  const store = setupTestStore();

  store.dispatch(
    exploration.actions.addNodes({
      nodeId: '',
      openingData: {
        play: [],
        ...stats(),
        moves: [
          {
            uci: 'e2e4',
            total: 30,
            ...createTestNodeStats({ otb: { total: 10 }, online: { total: 20 } }),
          },
          { uci: 'd2d4', total: 20, ...createTestNodeStats({ otb: { total: 20 } }) },
        ],
      },
    }),
  );

  return store;
}

describe('recorded continuation availability', () => {
  it('keeps unqueried and board-played positions unknown, regardless of visits', () => {
    const store = loadedStore();
    const summarize = (id: string) =>
      continuationAvailability(store.getState().exploration.nodes, id, 0.5, 8, 'otb');

    expect(summarize('e2e4')).toBe('unknown');

    store.dispatch(positionSelected({ id: 'e2e4', move: getMoveFromPathId('e2e4')! }));
    expect(summarize('e2e4')).toBe('unknown');
    expect(summarize('missing')).toBe('unknown');
  });

  it('uses source-specific child records, frequency ordering and the inclusive tree threshold', () => {
    const nodes = loadedStore().getState().exploration.nodes;

    expect(recordedChildIds(nodes, '', 'otb')).toEqual(['d2d4', 'e2e4']);
    expect(recordedChildIds(nodes, '', 'online')).toEqual(['e2e4']);
    expect(continuationAvailability(nodes, '', 20, 1, 'otb')).toBe('available');
    expect(continuationAvailability(nodes, '', 20.1, 0, 'otb')).toBe('filtered');
  });

  it('does not mistake a positive position total or retained unrecorded child for recorded continuations', () => {
    const store = loadedStore();

    store.dispatch(
      exploration.actions.addNodes({
        nodeId: 'e2e4',
        openingData: {
          play: ['e2e4'],
          ...stats(),
          moves: [{ uci: 'e7e5', total: 20, ...createTestNodeStats({ online: { total: 20 } }) }],
        },
      }),
    );

    const move = getMoveFromPathId('e2e4,c7c5')!;

    store.dispatch(positionSelected({ id: 'e2e4' }));
    store.dispatch(positionSelected({ id: 'e2e4,c7c5', move }));

    const summarize = () =>
      continuationAvailability(store.getState().exploration.nodes, 'e2e4', 0.5, 8, 'otb');

    expect(summarize()).toBe('unrecorded');

    store.dispatch(openingsApi.util.resetApiState());
    expect(summarize()).toBe('unrecorded');
    expect(
      continuationAvailability(store.getState().exploration.nodes, 'e2e4', 0.5, 8, 'online'),
    ).toBe('available');
  });

  it('recognizes prefetched continuations without inventing a visit', () => {
    const store = loadedStore();

    store.dispatch(
      exploration.actions.addNodes({
        nodeId: 'e2e4',
        openingData: {
          play: ['e2e4'],
          ...stats(),
          moves: [{ uci: 'e7e5', total: 10, ...stats() }],
        },
      }),
    );
    expect(store.getState().exploration.explored.e2e4).toBeUndefined();
    expect(
      continuationAvailability(store.getState().exploration.nodes, 'e2e4', 0.5, 8, 'otb'),
    ).toBe('available');
  });

  it('refreshes recorded edges without discarding retained routes or loaded position records', () => {
    const store = loadedStore();

    store.dispatch(
      exploration.actions.addNodes({
        nodeId: 'e2e4',
        openingData: { play: ['e2e4'], ...stats(), moves: [] },
      }),
    );
    store.dispatch(positionSelected({ id: 'e2e4' }));

    const before = store.getState().exploration.nodes.e2e4;

    store.dispatch(
      exploration.actions.addNodes({
        nodeId: '',
        openingData: { play: [], ...stats(), moves: [] },
      }),
    );

    const nodes = store.getState().exploration.nodes;

    expect(continuationAvailability(nodes, '', 0, 0, 'otb')).toBe('unrecorded');
    expect(nodes[''].children).toEqual(['e2e4', 'd2d4']);
    expect(nodes.e2e4.move).toBe(before.move);
    expect(nodes.e2e4.positionStats).toBe(before.positionStats);
    expect(nodes.e2e4.edgeStats.otb.total).toBe(0);
    expect(nodes.d2d4.positionStats.otb.total).toBe(0);
    expect(store.getState().exploration.currentId).toBe('e2e4');
  });
});
