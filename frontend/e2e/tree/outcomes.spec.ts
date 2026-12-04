import { test, expect, boot } from '../fixtures';
import { boardMove } from '../support/board';
import { mockEngine } from '../support/engine';
import { settleCamera } from '../support/tree';
import { chooseSource, moveOptions } from '../support/exploration';
import { engineOpener, openHelp } from '../support/workspace';

import type { Page } from '@playwright/test';
import type { OpeningTotals, SourceStats } from '../../src/features/exploration/types';

async function recordedResults(page: Page) {
  const outcomes = [
    ['e2e4', 40, 25, 35],
    ['d2d4', 35, 25, 40],
    ['g1f3', 50, 0, 50],
    ['c2c4', 0, 100, 0],
    ['g2g3', 42, 26, 32],
  ] as const;

  const stats = (white = 0, draws = 0, black = 0): SourceStats => ({
    white,
    draws,
    black,
    total: white + draws + black,
  });

  const moves = outcomes.map(([uci, white, draws, black]) => ({
    uci,
    otb: stats(white, draws, black),
    online: uci === 'g2g3' ? stats(620, 260, 120) : stats(white * 10, draws * 10, black * 10),
    total: 1100,
  }));

  await page.route('**/api/totals', (route) => {
    const play: string[] = route.request().postDataJSON().play;
    const response: OpeningTotals = {
      play,
      moves: play.length ? [] : moves,
      otb: play.length ? stats() : stats(167, 176, 157),
      online: play.length ? stats() : stats(1870, 1760, 1370),
    };

    return route.fulfill({ json: response });
  });
}

async function expectLegendFits(page: Page) {
  const legend = page.locator('.gt-tree-edge-key');
  await expect(legend).toBeInViewport();
  expect(await legend.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
  expect(
    await legend
      .locator('.gt-key-filters > span')
      .evaluateAll((elements) =>
        elements.every((element) => element.scrollWidth <= element.clientWidth),
      ),
  ).toBe(true);
}

for (const { viewport, theme, minimap } of [
  { viewport: { width: 1280, height: 800 }, theme: 'light', minimap: 'auto' },
  { viewport: { width: 390, height: 844 }, theme: 'dark', minimap: 'collapsed' },
] as const) {
  test.describe(`${viewport.width} ${theme}`, () => {
    test.use({ viewport, hasTouch: viewport.width < 900 });

    test('labels the win gap change and keeps the legend and real Help examples readable', async ({
      page,
    }) => {
      await recordedResults(page);
      await boot(page, { theme, minimap });
      await settleCamera(page);

      const legend = page.locator('.gt-tree-edge-key');

      await expect(legend).toHaveAccessibleName(/win gap change from the parent position/i);

      await expectLegendFits(page);
      await expect(legend).toHaveAccessibleName(/Width shows move frequency/);

      await expect(legend.locator('.gt-key-filters > span')).toHaveText(['≥0.5%', '≤5'], {
        useInnerText: true,
      });

      await openHelp(page);

      const dialog = page.getByRole('dialog', { name: 'Using Gametree' });
      const reader = page.locator('.gt-help-dialog-body');

      for (const name of ['Explore the tree', 'Next moves']) {
        const example = dialog.getByRole('figure', { name, exact: true });
        const screenshot = example.getByRole('img', { name: /\S/ });

        await screenshot.scrollIntoViewIfNeeded();
        await expect(screenshot).toBeInViewport();
        await expect
          .poll(() =>
            screenshot.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0),
          )
          .toBe(true);
        expect(await reader.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
          true,
        );

        const area = (await reader.boundingBox())!;
        const image = (await screenshot.boundingBox())!;

        expect(image.y).toBeGreaterThanOrEqual(area.y - 0.5);
        expect(image.y + image.height).toBeLessThanOrEqual(area.y + area.height + 0.5);
      }

      await expect(dialog.getByRole('figure', { name: 'Explore the tree' })).toContainText('50.4%');
      await expect(dialog.getByRole('region', { name: 'Next moves', exact: true })).toContainText(
        'White wins, draws, and Black wins',
      );
      await expect(dialog).toContainText('+6.6 percentage points');
    });
  });
}

test('switches between parent and equal wins for the selected source even when siblings are hidden', async ({
  page,
}) => {
  await recordedResults(page);
  await boot(page);
  await settleCamera(page);

  const edge = page.locator('[data-edge-target="e2e4"] [data-outcome]');
  // e4 has a +5 pp gap in both sources. The parents have +2 and +10 pp.
  await expect(edge).toHaveAttribute('stroke', /--gt-tree-balance-white/);
  expect(Number(await edge.getAttribute('data-outcome'))).toBeCloseTo(3);

  await chooseSource(page, 'online');
  await expect(edge).toHaveAttribute('stroke', /--gt-tree-balance-black/);
  expect(Number(await edge.getAttribute('data-outcome'))).toBeCloseTo(-5);
  const color = await edge.getAttribute('stroke');

  await moveOptions(page).click();
  const sibling = page.locator('[data-edge-target="g2g3"]');
  await expect(sibling).toBeAttached();
  await page.getByRole('spinbutton', { name: 'Maximum moves per position' }).fill('3');
  await expect(sibling).toHaveCount(0);
  await expect(edge).toHaveAttribute('stroke', color!);

  const baseline = page.getByRole('combobox', { name: 'Color vs.' });
  const legend = page.locator('.gt-tree-edge-key');
  const width = await edge.getAttribute('stroke-width');
  await baseline.focus();
  await baseline.press('ArrowDown');
  await expect(baseline).toHaveValue('equal');
  await expect(edge).toHaveAttribute('stroke', /--gt-tree-balance-white/);
  expect(Number(await edge.getAttribute('data-outcome'))).toBeCloseTo(5);
  await expect(edge).toHaveAttribute('stroke-width', width!);
  await expect(legend).toHaveAccessibleName(/gray means equal win rates/);
  await expect(legend.getByText('+15 White')).toBeVisible();
  await expectLegendFits(page);
  await baseline.press('ArrowUp');
  await expect(edge).toHaveAttribute('stroke', color!);
  await expect(legend.getByText('+8 White')).toBeVisible();
  await moveOptions(page).click();

  const row = page.getByRole('button', { name: /^Play e4,/ });

  expect(
    await row
      .locator('.gt-result-bar')
      .evaluate((element) =>
        [...element.children].map((child) => (child as HTMLElement).style.width),
      ),
  ).toEqual(['40%', '25%', '35%']);

  await boardMove(page, 'a2a3');
  await expect(page.locator('[data-edge-target="a2a3"] [data-outcome]')).toHaveCount(0);
});

test('the key follows committed filter values and omits inactive bounds without growing', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await boot(page);

  const key = page.locator('.gt-tree-edge-key');
  const hud = await page.getByTestId('board-hud-region').boundingBox();

  await moveOptions(page).click();

  const minimum = page.getByRole('spinbutton', { name: 'Minimum play rate percentage' });
  const limit = page.getByRole('spinbutton', { name: 'Maximum moves per position' });

  await minimum.fill('0');
  await expect(key.locator('.gt-key-filters')).toHaveText('≤5', { useInnerText: true });

  await limit.fill('0');
  await expect(key.locator('.gt-key-filters')).toHaveCount(0);

  await expectLegendFits(page);
  await minimum.fill('1.5');
  await expect(key.locator('.gt-key-filters')).toHaveText('≥1.5%', { useInnerText: true });

  await limit.fill('3.9');
  await expect(key.locator('.gt-key-filters > span')).toHaveText(['≥1.5%', '≤3'], {
    useInnerText: true,
  });
  await expect(key).toHaveAccessibleName(
    /Minimum move frequency 1.5 percent\. Maximum 3 moves per position/,
  );

  await minimum.fill('');
  await expect(key.locator('.gt-key-filters > span')).toHaveText(['≥1.5%', '≤3'], {
    useInnerText: true,
  });
  expect(await page.getByTestId('board-hud-region').boundingBox()).toEqual(hud);

  await chooseSource(page, 'online', true);

  for (const [width, height] of [
    [300, 844],
    [320, 568],
    [390, 844],
    [768, 1024],
    [560, 390],
    [574, 390],
    [844, 390],
    [1280, 800],
  ]) {
    await page.setViewportSize({ width, height });
    await settleCamera(page);

    await expectLegendFits(page);
    await expect(key.locator('.gt-key-filters > span')).toHaveText(['≥1.5%', '≤3'], {
      useInnerText: true,
    });
    expect(await key.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
    expect(
      await key
        .locator('.gt-key-filters > span')
        .evaluateAll((spans) => spans.every((span) => span.scrollWidth <= span.clientWidth)),
    ).toBe(true);

    const fields = await key.locator('.gt-key-filters > span').evaluateAll((spans) =>
      spans.map((span) => {
        const box = span.getBoundingClientRect();

        return { left: box.left, right: box.right };
      }),
    );

    expect(fields[1].left).toBeGreaterThanOrEqual(fields[0].right);
  }
});

test(`source context stays readable in narrow portrait and landscape views`, async ({ page }) => {
  await mockEngine(page);
  await boot(page);

  const legend = page.locator('.gt-tree-edge-key');
  const caption = page.locator('.gt-recorded-games-caption:visible');

  for (const source of ['otb', 'online'] as const) {
    await chooseSource(page, source);
    await expect(caption).toHaveText('10K games');
    await expect(legend).toHaveAccessibleName(
      new RegExp(source === 'otb' ? 'Tournament \\(OTB\\)' : 'Online'),
    );

    for (const width of [1280, 768, 667, 574, 568]) {
      await page.setViewportSize({ width, height: width === 768 ? 1024 : 390 });
      await settleCamera(page);

      expect(await legend.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
        true,
      );
      expect(
        await legend
          .locator('.gt-key-filters > span')
          .evaluateAll((spans) => spans.every((span) => span.scrollWidth <= span.clientWidth)),
      ).toBe(true);

      await expectLegendFits(page);
    }

    await engineOpener(page).click();
    await page.setViewportSize({ width: 560, height: 390 });
    await settleCamera(page);
    expect(await legend.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
      true,
    );

    await engineOpener(page).click();
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(page.getByTestId('app-workspace')).toHaveAttribute(
      'data-instrument-layout',
      'regular-sidebar',
    );
  }
});
