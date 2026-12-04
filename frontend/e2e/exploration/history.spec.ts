import { test, expect, boot } from '../fixtures';
import { boardMove } from '../support/board';
import { currentPath } from '../support/exploration';
import { engineOpener } from '../support/workspace';

for (const { width, theme } of [
  { width: 1280, theme: 'light' },
  { width: 320, theme: 'dark' },
] as const) {
  test.describe(`opening identity ${width} ${theme}`, () => {
    test.use({ viewport: { width, height: width === 320 ? 568 : 800 }, hasTouch: width === 320 });

    test('fits a long opening beside Help while keeping the current route scrollable', async ({
      page,
    }) => {
      await boot(page, { theme });

      for (const move of ['d2d4', 'd7d5', 'c1f4', 'c7c5', 'e2e4', 'd5e4']) {
        await boardMove(page, move, width === 320);
      }

      const title =
        "Queen's Pawn Game: Accelerated London System, Steinitz Countergambit, Morris Countergambit Accepted";
      const heading = page.locator('.gt-position-summary-title');

      await expect(heading).toHaveText(title);
      await expect(heading).toHaveAttribute(
        'title',
        new RegExp(title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
      );

      const help = page
        .locator('.gt-instrument-summary')
        .getByRole('button', { name: 'Open help' });
      await expect(help).toBeInViewport();
      const titleBox = (await heading.boundingBox())!;
      const helpBox = (await help.boundingBox())!;
      expect(titleBox.x + titleBox.width).toBeLessThanOrEqual(helpBox.x + 1);

      // The opening-name fixture now fits on a phone; extend it to exercise scrolling.
      for (const move of ['b1c3', 'g8f6', 'd4d5', 'e7e6']) {
        await boardMove(page, move, width === 320);
      }

      const line = page.locator('.gt-position-summary-line');
      const current = page.locator('#move-history button[aria-current="step"]');

      await expect(current).toHaveText('e6');

      await expect
        .poll(async () => {
          const move = (await current.boundingBox())!;
          const viewport = (await line.boundingBox())!;

          return (
            move.x >= viewport.x - 0.5 && move.x + move.width <= viewport.x + viewport.width + 0.5
          );
        })
        .toBe(true);

      await engineOpener(page).focus();
      await page.keyboard.press('Tab');
      await expect(page.getByRole('button', { name: 'Show theory' })).toBeFocused();

      await page.keyboard.press('Tab');
      const first = line.getByRole('button', { name: 'Go to 1. d4' });
      await expect(first).toBeFocused();
      await expect.poll(() => line.evaluate((node) => node.scrollLeft)).toBeLessThan(10);
      await page.keyboard.press('Enter');
      expect(await currentPath(page)).toBe('d2d4');

      await page.getByRole('button', { name: 'Start', exact: true }).click();
      expect(await currentPath(page)).toBe('');
    });
  });
}
