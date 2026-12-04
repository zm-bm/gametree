import { test, expect, boot } from '../fixtures';
import { mockEngine } from '../support/engine';
import { settleCamera, treeTransform } from '../support/tree';

test('tool layouts resize without covering a visible tree and theory scroll stays local', async ({
  page,
}) => {
  await mockEngine(page);
  await boot(page);

  for (const tool of ['theory', 'engine']) {
    await page.getByRole('button', { name: `Show ${tool}`, exact: true }).click();

    for (const width of [1199, 1200, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      await expect(page.locator(`#workspace-${tool}-panel`)).toBeVisible();

      const tree = page.locator('.gt-workspace-tree');

      await expect(tree).toHaveAttribute('data-hidden', String(tool === 'theory' && width < 1200));

      if (tool === 'engine') {
        const treeBox = (await tree.boundingBox())!;
        const pane = (await page.locator(`#workspace-${tool}-panel`).boundingBox())!;

        expect(pane.x + pane.width).toBeLessThanOrEqual(treeBox.x);

        const rail = (await page.getByTestId('engine-eval-bar').boundingBox())!;

        expect(rail.x + rail.width).toBe(treeBox.x);
        expect(rail.height).toBe(treeBox.height);
      } else if (width >= 1200) {
        const treeBox = (await tree.boundingBox())!;
        const dockBox = (await page.locator(`#workspace-${tool}-panel`).boundingBox())!;

        expect(treeBox.x + treeBox.width).toBeLessThanOrEqual(dockBox.x + 1);
      }
    }

    await page
      .getByRole('button', {
        name: tool === 'engine' ? 'Hide engine' : 'Close theory panel',
        exact: true,
      })
      .click();
    await expect(page.getByRole('button', { name: `Show ${tool}`, exact: true })).toBeFocused();
  }

  await page.getByRole('button', { name: 'Show theory', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Source: Wikibooks' })).toBeInViewport();

  const reader = page.getByRole('region', { name: 'Opening note' });

  await settleCamera(page);

  const before = await treeTransform(page);

  await reader.hover();
  await page.mouse.wheel(0, 10_000);
  await expect.poll(() => reader.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);

  await reader.focus();
  await page.keyboard.press('End');
  expect(
    await reader.evaluate(
      (element) => element.scrollTop + element.clientHeight >= element.scrollHeight - 2,
    ),
  ).toBe(true);
  expect(await treeTransform(page)).toBe(before);
});
