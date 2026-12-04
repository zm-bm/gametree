import { interactionProfiles } from '../support/profiles';
import { test, expect, boot } from '../fixtures';
import { currentPath } from '../support/exploration';
import { settleCamera, treeTransform, treeControlBounds } from '../support/tree';
import { goToStart } from '../support/workspace';

test(`node focus returns after moving between the node and its disclosure`, async ({ page }) => {
  await boot(page);
  await settleCamera(page);

  const current = page.locator('.gt-tree-node[data-current="true"]');

  await current.click();
  await expect(current).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+Tab');
  await expect(current).toBeFocused();
  expect(await current.evaluate((element) => element.matches(':focus-visible'))).toBe(true);
});

for (const { viewport, theme } of interactionProfiles) {
  test.describe(`vertical following ${viewport.width} ${theme}`, () => {
    test.use({ viewport });

    test('navigation restores breathing room after panning to either edge and following siblings', async ({
      page,
    }) => {
      await boot(page, { theme, minimap: 'collapsed' });
      await settleCamera(page);

      for (const direction of [-1, 1]) {
        const canvas = (await page.locator('svg.touch-none').boundingBox())!;
        const before = await treeTransform(page);

        await page.mouse.move(canvas.x + 64, canvas.y + canvas.height / 2);
        await page.mouse.down();
        await page.mouse.move(
          canvas.x + 64,
          canvas.y + canvas.height / 2 + direction * (canvas.height / 2 - 12),
          { steps: 8 },
        );
        await page.mouse.up();
        await expect.poll(() => treeTransform(page)).not.toBe(before);

        const previous = await currentPath(page);

        await page.keyboard.press('ArrowRight');
        await expect.poll(() => currentPath(page)).not.toBe(previous);

        for (const key of ['ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowRight']) {
          await page.keyboard.press(key);
          await settleCamera(page);

          const target = (await page
            .locator('.gt-tree-node[data-current="true"] > rect')
            .first()
            .boundingBox())!;
          const controls = await treeControlBounds(page);
          const intersecting = controls.filter(
            (control) =>
              target.x < control.x + control.width && target.x + target.width > control.x,
          );
          const above =
            Math.min(canvas.y + canvas.height, ...intersecting.map((control) => control.y)) -
            canvas.y -
            16 -
            12;
          const clearance = Math.min(
            96,
            canvas.height / 6,
            Math.max(0, (above - target.height) / 2),
          );

          expect(target.y - canvas.y).toBeGreaterThanOrEqual(12 + clearance - 0.5);
          expect(canvas.y + canvas.height - target.y - target.height).toBeGreaterThanOrEqual(
            12 + clearance - 0.5,
          );
          expect(target.height).toBeGreaterThanOrEqual(43.9);
        }

        await goToStart(page);
        await settleCamera(page);
      }
    });
  });
}

for (const viewport of [
  { width: 1280, height: 800 },
  { width: 390, height: 844 },
]) {
  test.describe(`pointer following ${viewport.width}`, () => {
    const touch = viewport.width < 900;

    test.use({ viewport, hasTouch: touch });

    test('follows a distant branch into the middle band without shifting a level continuation', async ({
      page,
    }) => {
      await boot(page, { minimap: 'collapsed' });
      await settleCamera(page);

      const canvas = (await page.locator('svg.touch-none').boundingBox())!;
      const controls = await treeControlBounds(page);
      const top = canvas.y + (Math.min(canvas.width, canvas.height) < 640 ? 12 : 16);
      const bottom = Math.min(...controls.map((control) => control.y - 16));
      const bandTop = top + (bottom - top) / 3;
      const face = (id: string) =>
        page.locator(`.gt-tree-node[data-id="${id}"] > .gt-tree-node-face`);

      const centerY = async (id: string) => {
        const box = (await face(id).boundingBox())!;

        return box.y + box.height / 2;
      };

      const select = async (id: string) => {
        const node = page.locator(`.gt-tree-node[data-id="${id}"]`);

        if (touch) {
          await node.tap();
        } else {
          await node.click();
        }

        await expect.poll(() => currentPath(page)).toBe(id);
        await expect(page.locator('.gt-child-comparison')).toHaveAttribute('aria-busy', 'false');

        await settleCamera(page);
      };

      expect(await centerY('c2c4')).toBeLessThan(bandTop - 1);

      await select('c2c4');
      expect(await centerY('c2c4')).toBeCloseTo(bandTop, 0);

      const before = await centerY('c2c4,e7e5');

      await select('c2c4,e7e5');
      expect(await centerY('c2c4,e7e5')).toBeCloseTo(before, 0);
    });
  });
}
