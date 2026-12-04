import { test, expect, boot } from '../fixtures';
import { currentPath } from '../support/exploration';
import { mockEngine } from '../support/engine';
import { settleCamera, treeTransform } from '../support/tree';
import { engineOpener, openHelp, helpOpener } from '../support/workspace';

test.describe('compact instruments', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('preserves opener focus, paused analysis, options and the board through resizing, Theory and Help', async ({
    page,
  }) => {
    await mockEngine(page);
    await boot(page);
    await settleCamera(page);

    const board = await page.locator('.cg-wrap').elementHandle();
    const analysis = engineOpener(page);

    await analysis.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('complementary', { name: 'Engine', exact: true })).toBeFocused();

    await page.getByRole('button', { name: 'Pause analysis', exact: true }).click();
    await analysis.focus();
    await page.setViewportSize({ width: 1199, height: 800 });
    await expect(analysis).toBeFocused();
    await expect(page.getByRole('button', { name: 'Resume analysis', exact: true })).toBeVisible();

    await page.setViewportSize({ width: 1200, height: 800 });
    await page.getByRole('button', { name: 'Show theory', exact: true }).click();
    await expect(page.locator('.gt-workspace-tree')).toHaveAttribute('data-hidden', 'false');

    await page.setViewportSize({ width: 1199, height: 800 });
    await expect(page.locator('.gt-workspace-tree')).toHaveAttribute('data-hidden', 'true');

    await page.getByRole('button', { name: 'Close theory panel' }).click();
    await page.setViewportSize({ width: 390, height: 844 });

    const options = page.getByRole('button', { name: 'Move options', exact: true });

    await options.click();
    await options.press('Escape');
    await expect(options).toBeFocused();

    await options.click();
    await expect(page.getByRole('button', { name: 'Resume analysis', exact: true })).toBeVisible();

    const commands = await page.evaluate(
      () => window.engineCommands.filter((command) => command.startsWith('go ')).length,
    );

    await openHelp(page);
    await expect(page.locator('.gt-options-toggle')).toHaveAttribute('aria-expanded', 'true');

    await page.getByRole('button', { name: 'Done' }).click();
    await expect(page.getByRole('button', { name: 'Resume analysis', exact: true })).toBeVisible();
    expect(
      await page.evaluate(
        () => window.engineCommands.filter((command) => command.startsWith('go ')).length,
      ),
    ).toBe(commands);
    await expect(options).toHaveAttribute('aria-expanded', 'true');
    expect(
      await board!.evaluate(
        (element) => element.isConnected && element === document.querySelector('.cg-wrap'),
      ),
    ).toBe(true);
  });
});

test('Help restores position heading focus after Theory docks during the dialog', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1199, height: 800 });
  await boot(page);
  await page.getByRole('button', { name: 'Show theory' }).click();
  const workspace = page.locator('[data-theory-docked]');
  await expect(workspace).toHaveAttribute('data-theory-docked', 'false');
  await openHelp(page);
  await page.setViewportSize({ width: 1200, height: 800 });
  await expect(workspace).toHaveAttribute('data-theory-docked', 'true');
  await expect(page.getByRole('button', { name: 'Close help' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(
    page.locator('.gt-instrument-summary').getByRole('button', { name: 'Open help' }),
  ).toBeFocused();
  await expect(page.getByRole('button', { name: 'Close theory panel' })).toBeVisible();
});

test('Help opens only on request without data, fits each layout, and isolates keyboard input', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.route('**/api/totals', (route) => route.fulfill({ status: 503, json: {} }));
  await page.goto('/');
  await expect(helpOpener(page)).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await openHelp(page);

  const dialog = page.getByRole('dialog', { name: 'Using Gametree' });
  await expect(dialog).toBeVisible();
  await expect(page.locator('#root')).toHaveAttribute('inert');
  await page.keyboard.press('e');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.gt-engine-pane')).toHaveCount(0);
  expect(await currentPath(page)).toBe('');

  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 320, height: 568 },
    { width: 844, height: 390 },
  ]) {
    await page.setViewportSize(viewport);
    const rect = (await dialog.boundingBox())!;
    expect(rect.x).toBeGreaterThanOrEqual(0);
    expect(rect.y).toBeGreaterThanOrEqual(0);
    expect(rect.x + rect.width).toBeLessThanOrEqual(viewport.width);
    expect(rect.y + rect.height).toBeLessThanOrEqual(viewport.height);
    await expect(page.getByRole('button', { name: 'Done' })).toBeInViewport();
    await expect(page.getByRole('button', { name: 'Close help' })).toBeInViewport();
  }

  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(helpOpener(page)).toBeFocused();
  expect(page.workers()).toHaveLength(0);

  await page.reload();
  await expect(page.getByTestId('app-workspace')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('Help preserves both tools, paused analysis, and the manual camera', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await mockEngine(page);
  await boot(page, { minimap: 'expanded' });
  await engineOpener(page).click();
  await expect(page.getByTestId('engine-header-score')).toBeVisible();
  await page.getByRole('button', { name: 'Pause analysis', exact: true }).click();
  await page.getByRole('button', { name: 'Show theory', exact: true }).click();
  await settleCamera(page);

  const canvas = (await page.locator('svg.touch-none').boundingBox())!;
  await page.mouse.move(canvas.x + canvas.width - 30, canvas.y + 40);
  await page.mouse.down();
  await page.mouse.move(canvas.x + canvas.width - 90, canvas.y + 70, { steps: 8 });
  await page.mouse.up();
  const before = await treeTransform(page);
  const selected = await currentPath(page);
  const commands = await page.evaluate(() => [...window.engineCommands]);

  await openHelp(page);
  await expect(page.getByRole('dialog', { name: 'Using Gametree' })).toBeVisible();
  expect(await treeTransform(page)).toBe(before);
  await page.keyboard.press('Escape');

  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(helpOpener(page)).toBeFocused();
  await expect.poll(() => treeTransform(page)).toBe(before);
  expect(await currentPath(page)).toBe(selected);
  expect(await page.evaluate(() => localStorage.getItem('gtMinimapCollapsed'))).toBe('0');
  await expect(page.locator('#workspace-tool-engine')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#workspace-tool-theory')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Resume analysis', exact: true })).toBeVisible();
  expect(await page.evaluate(() => window.engineCommands)).toEqual(commands);
});

test('navigation tracks horizontally while Help scrolls and traps focus without moving the tree', async ({
  page,
}) => {
  await boot(page);

  const canvas = page.locator('svg.touch-none');

  for (const key of [
    'ArrowRight',
    'ArrowRight',
    'ArrowRight',
    'ArrowLeft',
    'ArrowDown',
    'ArrowUp',
  ]) {
    await page.keyboard.press(key);
    await settleCamera(page);

    const box = (await canvas.boundingBox())!;
    const selected = (await page.locator('.gt-tree-node[data-current="true"]').boundingBox())!;

    expect((selected.x + selected.width / 2 - box.x - 12) / (box.width - 24)).toBeCloseTo(1 / 3, 1);
  }

  await page.setViewportSize({ width: 320, height: 568 });
  await settleCamera(page);

  const before = await treeTransform(page);

  await openHelp(page);
  await expect(page.getByRole('button', { name: 'Close help' })).toBeFocused();

  await page.keyboard.press('Shift+Tab');
  await expect(page.getByRole('button', { name: 'Done', exact: true })).toBeFocused();

  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Close help' })).toBeFocused();

  const reader = page.locator('.gt-help-dialog-body');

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

  await page.keyboard.press('Escape');
  await expect(helpOpener(page)).toBeFocused();
});
