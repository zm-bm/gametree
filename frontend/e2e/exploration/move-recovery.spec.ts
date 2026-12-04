import { test, expect, boot } from '../fixtures';
import { boardMove } from '../support/board';
import { currentPath, showMoveResults } from '../support/exploration';
import { mockEngine } from '../support/engine';
import { settleCamera } from '../support/tree';
import { engineOpener, goToStart } from '../support/workspace';

for (const [index, viewport] of [
  { width: 1280, height: 800 },
  { width: 390, height: 844 },
  { width: 320, height: 568 },
].entries()) {
  const view = ['exploration', 'theory', 'engine', 'exploration'][index];

  test.describe(`${viewport.width} ${view}`, () => {
    test.use({ viewport, hasTouch: viewport.width < 900 });

    test('recovers inline with the selected route and board intact, including when the tree is unavailable', async ({
      page,
    }) => {
      await mockEngine(page);

      let attempts = 0;
      let release!: () => void;

      const pending = new Promise<void>((resolve) => {
        release = resolve;
      });

      await page.route('**/api/totals', async (route) => {
        const play: string[] = route.request().postDataJSON().play;

        if (play.join(',') !== 'a2a3') {
          return route.fallback();
        }

        attempts++;

        if (attempts === 1) {
          return route.fulfill({ status: 503, json: {} });
        }

        await pending;

        const zero = { white: 0, draws: 0, black: 0, total: 0 };

        return route.fulfill({ json: { play, otb: zero, online: zero, moves: [] } });
      });

      await boot(page, { theme: index % 2 ? 'dark' : 'light' });

      if (view === 'theory') {
        await page.getByRole('button', { name: 'Show theory', exact: true }).click();
      }

      if (view === 'engine') {
        await engineOpener(page).click();
      }

      await boardMove(page, 'a2a3', viewport.width < 900);

      if (view === 'engine') {
        await showMoveResults(page);
      }

      await expect(page.getByText('Could not load moves.', { exact: true })).toBeVisible();

      const retry = page.getByRole('button', { name: 'Retry loading next moves', exact: true });
      const board = (await page.locator('.cg-wrap').boundingBox())!;
      const list = (await page.locator('.gt-child-list').boundingBox())!;
      const button = (await retry.boundingBox())!;

      expect(button.y + button.height).toBeLessThanOrEqual(list.y + list.height + 0.5);

      if (view === 'theory') {
        await expect(page.locator('svg.touch-none')).not.toBeVisible();
      }

      await retry.click();
      await retry.press('Enter');
      await expect(retry).toHaveAttribute('aria-disabled', 'true');
      await expect(retry).toBeFocused();
      await expect(page.getByText('Retrying moves…', { exact: true })).toBeVisible();
      expect(attempts).toBe(2);
      expect(await currentPath(page)).toBe('a2a3');
      expect(await page.locator('.cg-wrap').boundingBox()).toEqual(board);

      release();
      await expect(
        page.getByRole('status').filter({ hasText: /^No recorded continuations/ }),
      ).toBeVisible();
      await expect(
        page.locator(viewport.width === 1280 ? '.gt-child-comparison h2' : '.gt-child-comparison'),
      ).toBeFocused();

      if (view === 'theory') {
        await expect(
          page.getByRole('complementary', { name: 'Theory', exact: true }),
        ).toBeVisible();
      }

      if (view === 'engine') {
        await expect(engineOpener(page)).toHaveAttribute('aria-pressed', 'true');
      }

      expect(await page.locator('.cg-wrap').boundingBox()).toEqual(board);

      await boardMove(page, 'e7e5', viewport.width < 900);
    });
  });
}

test('retains usable compact saved results after cache eviction and a failed refresh', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.clock.install();
  await boot(page);
  await boardMove(page, 'a2a3');
  await expect(page.getByRole('button', { name: /^Play e5,/ })).toBeVisible();

  await goToStart(page);
  await settleCamera(page);
  await page.clock.fastForward(61_000);

  const fail = async (route: import('@playwright/test').Route) =>
    route.fulfill({ status: 503, json: {} });

  await page.route('**/api/totals', fail);
  await boardMove(page, 'a2a3');
  await expect(page.getByText('Update failed; showing saved moves.')).toBeVisible();

  const row = page.getByRole('button', { name: /^Play e5,/ });

  await expect(row).toBeVisible();

  const list = (await page.locator('.gt-child-list').boundingBox())!;
  const box = (await row.boundingBox())!;

  expect(box.y + box.height).toBeLessThanOrEqual(list.y + list.height);

  await page.unroute('**/api/totals', fail);
  await page.getByRole('button', { name: 'Retry loading next moves' }).click();
  await expect(page.getByText('Update failed; showing saved moves.')).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Next moves' })).toBeFocused();

  await row.click();
  expect(await currentPath(page)).toBe('a2a3,e7e5');
});
