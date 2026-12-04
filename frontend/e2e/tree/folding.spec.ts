import { test, expect, boot } from '../fixtures';
import { boardMove } from '../support/board';
import { currentPath } from '../support/exploration';
import { settleCamera, treeTransform, mappedPositionCount } from '../support/tree';
import { goToStart } from '../support/workspace';

import type { Page } from '@playwright/test';

const node = (page: Page, id: string) => page.locator(`.gt-tree-node[data-id="${id}"]`);
const disclosure = (page: Page, id: string) => page.locator(`[data-fold-id="${id}"]`);

async function root(page: Page) {
  if (await currentPath(page)) {
    await goToStart(page);
  }

  await settleCamera(page);
}

test(`disclosure activation preserves focus across pointer and keyboard input`, async ({
  page,
}) => {
  await boot(page);
  await settleCamera(page);
  await node(page, '').focus();
  await page.keyboard.press('Tab');

  const control = disclosure(page, '');

  await expect(control).toBeFocused();

  await page.keyboard.press('Enter');
  await expect(control).toHaveAttribute('aria-expanded', 'false');

  await control.click();
  await expect(control).toHaveAttribute('aria-expanded', 'true');
  await expect(control).toBeFocused();

  await page.keyboard.press('Space');
  await expect(control).toHaveAttribute('aria-expanded', 'false');

  await page.keyboard.press('Shift+Tab');
  await expect(node(page, '')).toBeFocused();

  await page.keyboard.press('Tab');
  await expect(control).toBeFocused();
});

for (const { viewport, theme } of [
  { viewport: { width: 1280, height: 800 }, theme: 'light' },
  { viewport: { width: 390, height: 844 }, theme: 'dark' },
] as const) {
  test.describe(`folding ${viewport.width} ${theme}`, () => {
    const touch = viewport.width < 900;

    test.use({ viewport, hasTouch: touch, isMobile: touch });

    test('contracts a grown map, preserves selection and zoom, and restores exploration', async ({
      page,
    }) => {
      await boot(page, { theme, minimap: 'expanded' });
      await settleCamera(page);

      for (const move of ['e2e4', 'd2d4', 'g1f3']) {
        await root(page);
        await boardMove(page, move, touch);
        await settleCamera(page);
        await page
          .getByRole('button', { name: /^Play / })
          .first()
          .click();
        await settleCamera(page);
      }

      await root(page);

      const count = await mappedPositionCount(page);
      const branches = disclosure(page, 'e2e4');
      const face = page.locator('[data-tree-node-id="e2e4"] .gt-tree-node-face');
      const faceBefore = await face.boundingBox();
      const outgoing = page.locator('[data-edge-target="e2e4,e7e5"] > path').first();
      const ribbonBefore = await outgoing.getAttribute('d');

      if (!touch) {
        await page.mouse.move(5, 5);

        await node(page, 'e2e4').hover();
      }

      expect(await face.boundingBox()).toEqual(faceBefore);
      expect(await outgoing.getAttribute('d')).toBe(ribbonBefore);

      const selectedBefore = (await node(page, '').boundingBox())!;
      const bounds = (await branches.locator('.gt-tree-fold-target').boundingBox())!;

      expect(bounds.width).toBeGreaterThanOrEqual(24);
      expect(bounds.height).toBeGreaterThanOrEqual(44);

      if (touch) {
        await branches.tap();
      } else {
        await branches.click();
      }

      await expect(branches).toHaveAttribute('aria-expanded', 'false');

      await settleCamera(page);
      expect(await currentPath(page)).toBe('');
      expect(await mappedPositionCount(page)).toBeLessThan(count);

      const selectedAfter = (await node(page, '').boundingBox())!;

      expect(selectedAfter.x).toBeCloseTo(selectedBefore.x, 1);
      expect(selectedAfter.y).toBeCloseTo(selectedBefore.y, 1);

      const folded = disclosure(page, 'e2e4');

      await expect(folded).toBeFocused();

      expect((await face.boundingBox())!.width).toBe(faceBefore!.width);
      await expect(node(page, 'e2e4,e7e5')).toHaveCount(0);

      if (touch) {
        await folded.tap();
      } else {
        await folded.click();
      }

      await expect(folded).toHaveAttribute('aria-expanded', 'true');

      await settleCamera(page);
      expect(await mappedPositionCount(page)).toBe(count);
      await expect(disclosure(page, 'e2e4')).toBeFocused();

      await page
        .getByRole('button', { name: 'Fold continuations after starting position', exact: true })
        .focus();
      await page.keyboard.press('Space');
      await settleCamera(page);
      await expect(node(page, 'e2e4')).toHaveCount(0);

      await boardMove(page, 'e2e4', touch);
      await settleCamera(page);
      await expect(node(page, 'e2e4')).toBeVisible();
      await expect(
        page.getByRole('button', {
          name: 'Fold continuations after starting position',
          exact: true,
        }),
      ).toHaveCount(0);
      await expect(disclosure(page, 'e2e4')).toBeVisible();
    });
  });
}

test('keyboard folds keep selection and focus, while entering remembered descendants reopens their path', async ({
  page,
}) => {
  await boot(page, { minimap: 'expanded' });
  await settleCamera(page);
  await boardMove(page, 'e2e4');
  await settleCamera(page);
  await boardMove(page, 'c7c5');
  await settleCamera(page);
  await root(page);
  await page.getByRole('button', { name: /^Play e4,/ }).click();
  await settleCamera(page);
  await node(page, 'e2e4').focus();
  await page.keyboard.press('Tab');

  const fold = disclosure(page, 'e2e4');

  await expect(fold).toBeFocused();

  await page.keyboard.press('Enter');

  const unfold = disclosure(page, 'e2e4');

  await expect(unfold).toBeFocused();

  await node(page, 'e2e4').click();
  await settleCamera(page);
  await expect(unfold).toBeVisible();

  await node(page, 'e2e4').focus();
  await page.keyboard.press('ArrowRight');
  await settleCamera(page);
  expect(await currentPath(page)).toBe('e2e4,c7c5');
  await expect(node(page, 'e2e4,c7c5')).toBeFocused();

  await root(page);
  await node(page, 'e2e4').hover();
  await disclosure(page, 'e2e4').click();
  // Next moves can enter a hidden continuation without explicitly unfolding first.
  await page.getByRole('button', { name: /^Play e4,/ }).click();
  await settleCamera(page);
  await page.getByRole('button', { name: /^Play c5,/ }).click();
  await settleCamera(page);
  await expect(node(page, 'e2e4,c7c5')).toBeVisible();
});

test('a disclosure press does not start the native canvas drag gesture', async ({ page }) => {
  await boot(page);
  await settleCamera(page);
  await node(page, 'e2e4').hover();

  const fold = disclosure(page, 'e2e4');
  const box = (await fold.boundingBox())!;
  const before = await treeTransform(page);

  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 60, box.y - 10, { steps: 4 });
  expect(await treeTransform(page)).toBe(before);

  await page.mouse.up();
  expect(await currentPath(page)).toBe('');
});
