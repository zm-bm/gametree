import { interactionProfiles } from '../support/profiles';
import { test, expect, boot } from '../fixtures';
import { mockEngine } from '../support/engine';
import { settleCamera } from '../support/tree';
import { engineOpener } from '../support/workspace';

const sizes = [
  { width: 1280, height: 800, layout: 'regular-sidebar' },
  { width: 390, height: 844, layout: 'compact-top' },
  { width: 320, height: 568, layout: 'compact-top' },
  { width: 568, height: 320, layout: 'compact-sidebar' },
  { width: 667, height: 375, layout: 'compact-sidebar' },
  { width: 844, height: 390, layout: 'compact-sidebar' },
  { width: 768, height: 1024, layout: 'compact-top' },
];

for (const size of sizes) {
  test.describe(`responsive ${size.width}×${size.height}`, () => {
    test.use({ viewport: { width: size.width, height: size.height }, hasTouch: size.width < 900 });

    test('keeps the board, move list, and controls usable with analysis open or closed', async ({
      page,
    }) => {
      await mockEngine(page);
      await boot(page);
      await settleCamera(page);
      await expect(page.getByTestId('app-workspace')).toHaveAttribute(
        'data-instrument-layout',
        size.layout,
      );

      const board = page.locator('.cg-wrap');
      const boardBefore = await board.boundingBox();
      const engine = engineOpener(page);

      await expect(
        page.getByRole('navigation', { name: 'Move route from starting position' }),
      ).toBeVisible();

      for (const open of [false, true]) {
        if (open) {
          await engine.click();
          await expect(page.getByTestId('engine-header-score')).toHaveText('+0.40');
        }

        await expect(page.getByRole('region', { name: 'Next moves' })).toBeVisible();
        const list = (await page.locator('.gt-child-list').boundingBox())!;
        const row = (await page.getByRole('button', { name: /^Play e4,/ }).boundingBox())!;

        expect(row.height).toBeGreaterThanOrEqual(44);
        expect(row.y).toBeGreaterThanOrEqual(list.y - 0.5);
        expect(row.y + row.height).toBeLessThanOrEqual(list.y + list.height + 0.5);
        for (const selector of [
          '.gt-instrument-details',
          '.gt-child-comparison',
          '.gt-result-values',
        ]) {
          expect(
            await page
              .locator(selector)
              .evaluateAll((elements) =>
                elements.every((element) => element.scrollWidth <= element.clientWidth),
              ),
          ).toBe(true);
        }

        for (const name of [
          'Show theory',
          'Move options',
          'Open help',
          'Center current',
          'Zoom in',
          'Zoom out',
        ]) {
          const control = page.getByRole('button', { name, exact: true });
          await expect(control).toBeInViewport();
          expect(
            await control.evaluate((element) => {
              const bounds = element.getBoundingClientRect();
              return element.contains(
                document.elementFromPoint(
                  bounds.x + bounds.width / 2,
                  bounds.y + bounds.height / 2,
                ),
              );
            }),
          ).toBe(true);
        }

        const bounds = (await board.boundingBox())!;
        expect(bounds.width).toBeGreaterThan(0);
        expect(bounds.x).toBeGreaterThanOrEqual(0);
        expect(bounds.y).toBeGreaterThanOrEqual(0);
        expect(bounds.x + bounds.width).toBeLessThanOrEqual(size.width);
        expect(bounds.y + bounds.height).toBeLessThanOrEqual(size.height);
        expect(bounds).toEqual(boardBefore);
        expect(
          await page.evaluate(
            () =>
              document.documentElement.scrollWidth <= innerWidth &&
              document.documentElement.scrollHeight <= innerHeight,
          ),
        ).toBe(true);
      }
    });
  });
}

for (const { viewport, theme, layout } of interactionProfiles) {
  test.describe(`workspace journey ${viewport.width}×${viewport.height} ${theme}`, () => {
    test.use({ viewport, hasTouch: viewport.width < 900 });

    test('returns focus, fits Options, toggles the minimap, and opens Theory without moving the board', async ({
      page,
    }) => {
      const size = { ...viewport, layout };

      await mockEngine(page);
      await boot(page, { theme });
      await settleCamera(page);

      const instruments = page.getByTestId('board-hud-region');
      const board = page.locator('.cg-wrap');
      const before = (await instruments.boundingBox())!;
      const boardBefore = await board.boundingBox();

      const engine = engineOpener(page);

      await engine.click();
      await expect(page.getByTestId('engine-header-score')).toHaveText('+0.40');

      await page.keyboard.press('e');

      const options = page.getByRole('button', { name: 'Move options', exact: true });

      await options.click();
      await expect(page.locator('.gt-child-list')).not.toBeVisible();

      if (size.layout !== 'regular-sidebar') {
        const editor = (await page.locator('.gt-move-options-editor').boundingBox())!;

        for (const control of [
          page.getByRole('combobox', { name: 'Game source' }),
          page.getByRole('spinbutton', { name: 'Minimum play rate percentage' }),
          page.getByRole('spinbutton', { name: 'Maximum moves per position' }),
          page.getByRole('combobox', { name: 'Color vs.' }),
        ]) {
          const bounds = (await control.boundingBox())!;

          expect(bounds.height).toBeGreaterThanOrEqual(24);
          expect(bounds.x).toBeGreaterThanOrEqual(editor.x);
          expect(bounds.x + bounds.width).toBeLessThanOrEqual(editor.x + editor.width);
          expect(bounds.y).toBeGreaterThanOrEqual(editor.y);
          expect(bounds.y + bounds.height).toBeLessThanOrEqual(editor.y + editor.height);
          await control.click({ trial: true });
        }

        await expect(page.locator('#tree-filter-help')).toBeInViewport();
      }

      expect(await board.boundingBox()).toEqual(boardBefore);
      expect((await instruments.boundingBox())!.height).toBeCloseTo(before.height, 1);

      await options.click();

      const toggle = page.getByRole('button', { name: 'Exploration map', exact: true });
      const initiallyExpanded = (await toggle.getAttribute('aria-expanded')) === 'true';

      for (const expanded of [initiallyExpanded, true, false]) {
        if (((await toggle.getAttribute('aria-expanded')) === 'true') !== expanded) {
          await toggle.click();
        }

        await expect(toggle).toHaveAttribute('aria-expanded', String(expanded));

        if (expanded) {
          await expect(page.getByTestId('minimap-svg')).toBeVisible();
        } else {
          await expect(page.getByTestId('minimap-svg')).toHaveCount(0);
        }

        await settleCamera(page);

        const selected = page.locator('.gt-tree-node[data-current="true"]');

        const measured = await selected.evaluate((element) => {
          const group = element as SVGGElement;

          return {
            scale: group.getScreenCTM()!.a,
            height: group.querySelector('rect')!.getBoundingClientRect().height,
          };
        });

        expect(measured.scale).toBeCloseTo(1, 2);
        expect(measured.height).toBeGreaterThanOrEqual(43.9);
      }

      await page.getByRole('button', { name: 'Show theory' }).click();
      await expect(page.locator('.gt-workspace-tree')).toHaveAttribute(
        'data-hidden',
        String(size.width < 1200),
      );

      await expect(page.getByRole('button', { name: 'Close theory panel' })).toBeInViewport();

      await expect(page.getByRole('button', { name: 'Open help' })).toHaveCount(1);
      expect(await board.boundingBox()).toEqual(boardBefore);
    });
  });
}

test.describe('compact instruments', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('retains focused settings and paused analysis across profiles without remounting the board', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await mockEngine(page);
    await boot(page);
    await engineOpener(page).click();
    await page.getByRole('button', { name: 'Pause analysis', exact: true }).click();
    await page.getByRole('button', { name: 'Move options', exact: true }).click();

    const limit = page.getByRole('spinbutton', { name: 'Maximum moves per position' });

    await limit.fill('7');

    const board = await page.locator('.cg-wrap').elementHandle();

    for (const viewport of [
      { width: 844, height: 390 },
      { width: 390, height: 844 },
      { width: 799, height: 600 },
      { width: 800, height: 600 },
      { width: 800, height: 599 },
      { width: 799, height: 599 },
      { width: 559, height: 500 },
      { width: 560, height: 500 },
      { width: 1280, height: 800 },
    ]) {
      await limit.focus();
      await page.setViewportSize(viewport);
      await expect(limit).toBeFocused();
      await expect(limit).toHaveValue('7');
      await expect(page.getByRole('button', { name: 'Move options', exact: true })).toHaveAttribute(
        'aria-expanded',
        'true',
      );
      await expect(
        page.getByRole('button', { name: 'Resume analysis', exact: true }),
      ).toBeVisible();
    }

    await limit.fill('');
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(limit).toBeFocused();
    await expect(limit).toHaveValue('');
    expect(
      await board!.evaluate(
        (element) => element.isConnected && element === document.querySelector('.cg-wrap'),
      ),
    ).toBe(true);
  });
});
