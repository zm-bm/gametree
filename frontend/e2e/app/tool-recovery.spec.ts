// React's development error reporting emits pageerror even for a caught boundary.
// Use the base fixture for this intentional module-download failure only.
import { test, expect } from '@playwright/test';
import { boot } from '../fixtures';
import { mockEngine } from '../support/engine';
import { currentPath } from '../support/exploration';
import { openingTotals } from '../../src/test/openingFixtures';

for (const [tool, module] of [
  ['theory', 'theory/components/TheoryReader'],
  ['engine', 'engine/components/EngineView'],
]) {
  test(`a failed ${tool} download preserves exploration and can be dismissed`, async ({ page }) => {
    await page.route('**/api/totals', (route) =>
      route.fulfill({ json: openingTotals(route.request().postDataJSON().play) }),
    );
    await page.route(`**/src/features/${module}.tsx*`, (route) => route.abort('failed'));
    if (tool === 'theory') {
      await mockEngine(page);
    }
    await boot(page);
    await page.getByRole('button', { name: /^Play e4,/ }).click();

    const board = page.getByTestId('board-wrapper');
    const identity = await board.elementHandle();

    if (tool === 'theory') {
      await page.getByRole('button', { name: 'Show engine', exact: true }).click();
      await expect(page.getByTestId('engine-header-score')).toHaveText('-0.40');
    }
    const commands =
      tool === 'theory' ? await page.evaluate(() => [...window.engineCommands]) : null;
    await page.getByRole('button', { name: `Show ${tool}`, exact: true }).click();
    await expect(
      page.getByRole('status', { name: '' }).filter({ hasText: /unavailable/ }),
    ).toBeVisible();
    expect(await currentPath(page)).toBe('e2e4');
    expect(await board.evaluate((element, before) => element === before, identity)).toBe(true);

    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: `Show ${tool}`, exact: true })).toBeFocused();

    if (tool === 'theory') {
      await expect(page.getByRole('complementary', { name: 'Engine', exact: true })).toBeVisible();
      expect(await page.evaluate(() => window.engineCommands)).toEqual(commands);
      await page.getByRole('button', { name: 'Pause analysis' }).click();
      await expect(page.getByRole('button', { name: 'Resume analysis' })).toBeVisible();
    }

    await page.getByRole('button', { name: /^Play e5,/ }).click();
    expect(await currentPath(page)).toBe('e2e4,e7e5');
  });
}
