import { nodeHitBounds, nodeIsUnobscured } from '@/features/tree/lib/nodeVisibility';
import { createTestLayoutNode, createTestTransformMatrix } from '@/test/treeFixtures';
import { describe, expect, it } from 'vitest';

describe('screen-space node visibility', () => {
  const node = createTestLayoutNode({ x: 100, y: 100 });
  const viewport = { width: 320, height: 204 };

  it('uses the full interaction target, including long notation', () => {
    expect(nodeHitBounds(node, 'e4')).toEqual({ left: 69, right: 143, top: 78, bottom: 122 });
    expect(nodeHitBounds(node, 'gxh8=Q+').right).toBeGreaterThan(143);
    expect(nodeIsUnobscured(node, createTestTransformMatrix(1), viewport, [], 'e4')).toBe(true);
    // The 26px box fits but the 44px hit target extends past the canvas.
    expect(
      nodeIsUnobscured({ ...node, y: 18 }, createTestTransformMatrix(1), viewport, [], 'e4'),
    ).toBe(false);
  });

  it('includes the fixed marker gutter in canvas and control obstruction checks', () => {
    expect(
      nodeIsUnobscured(node, createTestTransformMatrix(1), { width: 130, height: 204 }, [], 'e4'),
    ).toBe(false);

    const controls = [{ left: 130, top: 90, right: 200, bottom: 140 }];

    expect(nodeIsUnobscured(node, createTestTransformMatrix(1), viewport, controls, 'e4')).toBe(
      false,
    );
  });

  it('rejects targets covered by controls and accounts for manual zoom', () => {
    const controls = [{ left: 120, top: 110, right: 310, bottom: 204 }];

    expect(nodeIsUnobscured(node, createTestTransformMatrix(1), viewport, controls, 'e4')).toBe(
      false,
    );
    expect(nodeIsUnobscured(node, createTestTransformMatrix(0.5), viewport, controls, 'e4')).toBe(
      true,
    );
  });
});
