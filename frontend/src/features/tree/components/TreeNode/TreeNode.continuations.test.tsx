import { openingsApi } from '@/features/exploration/api';
import { exploration } from '@/features/exploration/model';
import { selectTreeLayout } from '@/features/tree/selectors';
import { planCamera, initialCameraState, type CameraView } from '@/features/tree/lib/camera';
import { TreeNode } from './TreeNode';
import { getMoveFromPathId } from '@/shared/chess/path';
import { deferred, jsonResponse } from '@/test/http';
import { setupTestStore } from '@/test/renderWithProviders';
import { createTestLayoutNode, createTestTransformMatrix } from '@/test/treeFixtures';
import {
  createTestNodeStats,
  createTestTreeStoreNode,
  createTestOpeningTotals,
  createTestOpeningMove,
} from '@/test/explorationFixtures';
import { renderTreeViewWithContexts } from '@/test/renderTree';
import { act, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const stats = () => createTestNodeStats({ otb: { total: 100 }, online: { total: 100 } });
const empty = () => createTestOpeningTotals(stats());

const render = (
  store = setupTestStore({
    exploration: { nodes: { '': createTestTreeStoreNode({ childrenLoaded: false }) } },
  }),
) =>
  renderTreeViewWithContexts(
    <svg>
      <TreeNode node={createTestLayoutNode()} />
    </svg>,
    { store },
  );

const button = () => screen.getByRole('button', { name: 'Explore starting position' });
const load = (store: ReturnType<typeof setupTestStore>) =>
  store.dispatch(openingsApi.endpoints.getNodes.initiate({ nodeId: '' }, { forceRefetch: true }));

describe('branch tip continuation cues', () => {
  it('describes unknown, prefetched, filtered, and source-empty records without starting requests', () => {
    const fetch = vi.spyOn(globalThis, 'fetch');
    const { store, container, rerender } = render();
    const target = () => container.querySelector('rect')!.outerHTML;
    const bounds = target();

    expect(button()).toHaveAccessibleDescription(/OTB games have not been loaded/);
    expect(container.querySelector('title')).toBeNull();
    expect(container.querySelector('[data-continuation-mark]')).toBeNull();

    act(() =>
      store.dispatch(
        exploration.actions.addNodes({
          nodeId: '',
          openingData: {
            ...empty(),
            moves: [createTestOpeningMove('e2e4', { online: { total: 10 }, total: 10 })],
          },
        }),
      ),
    );

    expect(button()).toHaveAttribute('data-continuation', 'unrecorded');
    expect(button()).toHaveAccessibleDescription(/Legal moves may still be available/);

    act(() => store.dispatch(exploration.actions.setTreeSource('online')));
    expect(button()).toHaveAttribute('data-continuation', 'available');
    expect(button()).toHaveAccessibleDescription(/Online games are available/);
    expect(container.querySelector('[data-continuation-mark]')).toBeNull();

    act(() => store.dispatch(exploration.actions.setTreeMinFrequencyPct(11)));
    expect(button()).toHaveAttribute('data-continuation', 'filtered');
    expect(button()).toHaveAccessibleDescription(/hidden by your move filters/);
    expect(target()).toBe(bounds);

    // A logical child may be culled or absent from this render; its parent is still expanded.
    rerender(
      <svg>
        <TreeNode
          node={{ ...createTestLayoutNode(), childIds: ['e2e4'], primaryChildId: 'e2e4' }}
        />
      </svg>,
    );
    expect(button()).not.toHaveAttribute('data-continuation');
    expect(button()).not.toHaveAccessibleDescription();
    expect(container.querySelector('[data-continuation-mark]')).toBeNull();
    expect(target()).toBe(bounds);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('distinguishes pending requests, failure, aborted previews, and successful retry', async () => {
    const response = deferred<Response>();
    const fetch = vi.spyOn(globalThis, 'fetch').mockReturnValue(response.promise);
    const { store } = render();
    let request!: ReturnType<typeof load>;

    act(() => {
      request = load(store);
    });
    await waitFor(() => expect(button()).toHaveAttribute('aria-busy', 'true'));
    expect(button()).toHaveAttribute('data-continuation', 'unknown');
    expect(button()).toHaveAccessibleDescription(/Loading recorded continuations/);

    await act(async () => {
      response.resolve(jsonResponse({}, 503));
      await request;
    });

    await waitFor(() => expect(button()).toHaveAttribute('data-continuation', 'failed'));
    await waitFor(() => expect(button()).not.toHaveAttribute('aria-busy'));
    expect(button()).toHaveAccessibleDescription(/Could not load/);

    const pending = deferred<Response>();

    fetch.mockReturnValue(pending.promise);

    await act(async () => {
      request = load(store);
    });

    await waitFor(() => expect(button()).toHaveAttribute('aria-busy', 'true'));

    await act(async () => {
      request.abort();
      await request;
    });

    await waitFor(() => expect(button()).not.toHaveAttribute('aria-busy'));
    expect(button()).toHaveAttribute('data-continuation', 'unknown');

    fetch.mockResolvedValue(jsonResponse(empty()));

    await act(async () => {
      request = load(store);
      await request.unwrap();
    });

    await waitFor(() => expect(button()).toHaveAttribute('data-continuation', 'unrecorded'));

    // Resolving an aborted fetch cannot replace the completed retry's records.
    await act(async () => {
      pending.resolve(
        jsonResponse({
          ...empty(),
          moves: [createTestOpeningMove('e2e4', { ...stats(), total: 200 })],
        }),
      );
    });

    expect(button()).toHaveAttribute('data-continuation', 'unrecorded');
  });

  it('preserves successful availability through a failed refresh and cache eviction', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(empty()));
    const { store } = render();

    await act(async () => {
      await load(store).unwrap();
    });

    await waitFor(() => expect(button()).toHaveAttribute('data-continuation', 'unrecorded'));

    fetch.mockResolvedValue(jsonResponse({}, 503));

    await act(async () => {
      await load(store);
    });

    expect(button()).toHaveAttribute('data-continuation', 'unrecorded');

    await waitFor(() => expect(button()).toHaveAccessibleDescription(/latest refresh failed/));

    act(() => {
      store.dispatch(openingsApi.util.resetApiState());
    });

    expect(button()).toHaveAttribute('data-continuation', 'unrecorded');
    expect(button()).toHaveAccessibleDescription(/No recorded continuations from OTB games/);
  });

  it('does not recalculate layout or restart the camera when a tip becomes known without topology changes', () => {
    const store = setupTestStore();

    store.dispatch(
      exploration.actions.addNodes({
        nodeId: '',
        openingData: {
          ...empty(),
          moves: [createTestOpeningMove('e2e4', { ...stats(), total: 200 })],
        },
      }),
    );

    const layout = selectTreeLayout(store.getState())!;
    const calculations = selectTreeLayout.recomputations();
    const view: CameraView = {
      width: 390,
      height: 300,
      currentId: '',
      node: layout.byId[''],
      layout,
      data: store.getState().exploration.nodes,
      controls: [],
      initialScale: { x: 1, y: 1 },
    };
    const initial = planCamera(initialCameraState(), view, createTestTransformMatrix(1));
    const matrix = initial.matrix;

    if (!matrix) {
      throw new Error('Expected opening framing');
    }

    renderTreeViewWithContexts(
      <svg>
        <TreeNode node={layout.byId.e2e4} />
      </svg>,
      { store },
    );

    const e4 = screen.getByRole('button', { name: 'Explore e4' });

    expect(e4).toHaveAttribute('data-continuation', 'unknown');

    act(() =>
      store.dispatch(
        exploration.actions.addNodes({
          nodeId: 'e2e4',
          openingData: { ...empty(), play: ['e2e4'] },
        }),
      ),
    );

    expect(e4).toHaveAttribute('data-continuation', 'unrecorded');
    expect(selectTreeLayout(store.getState())).toBe(layout);
    expect(selectTreeLayout.recomputations()).toBe(calculations);
    expect(
      planCamera(initial.state, { ...view, data: store.getState().exploration.nodes }, matrix)
        .matrix,
    ).toBeUndefined();
    expect(store.getState().exploration.explored.e2e4).toBeUndefined();
    expect(store.getState().exploration.nodes.e2e4.move).toEqual(getMoveFromPathId('e2e4'));
  });
});
