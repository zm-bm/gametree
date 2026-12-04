import { test, expect, boot } from '../fixtures';
import { boardMove } from '../support/board';
import { currentPath } from '../support/exploration';
import { mockEngine } from '../support/engine';
import { engineOpener } from '../support/workspace';

test.describe('compact instruments', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('scrolls unusually short instruments while retaining tree space and playable board bounds', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 380 });
    await mockEngine(page);
    await boot(page);

    const instruments = page.getByTestId('board-hud-region');
    const canvas = page.locator('svg.touch-none');

    await expect.poll(async () => (await canvas.boundingBox())!.height).toBeGreaterThan(0);
    expect(
      await instruments.evaluate((element) => element.scrollHeight > element.clientHeight),
    ).toBe(true);

    const board = page.locator('.cg-wrap');
    await board.scrollIntoViewIfNeeded();
    await boardMove(page, 'e2e4', true);
    const beforeScroll = (await board.boundingBox())!;
    await instruments.evaluate((element) => element.scrollTo({ top: 0, behavior: 'instant' }));
    await expect.poll(() => instruments.evaluate((element) => element.scrollTop)).toBe(0);
    expect(Math.abs((await board.boundingBox())!.y - beforeScroll.y)).toBeGreaterThan(
      beforeScroll.height / 8,
    );

    await boardMove(page, 'e7e5', true);
    await engineOpener(page).click();
    await expect(page.getByTestId('engine-header-score')).toBeVisible();
    await expect.poll(async () => (await canvas.boundingBox())!.height).toBeGreaterThan(0);

    await board.scrollIntoViewIfNeeded();
    await boardMove(page, 'g1f3', true);
  });
});

for (const touch of [false, true]) {
  test.describe(touch ? 'touch board and history' : 'mouse board and history', () => {
    test.use({
      viewport: touch ? { width: 390, height: 844 } : { width: 1280, height: 800 },
      hasTouch: touch,
    });

    test('plays castling after resizing and keeps a long history scrollable', async ({ page }) => {
      await boot(page);

      const line = [
        'e2e4',
        'e7e5',
        'g1f3',
        'b8c6',
        'f1b5',
        'a7a6',
        'b5a4',
        'g8f6',
        'e1g1',
        'f8e7',
        'f1e1',
        'b7b5',
        'a4b3',
        'd7d6',
        'c2c3',
        'e8g8',
        'h2h3',
        'c6b8',
        'd2d4',
        'b8d7',
        'b1d2',
        'c7c5',
        'd2f1',
        'd8c7',
        'f1g3',
        'c5c4',
      ];

      for (const [index, move] of line.entries()) {
        if (index === 8) {
          const board = page.locator('.cg-wrap');
          const previous = await board.boundingBox();
          await page.setViewportSize(
            touch ? { width: 844, height: 390 } : { width: 1024, height: 560 },
          );
          await expect.poll(() => board.boundingBox()).not.toEqual(previous);
        }

        await boardMove(page, move, touch);
      }

      await page.setViewportSize(
        touch ? { width: 390, height: 844 } : { width: 1280, height: 800 },
      );

      const history = page.locator('.gt-position-summary-line');

      await expect
        .poll(() =>
          history.evaluate((element) => {
            const selected = element
              .querySelector('[aria-current="step"]')!
              .getBoundingClientRect();
            const bounds = element.getBoundingClientRect();

            return selected.left >= bounds.left - 1 && selected.right <= bounds.right + 1;
          }),
        )
        .toBe(true);

      const geometry = await history.evaluate((element) => ({
        client: element.clientHeight,
        scroll: element.scrollHeight,
      }));

      expect(geometry.scroll).toBeLessThanOrEqual(geometry.client + 1);

      if (touch) {
        const beforeSwipe = await history.evaluate((element) => element.scrollLeft);
        const bounds = (await history.boundingBox())!;
        const input = await page.context().newCDPSession(page);
        const start = bounds.x + 15;
        const y = bounds.y + bounds.height / 2;

        await input.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [{ x: start, y }],
        });

        for (let step = 1; step <= 8; step++) {
          await input.send('Input.dispatchTouchEvent', {
            type: 'touchMove',
            touchPoints: [{ x: start + step * 18, y }],
          });
        }

        const swipeEnd = history.evaluate(
          (element) =>
            new Promise<void>((resolve) => {
              element.addEventListener('scrollend', () => resolve(), { once: true });
            }),
        );

        await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await swipeEnd;
        await expect
          .poll(() => history.evaluate((element) => element.scrollLeft))
          .toBeLessThan(beforeSwipe);
        await input.detach();
        expect(await currentPath(page)).toBe(line.join(','));
      }

      const beforeEarlier = await history.evaluate((element) => element.scrollLeft);

      await history.hover();
      await page.mouse.wheel(-10000, 0);
      await expect
        .poll(() => history.evaluate((element) => element.scrollLeft))
        .toBeLessThan(beforeEarlier);

      const beforeWheel = await history.evaluate((element) => element.scrollLeft);

      await history.hover();
      await page.mouse.wheel(10_000, 0);
      await expect
        .poll(() => history.evaluate((element) => element.scrollLeft))
        .toBeGreaterThan(beforeWheel);
      await expect(page.locator('.cg-wrap')).toHaveCount(1);
    });
  });
}

for (const width of [320, 1280]) {
  test.describe(`board interactions ${width}`, () => {
    test.use({ viewport: { width, height: width === 320 ? 568 : 800 }, hasTouch: width === 320 });

    test('offers usable promotion targets, traps focus, cancels safely, and promotes both colors', async ({
      page,
    }) => {
      await mockEngine(page);
      await boot(page, { theme: width === 320 ? 'light' : 'dark' });

      for (const move of ['a2a4', 'h7h5', 'a4a5', 'h5h4', 'a5a6', 'h4h3', 'a6b7', 'h3g2']) {
        await boardMove(page, move, width === 320);
      }

      const before = await currentPath(page);
      const bounds = (await page.locator('.cg-wrap').boundingBox())!;

      await engineOpener(page).click();

      const analysis = page.getByRole('complementary', { name: 'Engine', exact: true });

      await expect(analysis).toBeFocused();

      const begin = async () => {
        const square = (file: number, rank: number) => ({
          x: bounds.x + ((file + 0.5) * bounds.width) / 8,
          y: bounds.y + ((8 - rank + 0.5) * bounds.height) / 8,
        });

        const from = square(1, 7);
        const to = square(0, 8);

        if (width === 320) {
          await page.touchscreen.tap(from.x, from.y);
          await page.touchscreen.tap(to.x, to.y);
        } else {
          await page.mouse.click(from.x, from.y);
          await page.mouse.click(to.x, to.y);
        }

        await expect(page.getByRole('dialog', { name: 'Promote pawn' })).toBeVisible();
      };

      await begin();

      const choices = page.getByRole('button', { name: /^Promote to / });

      for (const choice of await choices.all()) {
        const box = (await choice.boundingBox())!;

        expect(box.width).toBeGreaterThanOrEqual(44);
        expect(box.height).toBeGreaterThanOrEqual(44);
      }

      await expect(choices.first()).toBeFocused();

      await page.keyboard.press('Shift+Tab');
      await expect(page.getByRole('button', { name: 'Cancel', exact: true })).toBeFocused();

      await page.keyboard.press('Tab');
      await expect(choices.first()).toBeFocused();

      await page.keyboard.press('Escape');
      expect(await currentPath(page)).toBe(before);
      await expect(analysis).toBeFocused();
      await expect(engineOpener(page)).toHaveAttribute('aria-pressed', 'true');
      expect(await page.locator('.cg-wrap').boundingBox()).toEqual(bounds);

      await begin();

      if (width === 320) {
        await page.getByRole('button', { name: 'Promote to knight' }).tap();
      } else {
        for (let index = 0; index < 3; index++) {
          await page.keyboard.press('Tab');
        }

        await expect(page.getByRole('button', { name: 'Promote to knight' })).toBeFocused();

        await page.keyboard.press('Space');
      }

      await expect.poll(() => currentPath(page)).toBe(`${before},b7a8n`);

      await boardMove(page, 'g2h1q', width === 320);
      await expect(page.getByRole('dialog')).toHaveCount(0);
      expect(await currentPath(page)).toBe(`${before},b7a8n,g2h1q`);
    });
  });
}
