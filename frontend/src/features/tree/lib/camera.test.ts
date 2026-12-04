import { projectTreePoint } from '@/test/treeFixtures';
import {
  createTestLayoutNode,
  createTestTransformMatrix,
  createTestTreeLayout,
} from '@/test/treeFixtures';
import { describe, expect, it } from 'vitest';
import {
  initialCameraState,
  planCamera,
  planCameraIntent,
  type CameraPlan,
  type CameraView,
} from './camera';
import { nodeHitBounds, nodeIsUnobscured } from './nodeVisibility';
import { asymmetricTree } from '@/test/treeTopologyFixtures';
import { createTreeLayout } from './treeLayout';
import { computeSafeViewport } from './safeAreaCamera';
import { treeViewportCenter } from './svgMath';

function view(overrides: Partial<CameraView> = {}): CameraView {
  const root = createTestLayoutNode({ childIds: ['e2e4'] });
  const child = createTestLayoutNode({ id: 'e2e4', parentId: '', x: 120 });

  return {
    width: 900,
    height: 500,
    currentId: '',
    node: root,
    layout: createTestTreeLayout([root, child]),
    data: {},
    controls: [],
    initialScale: { x: 1, y: 1 },
    ...overrides,
  };
}

function target(plan: CameraPlan) {
  if (!plan.matrix) throw new Error('Expected a transform');
  return plan.matrix;
}

const matrix = () => createTestTransformMatrix(1, 75, 45);

describe('camera transitions', () => {
  it.each(['opening', 'reveal', 'manual'] as const)(
    'preserves selection screen position and zoom when folding in %s mode',
    (mode) => {
      const context = view({ foldKey: '[]' });
      const opening = planCamera(initialCameraState(), context, matrix());
      const matrixBefore = createTestTransformMatrix(1.7, -250, 160);
      const node = { ...context.node!, y: -300, childIds: [], primaryChildId: null };
      const folded = { ...context, foldKey: '[""]', node, layout: createTestTreeLayout([node]) };
      const result = planCamera({ ...opening.state, mode }, folded, matrixBefore);

      expect(target(result).scaleX).toBe(1.7);
      expect(target(result).translateX).toBe(matrixBefore.translateX);
      expect(target(result).translateY + node.y * 1.7).toBe(matrixBefore.translateY);
      expect(planCamera(result.state, folded, target(result)).matrix).toBeUndefined();
    },
  );

  it('zooms around the browsed viewport and keeps Center separate from zoom', () => {
    const context = view();
    const browsed = createTestTransformMatrix(1.7, -2000, 900);
    const zoomed = planCameraIntent(initialCameraState(), context, browsed, { kind: 'zoom-in' });
    const center = treeViewportCenter(browsed, context);

    expect(treeViewportCenter(target(zoomed), context).x).toBeCloseTo(center.x);
    expect(treeViewportCenter(target(zoomed), context).y).toBeCloseTo(center.y);

    const centered = planCameraIntent(zoomed.state, context, target(zoomed), { kind: 'center' });

    expect(nodeIsUnobscured(context.node!, target(centered), context, [])).toBe(true);
    expect(target(centered).scaleX).toBe(target(zoomed).scaleX);
  });

  it('clamps zoom exactly at both limits', () => {
    for (const [scale, kind, limit] of [
      [3.9, 'zoom-in', 4],
      [0.55, 'zoom-out', 0.5],
    ] as const) {
      const context = view();
      const result = planCameraIntent(
        initialCameraState(),
        context,
        createTestTransformMatrix(scale),
        { kind },
      );
      expect(target(result).scaleX).toBe(limit);
      expect(
        planCameraIntent(result.state, context, target(result), { kind }).matrix,
      ).toBeUndefined();
    }
  });

  it.each([0.5, 1, 4])(
    'follows to the nearest band edge and leaves nearby selections still at %s×',
    (scale) => {
      const initial = view({ height: 600 });
      const opening = planCamera(initialCameraState(), initial, matrix());
      const node = createTestLayoutNode({ id: 'sibling', x: 120, y: 120 });
      const context = {
        ...initial,
        node,
        currentId: node.id,
        layout: createTestTreeLayout([node]),
      };

      // A 600px canvas with 12px padding has a middle band from 204px to 396px.
      for (const [beforeY, expectedY] of [
        [180, 204],
        [204, 204],
        [260, 260],
        [396, 396],
        [420, 396],
      ]) {
        const before = createTestTransformMatrix(scale, 0, beforeY - node.y * scale);
        const next = planCamera(opening.state, context, before);
        const result = target(next);

        expect(projectTreePoint(result, node).y).toBeCloseTo(expectedY);
        expect(result.translateY - before.translateY).toBeCloseTo(expectedY - beforeY);
        expect(result.scaleY).toBe(scale);
        expect(planCamera(next.state, context, result).matrix).toBeUndefined();
      }
    },
  );

  it('measures the follow band above reserved controls', () => {
    const initial = view({
      height: 624,
      controls: [{ left: 700, right: 888, top: 462, bottom: 612, margin: 12 }],
    });
    const opening = planCamera(initialCameraState(), initial, matrix());
    const node = createTestLayoutNode({ id: 'sibling', x: 120 });
    const context = { ...initial, node, currentId: node.id, layout: createTestTreeLayout([node]) };
    const result = target(planCamera(opening.state, context, createTestTransformMatrix(1, 0, 350)));

    // Usable height is 12–450px, so the lower band edge is 304px, not 412px.
    expect(projectTreePoint(result, node).y).toBe(304);
    expect(nodeIsUnobscured(node, result, context, context.controls)).toBe(true);
  });

  it.each([152, 216, 454])(
    'reveals a vertically distant pair between opposite controls on a %ipx canvas',
    (height) => {
      const controls: CameraView['controls'] = [
        {
          left: 8,
          right: height < 216 ? 36 : 52,
          top: height - (height < 216 ? 92 : 142) - 8,
          bottom: height - 8,
          margin: 8,
        },
      ];

      if (height >= 216) {
        controls.push({
          left: 144,
          right: 312,
          top: height - 90,
          bottom: height - 8,
          margin: 16,
        });
      }

      const initial = view({ width: 320, height, controls });
      const opening = planCamera(initialCameraState(), initial, matrix());

      for (const y of [-1000, 1000]) {
        const selected = createTestLayoutNode({ id: 'distant', x: 120, y, childIds: ['reply'] });
        const reply = createTestLayoutNode({ id: 'reply', x: 240, y, parentId: 'distant' });
        const context = {
          ...initial,
          currentId: selected.id,
          node: selected,
          layout: createTestTreeLayout([selected, reply]),
        };
        const result = target(planCamera(opening.state, context, target(opening)));

        expect(nodeIsUnobscured(selected, result, context, controls)).toBe(true);
        expect(nodeIsUnobscured(reply, result, context, controls)).toBe(true);
      }
    },
  );

  it.each([
    [960, 776],
    [390, 454],
    [320, 216],
    [320, 152],
  ])('retains vertical context after large sibling jumps in %i × %i', (width, height) => {
    const initial = view({ width, height });
    const opening = planCamera(initialCameraState(), initial, createTestTransformMatrix(1));

    for (const y of [-1000, 1000]) {
      const selected = createTestLayoutNode({ id: 'sibling', x: 120, y, childIds: ['reply'] });
      const reply = createTestLayoutNode({ id: 'reply', parentId: 'sibling', x: 240, y });
      const context = {
        ...initial,
        currentId: selected.id,
        node: selected,
        layout: createTestTreeLayout([selected, reply]),
      };
      const result = target(planCamera(opening.state, context, target(opening)));
      const bounds = nodeHitBounds(selected);
      const clearance = Math.min(96, height / 6);

      expect(projectTreePoint(result, { x: selected.x, y: bounds.top }).y).toBeGreaterThanOrEqual(
        12 + clearance - 0.01,
      );
      expect(projectTreePoint(result, { x: selected.x, y: bounds.bottom }).y).toBeLessThanOrEqual(
        height - 12 - clearance + 0.01,
      );
      expect(nodeIsUnobscured(reply, result, context, [])).toBe(true);
      expect(result.scaleY).toBe(1);
    }
  });

  it.each([0.5, 1.7, 4])('keeps the vertical clearance in screen pixels at %s×', (scale) => {
    const initial = view({ width: 960, height: 776 });
    const opening = planCamera(initialCameraState(), initial, createTestTransformMatrix(1));
    const selected = createTestLayoutNode({ id: 'sibling', x: 120, y: -1000 });
    const context = {
      ...initial,
      node: selected,
      currentId: selected.id,
      layout: createTestTreeLayout([selected]),
    };
    const result = target(planCamera(opening.state, context, createTestTransformMatrix(scale)));
    const bounds = nodeHitBounds(selected);

    expect(projectTreePoint(result, { x: 120, y: bounds.top }).y).toBeGreaterThanOrEqual(108);
    expect(result.scaleY).toBe(scale);
  });

  it('relaxes vertical context before dropping a primary child on a short canvas with an expanded map', () => {
    const selected = createTestLayoutNode({ childIds: ['reply'] });
    const reply = createTestLayoutNode({ id: 'reply', parentId: '', x: 120 });
    const context = view({
      width: 320,
      height: 216,
      node: selected,
      layout: createTestTreeLayout([selected, reply]),
      controls: [{ left: 142, top: 80, right: 312, bottom: 208, margin: 16 }],
    });
    const result = target(planCamera(initialCameraState(), context, createTestTransformMatrix(1)));

    expect(nodeIsUnobscured(selected, result, context, context.controls)).toBe(true);
    expect(nodeIsUnobscured(reply, result, context, context.controls)).toBe(true);
    expect(result.scaleY).toBe(1);
  });

  it('preserves a pair inside the follow band when the minimap occupies a different horizontal area', () => {
    const initial = view({
      width: 390,
      height: 454,
      controls: [{ left: 300, top: 240, right: 382, bottom: 446, margin: 16 }],
    });
    const opening = planCamera(initialCameraState(), initial, createTestTransformMatrix(1));
    const selected = createTestLayoutNode({ id: 'selected', x: 120, childIds: ['reply'] });
    const reply = createTestLayoutNode({ id: 'reply', x: 240, parentId: 'selected' });
    const context = {
      ...initial,
      currentId: selected.id,
      node: selected,
      layout: createTestTreeLayout([selected, reply]),
    };
    const result = target(planCamera(opening.state, context, createTestTransformMatrix(1, 0, 150)));

    expect(result.translateY).toBe(150);
    expect(nodeIsUnobscured(selected, result, context, context.controls)).toBe(true);
    expect(nodeIsUnobscured(reply, result, context, context.controls)).toBe(true);
  });

  it.each([
    [960, 776],
    [390, 454],
    [320, 216],
    [320, 152],
    [524, 366],
  ])('frames both interaction targets after growth in %i × %i', (width, height) => {
    const layout = createTreeLayout(asymmetricTree())!;
    const compact = height < 216;
    const controls: CameraView['controls'] = [
      {
        left: 8,
        right: compact ? 36 : 52,
        top: height - (compact ? 92 : 142) - 8,
        bottom: height - 8,
        margin: compact ? 8 : 16,
      },
    ];

    if (!compact) {
      controls.push({
        left: width - 176,
        right: width - 8,
        top: height - Math.min(112, Math.floor(height / 3)) - 38,
        bottom: height - 8,
        margin: 16,
      });
    }

    let context = view({ width, height, layout, node: layout.byId[''], controls });
    let plan = planCamera(initialCameraState(), context, createTestTransformMatrix(1));

    for (const id of ['', 'e4', 'e4,c5', 'd4', '']) {
      context = { ...context, currentId: id, node: layout.byId[id] };
      plan = planCamera(plan.state, context, target(plan));
      // An unchanged selection may produce no command, so Center also exercises explicit recovery.
      plan = planCameraIntent(plan.state, context, createTestTransformMatrix(1, -400, -700), {
        kind: 'center',
      });

      const transform = target(plan);

      expect(transform.scaleX).toBe(1);
      expect(nodeIsUnobscured(context.node!, transform, context, context.controls)).toBe(true);

      const primary = context.node!.primaryChildId;

      if (primary) {
        expect(nodeIsUnobscured(layout.byId[primary], transform, context, context.controls)).toBe(
          true,
        );
      }
    }
  });

  it('responds to delayed primary geometry, ignores distant growth, and respects manual pan', () => {
    const empty = view({ node: createTestLayoutNode() });
    const first = planCamera(initialCameraState(), empty, matrix());
    const context = view();
    const loaded = planCamera(first.state, context, target(first));

    expect(loaded.matrix).toBeDefined();

    const distant = createTestLayoutNode({ id: 'rare', x: 120, y: 10000, parentId: '' });
    const expanded = {
      ...context,
      node: { ...context.node!, childIds: ['rare', 'e2e4'] },
      layout: createTestTreeLayout([...context.layout!.nodes, distant]),
    };

    expect(planCamera(loaded.state, expanded, target(loaded)).matrix).toBeUndefined();

    const manual = planCameraIntent(first.state, empty, matrix(), { kind: 'manual' });

    expect(planCamera(manual.state, context, matrix()).matrix).toBeUndefined();

    const small = { ...context, width: 320, height: 216 };
    const zoomed = planCameraIntent(loaded.state, small, createTestTransformMatrix(3.5), {
      kind: 'center',
    });

    expect(target(zoomed).scaleX).toBe(3.5);
    expect(nodeIsUnobscured(small.node!, target(zoomed), small, [])).toBe(true);
    expect(nodeIsUnobscured(small.layout!.byId.e2e4, target(zoomed), small, [])).toBe(false);
  });

  it.each([
    [900, 500],
    [390, 300],
    [320, 140],
    [524, 180],
  ])('frames the current target at native scale in %i × %i', (width, height) => {
    const context = view({
      width,
      height,
      controls: [
        {
          left: width - 170,
          right: width - 8,
          top: height - 80,
          bottom: height - 8,
        },
      ],
    });
    const result = target(planCamera(initialCameraState(), context, matrix()));
    const bounds = nodeHitBounds(context.node!, undefined);
    const topLeft = projectTreePoint(result, { x: bounds.left, y: bounds.top });
    const bottomRight = projectTreePoint(result, { x: bounds.right, y: bounds.bottom });

    expect(result.scaleX).toBe(1);
    expect(topLeft.x).toBeGreaterThanOrEqual(0);
    expect(topLeft.y).toBeGreaterThanOrEqual(0);
    expect(bottomRight.x).toBeLessThanOrEqual(width);
    expect(bottomRight.y).toBeLessThanOrEqual(height);

    const control = context.controls[0];

    expect(
      bottomRight.x <= control.left ||
        topLeft.x >= control.right ||
        bottomRight.y <= control.top ||
        topLeft.y >= control.bottom,
    ).toBe(true);
    expect(bottomRight.y - topLeft.y).toBe(44);
  });

  it('does nothing for unchanged geometry and preserves state during zero-size measurement', () => {
    const context = view();
    const first = planCamera(initialCameraState(), context, matrix());

    expect(planCamera(first.state, context, target(first)).matrix).toBeUndefined();

    const hidden = planCamera(first.state, view({ width: 0 }), target(first));

    expect(hidden.state).toBe(first.state);
    expect(hidden.matrix).toBeUndefined();
  });

  it('compensates relayout after a manual pan without recentering', () => {
    const context = view();
    const first = planCamera(initialCameraState(), context, matrix());
    const manual = planCameraIntent(first.state, context, matrix(), { kind: 'manual' });

    expect(manual.matrix).toBeUndefined();

    const moved = view({ node: { ...context.node!, y: 80 } });
    const next = planCamera(manual.state, moved, matrix());

    expect(next.matrix).toBeDefined();
    expect(projectTreePoint(target(next), moved.node!)).toEqual(
      projectTreePoint(matrix(), context.node!),
    );
    expect(next.state.mode).toBe('manual');
  });

  it.each(['viewport', 'controls'] as const)(
    'keeps a browsed view through %s changes and resumes following on navigation',
    (change) => {
      const context = view();
      const first = planCamera(initialCameraState(), context, matrix());
      const browsed = createTestTransformMatrix(1.7, -2000, 900);
      const manual = planCameraIntent(first.state, context, browsed, { kind: 'manual' });
      const changed: CameraView =
        change === 'viewport'
          ? { ...context, width: 700, height: 468 }
          : {
              ...context,
              controls: [{ left: 500, right: 690, top: 300, bottom: 460 }],
            };
      const result = planCamera(manual.state, changed, browsed);

      expect(result.matrix).toBeUndefined();
      expect(result.state.mode).toBe('manual');
      expect(planCamera(result.state, changed, browsed).matrix).toBeUndefined();

      const child = context.layout!.byId.e2e4;
      const selected = { ...changed, currentId: child.id, node: child };
      const followed = planCamera(result.state, selected, browsed);

      expect(followed.state.mode).toBe('reveal');
      expect(target(followed).scaleX).toBe(1.7);
      expect(nodeIsUnobscured(child, target(followed), selected, selected.controls)).toBe(true);

      const centered = planCameraIntent(result.state, changed, browsed, { kind: 'center' });

      expect(nodeIsUnobscured(changed.node!, target(centered), changed, changed.controls)).toBe(
        true,
      );
    },
  );

  it('compensates legitimate relayout while a manually browsed canvas also resizes', () => {
    const context = view();
    const first = planCamera(initialCameraState(), context, matrix());
    const browsed = createTestTransformMatrix(1.7, -2000, 900);
    const manual = planCameraIntent(first.state, context, browsed, { kind: 'manual' });
    const moved = { ...context, height: 468, node: { ...context.node!, x: 30, y: 80 } };
    const result = planCamera(manual.state, moved, browsed);

    expect(projectTreePoint(target(result), moved.node)).toEqual(
      projectTreePoint(browsed, context.node!),
    );
    expect(result.state.mode).toBe('manual');
  });

  it('reveals a new selection at the existing zoom and ignores metadata-only updates', () => {
    const context = view();
    const first = planCamera(initialCameraState(), context, matrix());
    const child = context.layout!.byId.e2e4;
    const selected = { ...context, node: child, currentId: child.id };
    const next = planCamera(first.state, selected, createTestTransformMatrix(1.7));

    expect(next.state.mode).toBe('reveal');
    expect(target(next).scaleX).toBe(1.7);
    expect(planCamera(next.state, { ...selected, data: {} }, target(next)).matrix).toBeUndefined();
  });

  it.each([
    ['e2e4', 120], // Already displayed: follow the selected move across the layout change.
    ['d2d4', 40], // Newly inserted: keep its parent in place as the pan starts.
  ] as const)('anchors the pan when selecting %s also rearranges the tree', (id, rowChange) => {
    const context = view();
    const opening = planCamera(initialCameraState(), context, matrix());
    const root = { ...context.node!, y: 40 };
    const child = createTestLayoutNode({ id, parentId: '', x: 120, y: 120 });
    const selected = {
      ...context,
      currentId: id,
      node: child,
      layout: createTestTreeLayout([root, child]),
    };

    const plan = planCamera(opening.state, selected, createTestTransformMatrix(1.5));
    expect(plan.layoutShift).toEqual({ x: 0, y: -rowChange * 1.5 });
  });

  it.each([0.5, 1, 1.7, 4])(
    'keeps forward, backward, and sibling selections at the horizontal anchor at %s×',
    (scale) => {
      let context = view();
      let plan = planCamera(initialCameraState(), context, createTestTransformMatrix(scale));
      let transform = { ...target(plan), scaleX: scale, scaleY: scale };

      for (const [id, x, y] of [
        ['a', 120, 20],
        ['a,b', 240, -30],
        ['a,b,c', 360, 15],
        ['a,b', 240, -30],
        ['a,d', 240, 40],
      ] as const) {
        context = view({ currentId: id, node: createTestLayoutNode({ id, x, y }) });
        plan = planCamera(plan.state, context, transform);
        transform = target(plan);

        const safe = computeSafeViewport(context, []);

        expect(projectTreePoint(transform, context.node!).x).toBeCloseTo(
          safe.left + safe.width / 3,
        );
        expect(transform.scaleX).toBe(scale);
        expect(planCamera(plan.state, { ...context, data: {} }, transform).matrix).toBeUndefined();
      }

      const moved = {
        ...context,
        node: { ...context.node!, x: context.node!.x + 30, y: context.node!.y + 60 },
      };
      const compensated = planCamera(plan.state, moved, transform);

      expect(projectTreePoint(target(compensated), moved.node).x).toBeCloseTo(
        projectTreePoint(transform, context.node!).x,
      );
    },
  );

  it('continues toward the navigation anchor when loading changes the layout', () => {
    const context = view();
    const first = planCamera(initialCameraState(), context, matrix());
    const child = context.layout!.byId.e2e4;
    const selected = { ...context, currentId: child.id, node: child };
    const navigating = planCamera(first.state, selected, target(first));
    const inFlight = createTestTransformMatrix(1, 20, 40);
    const expanded = { ...selected, node: { ...child, y: 100 } };
    const next = planCamera(navigating.state, expanded, inFlight);
    const safe = computeSafeViewport(expanded, []);

    expect(projectTreePoint(target(next), expanded.node).x).toBeCloseTo(safe.left + safe.width / 3);

    const manual = planCameraIntent(navigating.state, selected, inFlight, { kind: 'manual' });
    const panned = planCamera(manual.state, expanded, inFlight);

    expect(projectTreePoint(target(panned), expanded.node)).toEqual(
      projectTreePoint(inFlight, child),
    );
  });

  it('preserves explicit zoom through subsequent opening-context changes', () => {
    const context = view();
    const first = planCamera(initialCameraState(), context, matrix());
    const zoomed = planCameraIntent(first.state, context, target(first), { kind: 'zoom-in' });

    expect(zoomed.state.mode).toBe('manual');
    expect(target(zoomed).scaleX).toBeCloseTo(1.3);

    const resized = { ...context, width: 700 };
    const pending = planCamera(zoomed.state, resized, matrix());

    expect(pending.matrix).toBeUndefined();
    expect(pending.state.mode).toBe('manual');
    expect(
      target(planCameraIntent(pending.state, resized, target(zoomed), { kind: 'zoom-out' })).scaleX,
    ).toBeCloseTo(1);
  });

  it('does not mutate the previous state, transforms, or layout', () => {
    const context = view();
    const state = initialCameraState();
    const before = JSON.stringify({ context, state });
    const transform = Object.freeze(matrix());

    planCamera(state, context, transform);
    expect(JSON.stringify({ context, state })).toBe(before);
  });
});
