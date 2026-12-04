import { test, expect, boot } from '../fixtures';
import { mockEngine } from '../support/engine';

for (const touch of [false, true]) {
  test.describe(`position control states ${touch ? 'touch' : 'mouse'}`, () => {
    test.use({
      viewport: touch ? { width: 390, height: 844 } : { width: 1280, height: 800 },
      hasTouch: touch,
    });

    test('toggles tool and Options state with pointer input and restores keyboard focus', async ({
      page,
    }) => {
      await mockEngine(page);
      await boot(page);

      for (const [selector, attribute] of [
        ['#workspace-tool-engine', 'aria-pressed'],
        ['#workspace-tool-theory', 'aria-pressed'],
        ['#workspace-move-options', 'aria-expanded'],
      ] as const) {
        const button = page.locator(selector);

        if (touch) {
          await button.tap();
        } else {
          await button.click();
        }

        await expect(button).toHaveAttribute(attribute, 'true');

        if (touch) {
          await button.tap();
        } else {
          await button.click();
        }

        await expect(button).toHaveAttribute(attribute, 'false');
        await expect(button).toBeFocused();
      }

      const options = page.getByRole('button', { name: 'Move options' });

      await options.focus();
      await options.press('Enter');
      await expect(page.getByRole('combobox', { name: 'Game source' })).toBeFocused();

      await page.keyboard.press('Escape');
      await expect(options).toBeFocused();
      await expect(options).toHaveAttribute('aria-expanded', 'false');
    });
  });
}

for (const viewport of [
  { width: 1280, height: 800 },
  { width: 320, height: 568 },
]) {
  test(`independent tools preserve analysis, focus and board identity at ${viewport.width}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await mockEngine(page);
    await boot(page);
    const board = await page.locator('.cg-wrap').elementHandle();
    const engine = page.getByRole('complementary', { name: 'Engine', exact: true });
    const theory = page.getByRole('complementary', { name: 'Theory', exact: true });
    const engineButton = page.locator('#workspace-tool-engine');
    const theoryButton = page.locator('#workspace-tool-theory');

    await page.keyboard.press('e');
    await expect(page.getByTestId('engine-header-score')).toHaveText('+0.40');
    await expect(engine).toBeFocused();
    const runningCommands = await page.evaluate(() => [...window.engineCommands]);

    await page.keyboard.press('t');
    await expect
      .poll(() => theory.evaluate((el) => el.contains(document.activeElement)))
      .toBe(true);
    await expect(engine).toBeVisible();
    await expect(engineButton).toHaveAttribute('aria-pressed', 'true');
    await expect(theoryButton).toHaveAttribute('aria-pressed', 'true');
    expect(await page.evaluate(() => window.engineCommands)).toEqual(runningCommands);

    await page.getByRole('button', { name: 'Pause analysis', exact: true }).click();
    const pausedCommands = await page.evaluate(() => [...window.engineCommands]);
    await page.getByRole('button', { name: 'Close theory panel' }).click();
    await expect(theoryButton).toBeFocused();
    await page.keyboard.press('t');
    await expect
      .poll(() => theory.evaluate((el) => el.contains(document.activeElement)))
      .toBe(true);
    await expect(page.getByRole('button', { name: 'Resume analysis', exact: true })).toBeVisible();

    if (viewport.width === 320) {
      await page.setViewportSize({ width: 844, height: 390 });
      await expect
        .poll(() => theory.evaluate((el) => el.contains(document.activeElement)))
        .toBe(true);
      await expect(page.getByRole('button', { name: 'Close theory panel' })).toBeInViewport();
      await expect(
        page.getByRole('button', { name: 'Resume analysis', exact: true }),
      ).toBeInViewport();
      expect(await theory.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      const reader = theory.locator('.gt-position-theory-scroll');
      await expect(reader).toBeVisible();
      await reader.evaluate((el) => {
        el.scrollTop = el.scrollHeight;
      });
      expect(await reader.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    }

    expect(await page.evaluate(() => window.engineCommands)).toEqual(pausedCommands);
    expect(
      await board!.evaluate((el) => el.isConnected && el === document.querySelector('.cg-wrap')),
    ).toBe(true);

    await page.keyboard.press('Escape');
    await expect(theory).toHaveCount(0);
    await expect(theoryButton).toBeFocused();
    await expect(engine).toBeVisible();

    await page.keyboard.press('t');
    await engine.focus();
    await page.keyboard.press('Escape');
    await expect(engine).toHaveCount(0);
    await expect(engineButton).toBeFocused();
    await expect(theory).toBeVisible();

    await page.keyboard.press('t');
    await expect(theory).toHaveCount(0);
    await expect(theoryButton).toBeFocused();
  });
}
