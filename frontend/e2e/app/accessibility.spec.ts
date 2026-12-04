import { test, expect, boot } from '../fixtures';
import { boardLastMove } from '../support/board';
import { currentPath } from '../support/exploration';
import { mockEngine } from '../support/engine';
import { settleCamera, treeTransform } from '../support/tree';
import { engineOpener } from '../support/workspace';

for (const width of [1280, 320]) {
  test.describe(`accessible exploration ${width}`, () => {
    test.use({ viewport: { width, height: width === 320 ? 568 : 800 } });

    test('plays a recorded move through the normal tab order', async ({ page }) => {
      await boot(page);
      await page.getByRole('button', { name: 'Show theory', exact: true }).focus();
      await page.keyboard.press('Tab');
      await expect(page.getByRole('button', { name: 'Move options' })).toBeFocused();

      await page.keyboard.press('Tab');
      await expect(page.getByRole('button', { name: /^Play e4,/ })).toBeFocused();
      await page.keyboard.press('Enter');

      expect(await currentPath(page)).toBe('e2e4');
      await expect.poll(() => boardLastMove(page)).toEqual(['e2', 'e4']);
    });

    test('keeps rare-move labels separate and restores focus after selection', async ({ page }) => {
      await boot(page);

      const rare = page.getByRole('button', { name: /^Play a3,/ });

      await rare.scrollIntoViewIfNeeded();
      await expect(rare).toHaveAccessibleName(
        width === 320 ? /^Play a3, <1% frequency, 1 game;/ : /^Play a3, <0.1% frequency, 1 game;/,
      );
      await expect(rare.locator('small')).toHaveText('1 game');

      const pieces = await rare
        .locator('.gt-child-move, .gt-child-frequency')
        .evaluateAll((elements) => elements.map((e) => e.getBoundingClientRect().toJSON()));

      expect(pieces[0].right).toBeLessThanOrEqual(pieces[1].left);

      await rare.focus();
      await page.keyboard.press('Enter');
      expect(await currentPath(page)).toBe('a2a3');
      await expect(
        width === 320
          ? page.getByRole('region', { name: 'Next moves', exact: true })
          : page.getByRole('heading', { name: 'Next moves', exact: true }),
      ).toBeFocused();
    });
  });
}

test('engine output replacement and line shrinking keep arrow keys inside preview navigation', async ({
  page,
}) => {
  await mockEngine(page);
  await boot(page);
  await engineOpener(page).click();
  await page.locator('.gt-engine-pv-token').first().focus();
  await page.keyboard.press('ArrowRight');
  await page.evaluate(() =>
    window.emitEngineLine('info depth 22 score cp 25 pv d2d4 d7d5 c2c4 e7e6'),
  );

  const line = page.getByRole('group', { name: 'Suggested line previews' });

  await expect(line).toBeFocused();
  await expect.poll(() => boardLastMove(page)).toEqual([]);

  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('button', { name: 'Preview 1. d4', exact: true })).toBeFocused();
  expect(await currentPath(page)).toBe('');

  await page.keyboard.press('End');
  await page.evaluate(() => window.emitEngineLine('info depth 23 score cp 25 pv d2d4'));
  await expect(line).toBeFocused();

  await page.keyboard.press('ArrowRight');
  expect(await currentPath(page)).toBe('');
});

test('shows checkmate without searching and starts analysis after navigating back', async ({
  page,
}) => {
  await mockEngine(page, { line: 'info depth 21 score cp 40 pv d8h4' });
  await boot(page);

  for (const san of ['f3', 'e5', 'g4', 'Qh4#']) {
    await page.getByRole('button', { name: new RegExp(`^Play ${san},`) }).click();
  }

  await engineOpener(page).click();
  await expect(page.locator('.gt-engine-pane').getByRole('status')).toHaveText(
    'Checkmate · Black wins',
  );
  await expect(page.getByTestId('engine-eval-bar')).toHaveAccessibleName('Checkmate · Black wins');
  await expect(page.getByRole('button', { name: /^(Pause|Resume) analysis$/ })).toHaveCount(0);
  expect(await page.evaluate(() => window.engineCommands)).toEqual([]);

  await page.getByRole('button', { name: 'Previous move', exact: true }).click();
  await expect(page.getByTestId('engine-header-score')).toHaveText('-0.40');
  expect(
    await page.evaluate(() => window.engineCommands.some((command) => command.startsWith('go '))),
  ).toBe(true);
});

test('reduced motion keeps camera framing immediate', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await boot(page, { minimap: 'expanded' });
  await settleCamera(page);

  const centered = await treeTransform(page);
  await page.getByTestId('minimap-svg').focus();
  await page.keyboard.press('ArrowRight');
  expect(await treeTransform(page)).not.toBe(centered);

  await page.getByRole('button', { name: 'Center current', exact: true }).click();
  const after = await treeTransform(page);
  expect(after).toBe(centered);

  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
  expect(await treeTransform(page)).toBe(after);
});

test('short effective viewports retain usable camera controls', async ({ page }) => {
  await boot(page);
  await page.setViewportSize({ width: 320, height: 200 });
  await settleCamera(page);

  const canvas = (await page.locator('svg.touch-none').boundingBox())!;

  for (const name of ['Center current', 'Zoom in', 'Zoom out']) {
    const control = page.getByRole('button', { name, exact: true });
    const rect = (await control.boundingBox())!;

    expect(rect.y).toBeGreaterThanOrEqual(canvas.y);
    expect(rect.y + rect.height).toBeLessThanOrEqual(canvas.y + canvas.height);

    expect(
      await control.evaluate((e) => {
        const r = e.getBoundingClientRect();

        return e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
      }),
    ).toBe(true);

    await control.click();
  }
});

test('Theory retry keeps keyboard focus in the reader', async ({ page }) => {
  let fail = true;

  await page.route('https://en.wikibooks.org/**', (route) =>
    fail
      ? route.fulfill({
          status: 503,
          headers: { 'Access-Control-Allow-Origin': '*' },
          body: 'Unavailable',
        })
      : route.fallback(),
  );

  await boot(page);
  await page.getByRole('button', { name: 'Show theory', exact: true }).click();

  const retry = page.getByRole('button', { name: 'Retry note' });

  await retry.focus();
  fail = false;
  await page.keyboard.press('Enter');
  await expect(page.getByRole('region', { name: 'Opening note' })).toBeFocused();
  await expect(page.getByTestId('theory-snippets')).toBeVisible();
});
