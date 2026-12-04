import { test, expect, boot } from '../fixtures';
import { currentPath } from '../support/exploration';
import { settleCamera, treeTransform } from '../support/tree';
import { openHelp, helpOpener } from '../support/workspace';

test('keyboard focus, preview invalidation, manual camera, minimap, and Help', async ({ page }) => {
  await boot(page, { minimap: 'expanded' });

  const start = page.getByRole('button', { name: 'Explore starting position' });

  await page.keyboard.press('Tab');
  await expect(start).toBeFocused();

  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('button', { name: 'Fold continuations after starting position' }),
  ).toBeFocused();

  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Center current', exact: true })).toBeFocused();

  for (const name of ['Zoom in', 'Zoom out']) {
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name, exact: true })).toBeFocused();
  }

  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Exploration map', exact: true })).toBeFocused();

  for (let step = 0; step < 5; step++) {
    await page.keyboard.press('Shift+Tab');
  }

  await expect(start).toBeFocused();

  await page.keyboard.press('ArrowRight');
  await expect.poll(() => currentPath(page)).toBe('e2e4');
  await expect(page.locator('.gt-tree-node[data-current="true"]')).toBeFocused();

  await settleCamera(page);
  await page.locator('.gt-tree-node[data-id="e2e4,e7e5"]').hover();
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => currentPath(page)).toBe('e2e4,e7e5');

  await page.keyboard.press('Enter');
  await page.keyboard.press('Space');
  expect(await currentPath(page)).toBe('e2e4,e7e5');

  const canvas = page.locator('svg.touch-none');
  const box = (await canvas.boundingBox())!;
  const before = await treeTransform(page);

  await page.mouse.move(box.x + box.width - 25, box.y + 25);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width - 140, box.y + 110, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => treeTransform(page)).not.toBe(before);

  await page.getByRole('button', { name: 'Center current', exact: true }).click();
  await expect(page.locator('.gt-tree-node[data-current="true"]')).toHaveAttribute('tabindex', '0');

  await openHelp(page);

  const dialog = page.getByRole('dialog');

  await expect(dialog).toBeVisible();

  const selected = await currentPath(page);

  await page.keyboard.press('ArrowRight');
  expect(await currentPath(page)).toBe(selected);

  await page.keyboard.press('Tab');
  expect(await dialog.evaluate((element) => element.contains(document.activeElement))).toBe(true);

  await page.keyboard.press('Escape');
  await expect(helpOpener(page)).toBeFocused();

  const map = page.getByTestId('minimap-svg');

  await map.focus();

  const mapBefore = await treeTransform(page);

  await page.keyboard.press('ArrowRight');
  await expect.poll(() => treeTransform(page)).not.toBe(mapBefore);
  expect(await currentPath(page)).toBe(selected);
});

test('delayed expansion preserves a manually placed selection and hands preview requests to navigation', async ({
  page,
}) => {
  let release!: () => void;

  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });

  await page.route('**/api/totals', async (route) => {
    if (route.request().postDataJSON().play.join(',') === 'e2e4') {
      await gate;
    }

    await route.fallback();
  });

  try {
    await boot(page);
    await page.getByRole('button', { name: /^Play e4,/ }).click();
    await expect.poll(() => currentPath(page)).toBe('e2e4');

    await settleCamera(page);

    const current = page.locator('.gt-tree-node[data-current="true"]');

    await expect(current).toHaveAttribute('aria-busy', 'true');

    const bounds = (await page.locator('svg.touch-none').boundingBox())!;

    await page.mouse.move(bounds.x + bounds.width - 25, bounds.y + 25);
    await page.mouse.down();
    await page.mouse.move(bounds.x + bounds.width - 105, bounds.y + 55, { steps: 8 });
    await page.mouse.up();

    const before = (await current.boundingBox())!;

    release();
    await expect(
      page
        .getByRole('region', { name: 'Next moves' })
        .getByRole('button', { name: /^Play / })
        .first(),
    ).toBeVisible();
    await expect(current).not.toHaveAttribute('aria-busy', 'true');

    await settleCamera(page);

    const after = (await current.boundingBox())!;

    expect(Math.abs(after.x - before.x)).toBeLessThan(1);
    expect(Math.abs(after.y - before.y)).toBeLessThan(1);
    expect(await currentPath(page)).toBe('e2e4');
  } finally {
    release();
  }
});
