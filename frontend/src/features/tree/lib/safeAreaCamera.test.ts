import { projectTreePoint } from '@/test/treeFixtures';
import type { TransformMatrix } from '@visx/zoom/lib/types';
import { describe, expect, it } from 'vitest';

import {
  computeSafeViewport,
  fitTreeBoundsAroundControls,
  frameTreePointInSafeArea,
  getSafeAreaEdgePadding,
  type SafeAreaReservedRect,
} from '@/features/tree/lib/safeAreaCamera';

const matrix: TransformMatrix = {
  translateX: 10,
  translateY: 20,
  scaleX: 2,
  scaleY: 2,
  skewX: 0,
  skewY: 0,
};

describe('safeAreaCamera', () => {
  const openingBounds = { left: -27, right: 142, top: -144, bottom: 144 };

  it('preserves an already unobscured pair when preferred context and control margins cannot fit', () => {
    const bounds = { left: -26, right: 158, top: -22, bottom: 22 };
    const controls: SafeAreaReservedRect = {
      left: 134,
      top: 70,
      right: 312,
      bottom: 208,
      margin: 16,
    };
    const base = { ...matrix, scaleX: 1, scaleY: 1, translateX: 40, translateY: 35 };

    expect(
      fitTreeBoundsAroundControls(base, { width: 320, height: 216 }, bounds, [controls], {
        verticalClearance: 36,
      }),
    ).toBe(base);
  });

  it('uses the available vertical clearance when the preferred context narrowly cannot fit', () => {
    const bounds = { left: -26, right: 158, top: -22, bottom: 22 };
    const controls: SafeAreaReservedRect = {
      left: 134,
      top: 146,
      right: 312,
      bottom: 208,
      margin: 16,
    };
    const base = { ...matrix, scaleX: 1, scaleY: 1, translateX: 100, translateY: 0 };
    const fitted = fitTreeBoundsAroundControls(
      base,
      { width: 320, height: 216 },
      bounds,
      [controls],
      { verticalClearance: 36 },
    )!;
    // Above the map leaves 118px; the 44px pair can retain 37px on either side.
    // Use a 40px request so it must adapt rather than drop all context.
    const adaptive = fitTreeBoundsAroundControls(
      base,
      { width: 320, height: 216 },
      bounds,
      [controls],
      { verticalClearance: 40 },
    )!;

    expect(fitted.translateY - 22).toBe(48);
    expect(adaptive.translateY - 22).toBe(49);
    expect(adaptive.translateY + 22).toBe(93);
    expect(adaptive.scaleY).toBe(1);
  });

  it('translates a fitting context beside controls at native zoom', () => {
    const base = { ...matrix, scaleX: 1, scaleY: 1, translateX: 130, translateY: 130 };
    const controls: SafeAreaReservedRect = {
      left: 204,
      top: 266,
      right: 390,
      bottom: 442,
    };
    const next = fitTreeBoundsAroundControls(base, { width: 390, height: 442 }, openingBounds, [
      controls,
    ])!;

    expect(next.scaleX).toBe(1);
    expect(projectTreePoint(next, { x: openingBounds.right, y: 0 }).x).toBeLessThan(controls.left);
    expect(next.translateY + openingBounds.top).toBeGreaterThanOrEqual(12);
  });

  it('rejects too much opening context instead of shrinking native labels and targets', () => {
    const controls: SafeAreaReservedRect = {
      left: 134,
      top: 70,
      right: 320,
      bottom: 204,
    };
    const base = { ...matrix, scaleX: 1, scaleY: 1 };

    expect(
      fitTreeBoundsAroundControls(base, { width: 320, height: 204 }, openingBounds, [controls]),
    ).toBeNull();

    const current = { left: -31, right: 31, top: -22, bottom: 22 };
    const next = fitTreeBoundsAroundControls(base, { width: 320, height: 204 }, current, [
      controls,
    ])!;

    expect(next.scaleX).toBe(1);
    expect(next.translateX + current.right).toBeLessThan(controls.left);
    expect(next.translateY + current.top).toBeGreaterThanOrEqual(12);
  });

  it('keeps already fitting frames and preserves a manually selected overview scale', () => {
    const base = { ...matrix, scaleX: 1, scaleY: 1, translateX: 300, translateY: 250 };

    expect(
      fitTreeBoundsAroundControls(base, { width: 900, height: 600 }, openingBounds, []),
    ).toEqual(base);

    const overview = { ...base, scaleX: 0.5, scaleY: 0.5 };

    expect(
      fitTreeBoundsAroundControls(overview, { width: 900, height: 600 }, openingBounds, [])?.scaleX,
    ).toBe(0.5);
  });

  it('keeps the current marker above navigation on short filtered phone views', () => {
    const controls: SafeAreaReservedRect = {
      left: 142,
      top: 61,
      right: 312,
      bottom: 136,
    };
    const next = frameTreePointInSafeArea(
      matrix,
      { width: 320, height: 144 },
      { x: 120, y: 40 },
      [controls],
      { xRatio: 1 / 3, yRatio: 1 / 2 },
    );

    expect(projectTreePoint(next, { x: 120, y: 40 }).y + 16).toBeLessThan(controls.top);
  });

  it('aims above the taller bottom control and retains the canvas width', () => {
    const safe = computeSafeViewport({ width: 900, height: 500 }, [
      { left: 8, right: 260, top: 430, bottom: 492 },
      { left: 680, right: 900, top: 360, bottom: 500 },
    ]);
    expect(safe.bottom).toBe(344);
    expect(safe.right).toBe(888);
  });

  it('uses mobile edge padding on mobile-sized viewports', () => {
    expect(getSafeAreaEdgePadding({ width: 390, height: 844 })).toBe(12);
    expect(getSafeAreaEdgePadding({ width: 1280, height: 800 })).toBe(16);
  });

  it('clamps tiny viewports so the safe area remains nonnegative', () => {
    const safeViewport = computeSafeViewport({ width: 120, height: 80 }, [
      {
        left: 0,
        top: 0,
        right: 120,
        bottom: 200,
      },
    ]);

    expect(safeViewport.width).toBeGreaterThanOrEqual(0);
    expect(safeViewport.height).toBeGreaterThanOrEqual(0);
    expect(safeViewport.right).toBeGreaterThanOrEqual(safeViewport.left);
    expect(safeViewport.bottom).toBeGreaterThanOrEqual(safeViewport.top);
  });

  it('frames a tree point at the left third and vertical middle of the safe area', () => {
    const reservedRects: SafeAreaReservedRect[] = [
      {
        left: 680,
        top: 360,
        right: 900,
        bottom: 500,
      },
    ];
    const viewport = { width: 900, height: 500 };
    const safeViewport = computeSafeViewport(viewport, reservedRects);

    const nextTransform = frameTreePointInSafeArea(
      matrix,
      viewport,
      { x: 120, y: 40 },
      reservedRects,
      { xRatio: 1 / 3, yRatio: 1 / 2 },
    );

    expect(projectTreePoint(nextTransform, { x: 120, y: 40 })).toEqual({
      x: safeViewport.left + safeViewport.width / 3,
      y: safeViewport.top + safeViewport.height / 2,
    });
  });
});
