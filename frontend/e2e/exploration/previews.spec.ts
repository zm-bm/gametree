import { test, expect, boot } from '../fixtures';
import { boardLastMove, boardMove } from '../support/board';
import { currentPath, moveOptions } from '../support/exploration';
import { mockEngine } from '../support/engine';
import { settleCamera, treeTransform } from '../support/tree';
import { engineOpener, goToStart } from '../support/workspace';
import type { Page } from '@playwright/test';

async function blackPawnSquares(page: Page) {
  return page.locator('.cg-wrap').evaluate((board) => {
    const bounds = board.getBoundingClientRect();

    return [...board.querySelectorAll('piece.black.pawn:not(.ghost)')].map((piece) => {
      const rect = piece.getBoundingClientRect();
      const x = Math.round((rect.x - bounds.x) / (bounds.width / 8));
      const y = Math.round((rect.y - bounds.y) / (bounds.height / 8));

      return `${String.fromCharCode(97 + x)}${8 - y}`;
    });
  });
}

for (const { viewport, theme } of [
  { viewport: { width: 1280, height: 800 }, theme: 'light' },
  { viewport: { width: 390, height: 844 }, theme: 'dark' },
] as const) {
  test.describe(`${viewport.width} ${theme}`, () => {
    test.use({ viewport, hasTouch: viewport.width < 900 });

    test('previews the board without changing selection, comparison, or board bounds', async ({
      page,
    }) => {
      await boot(page, { theme });
      await page.getByRole('button', { name: /^Play e4,/ }).click();
      await settleCamera(page);

      const before = (await page.locator('.cg-wrap').boundingBox())!;
      const rows = await page.locator('.gt-child-row').allTextContents();
      const heading = await page.locator('.gt-position-summary-title').innerText();

      await page.locator('.gt-tree-node[data-id="e2e4,e7e5"]').hover();
      await expect.poll(() => boardLastMove(page)).toEqual(['e5', 'e7']);
      await expect.poll(() => blackPawnSquares(page)).toContain('e5');
      expect(await currentPath(page)).toBe('e2e4');
      expect(await page.locator('.gt-child-row').allTextContents()).toEqual(rows);
      expect(await page.locator('.gt-position-summary-title').innerText()).toBe(heading);
      expect(await page.locator('.cg-wrap').boundingBox()).toEqual(before);

      await page.keyboard.press('Escape');
      await expect.poll(() => boardLastMove(page)).toEqual(['e2', 'e4']);
      await expect.poll(() => blackPawnSquares(page)).toContain('e7');

      await moveOptions(page).hover();

      await page.locator('.gt-tree-node[data-id="e2e4,e7e5"]').hover();
      await expect.poll(() => boardLastMove(page)).toEqual(['e5', 'e7']);

      await boardMove(page, 'e7e5', viewport.width < 900);
      expect(await currentPath(page)).toBe('e2e4,e7e5');
      expect(await page.locator('.cg-wrap').boundingBox()).toEqual(before);
    });
  });
}

test('history and engine previews clear on dismissal/navigation without closing the active tool', async ({
  page,
}) => {
  await mockEngine(page);
  await boot(page);

  for (const move of ['e4', 'e5', 'Nf3']) {
    await page.getByRole('button', { name: new RegExp(`^Play ${move},`) }).click();
  }

  await page.getByRole('button', { name: 'Go to 1. e4', exact: true }).hover();
  await expect.poll(() => boardLastMove(page)).toEqual(['e2', 'e4']);
  expect(await currentPath(page)).toBe('e2e4,e7e5,g1f3');

  await page.keyboard.press('ArrowLeft');
  await expect.poll(() => boardLastMove(page)).toEqual(['e5', 'e7']);
  expect(await currentPath(page)).toBe('e2e4,e7e5');

  await goToStart(page);
  await engineOpener(page).click();

  const token = page.locator('.gt-engine-pv-token').first();

  await expect(token).toBeVisible();

  await token.hover();
  await expect.poll(() => boardLastMove(page)).toEqual(['e2', 'e4']);

  await page.keyboard.press('Escape');
  await expect.poll(() => boardLastMove(page)).toEqual([]);
  await expect(page.getByRole('complementary', { name: 'Engine', exact: true })).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(engineOpener(page)).toBeFocused();
});

async function edgePoint(page: Page, id: string, outside = 0) {
  return page
    .locator(`[data-edge-target="${id}"] [data-edge-hover]`)
    .evaluate((element, outside) => {
      const path = element as SVGPathElement;
      const matrix = path.getScreenCTM()!;

      const distance = path.getTotalLength() / 2;
      const point = path.getPointAtLength(distance).matrixTransform(matrix);

      if (!outside) {
        return { x: point.x, y: point.y };
      }

      // Offset from the colored stroke's boundary in screen pixels.
      const color = path.parentElement!.querySelector('[data-outcome]')!;
      const radius = (Number(color.getAttribute('stroke-width')) * matrix.a) / 2;
      const offset = radius + outside;
      const before = path.getPointAtLength(distance - 0.1).matrixTransform(matrix);
      const after = path.getPointAtLength(distance + 0.1).matrixTransform(matrix);
      const dx = after.x - before.x;
      const dy = after.y - before.y;
      const length = Math.hypot(dx, dy);

      return { x: point.x + (offset * dy) / length, y: point.y - (offset * dx) / length };
    }, outside);
}

test('tracing nodes and edges hands off previews without flashing the selected board', async ({
  page,
}) => {
  await boot(page, { minimap: 'collapsed' });

  for (const move of ['e4', 'e5', 'Nf3']) {
    await page.getByRole('button', { name: new RegExp(`^Play ${move},`) }).click();
  }

  await goToStart(page);
  await page.getByRole('button', { name: 'Center current', exact: true }).click();
  await settleCamera(page);
  await page.locator('.gt-tree-node[data-id="e2e4"]').hover();
  await expect.poll(() => boardLastMove(page)).toEqual(['e2', 'e4']);

  const watch = await page.evaluateHandle(() => {
    const state = { lost: false };

    const observer = new MutationObserver(() => {
      if (!document.querySelector('.cg-wrap square.last-move')) {
        state.lost = true;
      }
    });

    observer.observe(document.querySelector('.cg-wrap')!, { childList: true, subtree: true });

    return { state, observer };
  });

  for (const [id, squares] of [
    ['e2e4,e7e5', ['e5', 'e7']],
    ['e2e4,e7e5,g1f3', ['f3', 'g1']],
  ] as const) {
    const point = await edgePoint(page, id);

    await page.mouse.move(point.x, point.y, { steps: 6 });
    await expect.poll(() => boardLastMove(page)).toEqual(squares);

    // Stay on the edge longer than the previous node's exit grace period.
    await page.waitForTimeout(350);
    await expect.poll(() => boardLastMove(page)).toEqual(squares);

    await page.locator(`.gt-tree-node[data-id="${id}"]`).hover();
    await page.waitForTimeout(350);
    await expect.poll(() => boardLastMove(page)).toEqual(squares);
  }

  expect(
    await watch.evaluate(({ state, observer }) => {
      observer.disconnect();

      return state.lost;
    }),
  ).toBe(false);

  await watch.dispose();
  expect(await currentPath(page)).toBe('');

  const canvas = (await page.locator('svg.touch-none').boundingBox())!;

  await page.mouse.move(canvas.x + canvas.width - 20, canvas.y + 20);
  await expect.poll(() => boardLastMove(page)).toEqual([]);
  expect(await currentPath(page)).toBe('');
});

test('thin edge targets survive zoom-out, dismiss on Escape and board entry, and allow dragging', async ({
  page,
}) => {
  await boot(page, { minimap: 'collapsed' });
  await settleCamera(page);

  for (const zoomed of [false, true]) {
    if (zoomed) {
      for (let press = 0; press < 3; press++) {
        await page.getByRole('button', { name: 'Zoom out', exact: true }).click();
      }

      await settleCamera(page);
    }

    const point = await edgePoint(page, 'f2f4', 3);

    expect(
      await page.evaluate(
        ({ x, y }) =>
          document
            .elementFromPoint(x, y)
            ?.closest('[data-edge-target]')
            ?.getAttribute('data-edge-target'),
        point,
      ),
    ).toBe('f2f4');

    await page.mouse.move(point.x, point.y);
    await expect.poll(() => boardLastMove(page)).toEqual(['f2', 'f4']);

    await page.keyboard.press('Escape');
    await page.waitForTimeout(350);
    await expect.poll(() => boardLastMove(page)).toEqual([]);
  }

  await page.locator('.cg-wrap').hover();

  const point = await edgePoint(page, 'f2f4');

  await page.mouse.move(point.x, point.y);
  await expect.poll(() => boardLastMove(page)).toEqual(['f2', 'f4']);

  await page.locator('.cg-wrap').hover();
  await expect.poll(() => boardLastMove(page)).toEqual([]);

  await page.mouse.move(point.x, point.y);
  await expect.poll(() => boardLastMove(page)).toEqual(['f2', 'f4']);

  const before = await treeTransform(page);

  await page.mouse.down();
  await expect.poll(() => boardLastMove(page)).toEqual([]);

  await page.mouse.move(point.x + 70, point.y + 25, { steps: 12 });
  await page.waitForTimeout(350);
  await expect.poll(() => boardLastMove(page)).toEqual([]);

  await page.mouse.up();
  await expect.poll(() => treeTransform(page)).not.toBe(before);
  expect(await currentPath(page)).toBe('');
});
