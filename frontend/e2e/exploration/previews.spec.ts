import { test, expect, boot } from '../fixtures';
import { boardLastMove, boardMove } from '../support/board';
import { currentPath, moveOptions } from '../support/exploration';
import { mockEngine } from '../support/engine';
import { settleCamera } from '../support/tree';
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
