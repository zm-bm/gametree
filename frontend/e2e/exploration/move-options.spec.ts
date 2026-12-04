import { test, expect, boot } from '../fixtures';
import { boardLastMove, boardMove } from '../support/board';
import { currentPath, chooseSource, moveOptions, showMoveResults } from '../support/exploration';
import { mockEngine } from '../support/engine';
import { settleCamera } from '../support/tree';
import { engineOpener, goToStart } from '../support/workspace';

test.describe('compact instruments', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('owns options focus, source selection, and Escape layers without extra opening requests', async ({
    page,
  }) => {
    const requests: string[] = [];

    page.on('request', (request) => {
      if (request.url().endsWith('/api/totals')) {
        requests.push(request.postData()!);
      }
    });

    await mockEngine(page);
    await boot(page);
    await settleCamera(page);
    await expect(page.locator('.gt-tree-node[data-id="e2e4,e7e5"]')).toBeAttached();

    const count = requests.length;
    const analysis = engineOpener(page);
    const options = page.getByRole('button', { name: 'Move options', exact: true });

    await analysis.click();
    await expect(page.getByTestId('engine-header-score')).toBeVisible();
    await expect(options).toBeVisible();

    await options.click();
    await expect(options).toBeFocused();
    await expect(analysis).toHaveAttribute('aria-pressed', 'true');
    expect(await page.evaluate(() => window.engineCommands.at(-1))).not.toBe('stop');
    expect(requests.length).toBe(count);

    const source = page.getByRole('combobox', { name: 'Game source' });

    await source.focus();
    await source.press('ArrowDown');
    await expect(source).toHaveValue('online');
    await expect(source).toBeFocused();
    await source.selectOption('otb');
    await expect(source).toHaveValue('otb');
    await source.selectOption('online');
    expect(requests.length).toBe(count);
    await expect(options).toHaveText('Options');
    expect(await currentPath(page)).toBe('');

    await page.keyboard.press('Escape');
    await expect(options).toBeFocused();

    await options.press('Enter');
    await expect(source).toBeFocused();
    await expect(source).toHaveValue('online');

    await options.click();
    await page.locator('.gt-tree-node[data-id="e2e4"]').hover();
    await expect.poll(() => boardLastMove(page)).toEqual(['e2', 'e4']);

    await page.keyboard.press('Escape');
    await expect.poll(() => boardLastMove(page)).toEqual([]);

    await analysis.hover();
    await expect(page.getByRole('complementary', { name: 'Engine', exact: true })).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(analysis).toBeFocused();
  });

  test('resets cached lists and source changes, preserves analysis-toggle scrolling, and safely edits numeric drafts', async ({
    page,
  }) => {
    await mockEngine(page);
    await boot(page);
    await settleCamera(page);
    await expect(page.locator('.gt-tree-node[data-id="e2e4,e7e5"]')).toBeAttached();

    const list = page.locator('.gt-child-list');

    await list.evaluate((element) => {
      element.scrollTop = element.scrollHeight;
    });

    expect(await list.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);

    await boardMove(page, 'e2e4', true);
    await expect(page.getByRole('button', { name: /^Play e5,/ })).toBeVisible();
    expect(await list.evaluate((element) => element.scrollTop)).toBe(0);

    await goToStart(page);

    const rows = page.locator('.gt-child-row');

    await page.getByRole('button', { name: 'Move options', exact: true }).click();

    const maximum = page.getByRole('spinbutton', { name: 'Maximum moves per position' });
    const minimum = page.getByRole('spinbutton', { name: 'Minimum play rate percentage' });

    await maximum.fill('');
    await expect(maximum).toHaveValue('');

    await minimum.fill('');
    await expect(minimum).toHaveValue('');
    await expect(maximum).toHaveValue('5');

    await page.getByRole('button', { name: 'Move options', exact: true }).click();
    await expect(rows).toHaveCount(20);

    await page.getByRole('button', { name: 'Move options', exact: true }).click();
    await expect(maximum).toHaveValue('5');
    await expect(minimum).toHaveValue('0.5');

    await maximum.fill('0');
    await minimum.fill('0');
    await page.getByRole('button', { name: 'Move options', exact: true }).click();
    await expect(rows).toHaveCount(20);

    await list.evaluate((element) => {
      element.scrollTop = element.scrollHeight;
    });

    await chooseSource(page, 'online');
    expect(await list.evaluate((element) => element.scrollTop)).toBe(0);

    await list.evaluate((element) => {
      element.scrollTop = element.scrollHeight;
    });

    const browsed = await list.evaluate((element) => element.scrollTop);

    await engineOpener(page).click();
    await engineOpener(page).click();
    expect(await list.evaluate((element) => element.scrollTop)).toBe(browsed);

    await engineOpener(page).click();
    await boardMove(page, 'e2e4', true);
    await engineOpener(page).click();
    await expect(page.getByRole('button', { name: /^Play e5,/ })).toBeVisible();
    expect(await list.evaluate((element) => element.scrollTop)).toBe(0);
    expect(await currentPath(page)).toBe('e2e4');
  });
});

for (const [index, viewport] of [
  { width: 1280, height: 800 },
  { width: 320, height: 568 },
].entries()) {
  test.describe(`${viewport.width}`, () => {
    test.use({ viewport, hasTouch: viewport.width < 900 });

    test('lists all recorded moves and reveals a filtered-out selection without changing tree settings', async ({
      page,
    }) => {
      await boot(page);

      const list = page.locator('.gt-child-list');
      const rows = page.locator('.gt-child-row');
      const rareNode = page.locator('.gt-tree-node[data-id="a2a3"]');

      await expect(rows).toHaveCount(20);
      await expect(rareNode).toHaveCount(0);

      const originalRows = await rows.evaluateAll((elements) =>
        elements.map((element) => element.getAttribute('aria-label')),
      );

      await list.evaluate((element) => {
        element.scrollTop = element.scrollHeight;
      });

      const scroll = await list.evaluate((element) => element.scrollTop);

      expect(scroll).toBeGreaterThan(0);

      await moveOptions(page).click();
      await expect(page.getByRole('group', { name: 'Tree filters', exact: true })).toBeVisible();

      await page.getByRole('spinbutton', { name: 'Maximum moves per position' }).fill('1');
      await page.getByRole('spinbutton', { name: 'Minimum play rate percentage' }).fill('20');
      await showMoveResults(page);
      expect(
        await rows.evaluateAll((elements) =>
          elements.map((element) => element.getAttribute('aria-label')),
        ),
      ).toEqual(originalRows);
      expect(await list.evaluate((element) => element.scrollTop)).toBe(scroll);
      await expect(page.locator('.gt-tree-node[data-id="d2d4"]')).toHaveCount(0);

      const rareMove = page.getByRole('button', { name: /^Play a3,/ });

      if (viewport.width < 900) {
        await rareMove.tap();
      } else {
        await rareMove.click();
      }

      await expect.poll(() => currentPath(page)).toBe('a2a3');
      await expect(rareNode).toHaveAttribute('aria-current', 'step');

      await settleCamera(page);

      const canvas = (await page.locator('svg.touch-none').boundingBox())!;
      const node = (await rareNode.locator(':scope > rect').nth(1).boundingBox())!;

      expect(node.x).toBeGreaterThanOrEqual(canvas.x);
      expect(node.x + node.width).toBeLessThanOrEqual(canvas.x + canvas.width);
      expect(node.y).toBeGreaterThanOrEqual(canvas.y);
      expect(node.y + node.height).toBeLessThanOrEqual(canvas.y + canvas.height);
      expect(await list.evaluate((element) => element.scrollTop)).toBe(0);

      await moveOptions(page).click();
      await expect(
        page.getByRole('spinbutton', { name: 'Maximum moves per position' }),
      ).toHaveValue('1');
      await expect(
        page.getByRole('spinbutton', { name: 'Minimum play rate percentage' }),
      ).toHaveValue('20');
    });

    test('opens move options with intentional focus and stable board/map space', async ({
      page,
    }) => {
      await mockEngine(page);
      await boot(page, {
        theme: index % 2 ? 'dark' : 'light',
        minimap: index % 3 === 0 ? 'expanded' : index % 3 === 1 ? 'collapsed' : 'auto',
      });

      if (viewport.width === 320) {
        await engineOpener(page).tap();
      }

      await settleCamera(page);

      const board = (await page.locator('.cg-wrap').boundingBox())!;
      const canvas = (await page.locator('svg.touch-none').boundingBox())!;
      const toggle = moveOptions(page);
      const hidden = toggle;
      const originalFrequency = await page
        .locator('.gt-child-row')
        .first()
        .getAttribute('aria-label');

      if (viewport.width < 900) {
        await hidden.tap();
      } else {
        await hidden.click();
      }

      const minimum = page.getByRole('spinbutton', { name: 'Minimum play rate percentage' });
      const maximum = page.getByRole('spinbutton', { name: 'Maximum moves per position' });

      await expect(toggle).toBeFocused();
      await expect(minimum).not.toBeFocused();
      await expect(minimum).toHaveValue('0.5');
      await expect(maximum).toHaveValue('5');
      await expect(page.locator('.gt-child-list')).not.toBeVisible();
      expect(await page.locator('.cg-wrap').boundingBox()).toEqual(board);
      expect(await page.locator('svg.touch-none').boundingBox()).toEqual(canvas);

      await minimum.focus();
      await minimum.press('ArrowUp');
      await expect(minimum).toHaveValue('1');
      await expect(page.locator('.gt-tree-edge-key')).toHaveAccessibleName(
        /Minimum move frequency 1 percent/,
      );
      await minimum.press('Escape');
      await expect(toggle).toBeFocused();
      await expect(minimum).toHaveCount(0);

      await hidden.focus();
      await hidden.press('Enter');
      await expect(page.getByRole('combobox', { name: 'Game source' })).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(minimum).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(maximum).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(page.getByRole('combobox', { name: 'Color vs.' })).toBeFocused();

      await minimum.fill('0');
      await maximum.fill('0');
      await expect(maximum).toBeFocused();
      expect(await page.locator('.gt-child-row').first().getAttribute('aria-label')).toBe(
        originalFrequency,
      );
      expect(await currentPath(page)).toBe('');

      await maximum.press('Escape');
      await expect(toggle).toBeFocused();
      expect(await page.locator('.cg-wrap').boundingBox()).toEqual(board);
      expect(await page.locator('svg.touch-none').boundingBox()).toEqual(canvas);

      await boardMove(page, 'e2e4', viewport.width < 900);
    });
  });
}
