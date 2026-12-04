import { test, expect, boot } from '../fixtures';
import { boardMove } from '../support/board';
import { currentPath, chooseSource, moveOptions, showMoveResults } from '../support/exploration';
import { mockEngine } from '../support/engine';
import { settleCamera, treeTransform, treeControlBounds } from '../support/tree';
import { engineOpener } from '../support/workspace';

import type { Page, Route } from '@playwright/test';
import type { OpeningTotals } from '../../src/features/exploration/types';

const stats = (total: number) => ({
  total,
  white: Math.floor(total * 0.4),
  black: Math.floor(total * 0.3),
  draws: total - Math.floor(total * 0.4) - Math.floor(total * 0.3),
});

function totals(play: string[]): OpeningTotals {
  const moves =
    play.length === 0
      ? ['e2e4', 'd2d4', 'g1f3', 'c2c4', 'g2g3', 'b2b3'].map((uci, index) => ({
          uci,
          otb: stats([500, 300, 100, 50, 25, 20][index]),
          online: stats(100),
          total: 200,
        }))
      : play.join(',') === 'd2d4'
        ? [{ uci: 'd7d5', otb: stats(1), online: stats(200), total: 201 }]
        : [];

  return { play, otb: stats(1000), online: stats(1000), moves };
}

async function fixture(
  page: Page,
  intercept?: (route: Route, play: string[]) => Promise<void> | void,
) {
  const requests: string[] = [];

  await page.route('**/api/totals', async (route) => {
    const play: string[] = route.request().postDataJSON().play;

    requests.push(play.join(','));

    if (intercept) {
      await intercept(route, play);
    } else {
      await route.fulfill({ json: totals(play) });
    }
  });

  return requests;
}

const treeNode = (page: Page, id: string) => page.locator(`.gt-tree-node[data-id="${id}"]`);

for (const [index, { viewport, theme }] of (
  [
    { viewport: { width: 1280, height: 800 }, theme: 'light' },
    { viewport: { width: 390, height: 844 }, theme: 'dark' },
  ] as const
).entries()) {
  test.describe(`${viewport.width} ${theme}`, () => {
    test.use({ viewport, hasTouch: viewport.width < 900 });

    test('keeps tip marks readable, inside shared targets, and separate from legal moves', async ({
      page,
    }) => {
      await fixture(page);
      await mockEngine(page);
      await boot(page, {
        theme,
        minimap: (['auto', 'expanded', 'collapsed'] as const)[
          (index + Number(theme === 'dark')) % 3
        ],
      });
      await expect(treeNode(page, 'e2e4')).toHaveAttribute('data-continuation', 'unrecorded');
      await expect(treeNode(page, 'd2d4')).toHaveAttribute('data-continuation', 'filtered');
      await expect(treeNode(page, 'g1f3')).toHaveAttribute('data-continuation', 'unknown');
      await expect(treeNode(page, '')).not.toHaveAttribute('data-continuation');

      if (viewport.width < 800) {
        await engineOpener(page).click();
        await moveOptions(page).click();
      }

      await settleCamera(page);

      const canvas = (await page.locator('svg.touch-none').boundingBox())!;
      const controls = await treeControlBounds(page);

      for (const id of ['', 'e2e4']) {
        const target = (await treeNode(page, id).boundingBox())!;

        expect(target.height).toBeGreaterThanOrEqual(43.9);
        expect(target.x).toBeGreaterThanOrEqual(canvas.x - 0.5);
        expect(target.x + target.width).toBeLessThanOrEqual(canvas.x + canvas.width + 0.5);
        expect(target.y).toBeGreaterThanOrEqual(canvas.y - 0.5);
        expect(target.y + target.height).toBeLessThanOrEqual(canvas.y + canvas.height + 0.5);

        for (const control of controls) {
          expect(
            target.x + target.width <= control.x ||
              target.y + target.height <= control.y ||
              target.x >= control.x + control.width ||
              target.y >= control.y + control.height,
          ).toBe(true);
        }
      }

      const node = treeNode(page, 'e2e4');
      const box = (await node.locator(':scope > rect').nth(1).boundingBox())!;
      const mark = (await node.locator('[data-continuation-mark]').boundingBox())!;
      const target = (await node.boundingBox())!;

      expect(mark.x).toBeGreaterThan(box.x + box.width);
      expect(mark.x + mark.width).toBeLessThanOrEqual(target.x + target.width + 0.1);
      await expect(node).toHaveAccessibleDescription(/No recorded continuations from OTB games/);

      // The symbol is part of the existing node target, including on touch screens.
      const point = { x: mark.x + mark.width / 2, y: mark.y + mark.height / 2 };

      if (viewport.width < 900) {
        await page.touchscreen.tap(point.x, point.y);
      } else {
        await page.mouse.click(point.x, point.y);
      }

      await expect.poll(() => currentPath(page)).toBe('e2e4');

      await showMoveResults(page);
      await expect(
        page.getByText('No recorded continuations. Keep exploring on the board.'),
      ).toBeVisible();

      await boardMove(page, 'c7c5', viewport.width < 900);
      await expect(treeNode(page, 'e2e4,c7c5')).toHaveAttribute('data-continuation', 'unrecorded');
      await expect(treeNode(page, 'e2e4')).not.toHaveAttribute('data-continuation');
    });
  });
}

test('filters and source changes explain tips without changing filters on activation', async ({
  page,
}) => {
  await fixture(page);
  await boot(page);

  const d4 = treeNode(page, 'd2d4');

  await expect(d4).toHaveAttribute('data-continuation', 'filtered');

  await d4.focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => currentPath(page)).toBe('d2d4');
  await expect(page.getByRole('button', { name: /^Play d5, 0.1% frequency/ })).toBeVisible();
  await expect(treeNode(page, 'd2d4,d7d5')).toHaveCount(0);

  await moveOptions(page).click();
  await expect(page.getByRole('spinbutton', { name: 'Minimum play rate percentage' })).toHaveValue(
    '0.5',
  );

  await chooseSource(page, 'online');
  await expect(page.getByRole('button', { name: /^Play d5,/ })).toBeVisible();
  await expect(d4).not.toHaveAttribute('data-continuation');
  await expect(treeNode(page, 'd2d4,d7d5')).toHaveAttribute('data-continuation', 'unrecorded');
  await expect(treeNode(page, 'd2d4,d7d5')).toHaveAccessibleDescription(
    /No recorded continuations from Online games.*Legal moves may still be available/,
  );
});

test('delayed tip data preserves manual camera positioning and adds no presentation requests', async ({
  page,
}) => {
  let release!: () => void;

  const held = new Promise<void>((resolve) => {
    release = resolve;
  });

  const requests = await fixture(page, async (route, play) => {
    if (play.join(',') === 'e2e4') {
      await held;
    }

    await route.fulfill({ json: totals(play) });
  });

  await boot(page);

  const e4 = treeNode(page, 'e2e4');

  await expect(e4).toHaveAttribute('aria-busy', 'true');

  await settleCamera(page);

  const bounds = (await e4.locator(':scope > rect').first().boundingBox())!;
  const canvas = (await page.locator('svg.touch-none').boundingBox())!;

  await page.mouse.move(canvas.x + 25, canvas.y + 25);
  await page.mouse.down();
  await page.mouse.move(canvas.x + 70, canvas.y + 50, { steps: 5 });
  await page.mouse.up();

  const panned = await treeTransform(page);

  release();
  await expect(e4).toHaveAttribute('data-continuation', 'unrecorded');
  expect(await treeTransform(page)).toBe(panned);
  expect((await e4.locator(':scope > rect').first().boundingBox())!.width).toBe(bounds.width);

  const count = requests.length;

  await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
  await settleCamera(page);
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.getByRole('button', { name: 'Center current', exact: true }).click();
  await settleCamera(page);
  expect(requests.length).toBe(count);
  expect(requests.sort()).toEqual(['', 'd2d4', 'e2e4']);
});

test('failed initial loads remain unknown until a successful retry', async ({ page }) => {
  let failures = 2;

  await fixture(page, async (route, play) => {
    if (play.join(',') === 'e2e4' && failures-- > 0) {
      await route.fulfill({ status: 503, json: {} });
    } else {
      await route.fulfill({ json: totals(play) });
    }
  });

  await boot(page);

  const e4 = treeNode(page, 'e2e4');

  await expect(e4).toHaveAttribute('data-continuation', 'failed');
  await expect(e4).toHaveAccessibleDescription(/Availability is unknown/);

  await e4.click();
  await expect(page.getByText('Could not load moves.', { exact: true })).toBeVisible();
  await expect(e4).toHaveAttribute('data-continuation', 'failed');

  await page.getByRole('button', { name: 'Retry loading next moves', exact: true }).click();
  await expect(e4).toHaveAttribute('data-continuation', 'unrecorded');
  await expect(
    page.getByText('No recorded continuations. Keep exploring on the board.'),
  ).toBeVisible();
});

test.describe('failed continuation on a short canvas', () => {
  test.use({ viewport: { width: 320, height: 568 }, hasTouch: true });

  test(`keeps selection interactive and recovers inline`, async ({ page }) => {
    let fail = true;

    await fixture(page, async (route, play) => {
      if (fail && play.join(',') === 'a2a3') {
        await route.fulfill({ status: 503, json: {} });
      } else {
        await route.fulfill({ json: totals(play) });
      }
    });

    await mockEngine(page);
    await boot(page);
    await engineOpener(page).click();
    await showMoveResults(page);
    await boardMove(page, 'a2a3', true);

    const selected = treeNode(page, 'a2a3');

    await expect(selected).toHaveAttribute('data-continuation', 'failed');
    await expect(page.getByText('Could not load moves.', { exact: true })).toBeVisible();

    await settleCamera(page);

    // Check actual hit testing: a transparent or pointer-blocking overlay is still a regression.
    await expect
      .poll(() =>
        selected.evaluate((node) => {
          const box = node.querySelectorAll('rect')[1].getBoundingClientRect();

          return (
            document
              .elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
              ?.closest('.gt-tree-node') === node
          );
        }),
      )
      .toBe(true);

    await selected.tap();
    await expect(selected).toHaveAttribute('aria-current', 'step');

    await selected.focus();
    await selected.press('Enter');
    await expect(selected).toBeFocused();
    await expect(selected).toHaveAccessibleDescription(/Availability is unknown/);

    fail = false;
    await page.getByRole('button', { name: 'Retry loading next moves', exact: true }).tap();
    await expect(selected).toHaveAttribute('data-continuation', 'unrecorded');
    await expect(page.getByRole('region', { name: 'Next moves', exact: true })).toBeFocused();
    expect(await currentPath(page)).toBe('a2a3');

    await boardMove(page, 'e7e5', true);
  });
});

test('an initial tree-load failure can still recover through Next moves', async ({ page }) => {
  let fail = true;

  await fixture(page, async (route, play) => {
    if (fail && play.length === 0) {
      await route.fulfill({ status: 503, json: {} });
    } else {
      await route.fulfill({ json: totals(play) });
    }
  });

  await page.goto('/');
  await expect(page.getByText('Unable to load tree', { exact: true })).toBeVisible();
  await expect(page.getByText('Could not load moves.', { exact: true })).toBeVisible();

  fail = false;
  await page.getByRole('button', { name: 'Retry loading next moves', exact: true }).click();
  await expect(page.getByRole('button', { name: /^Play e4,/ })).toBeVisible();
  await expect(treeNode(page, '')).toHaveAttribute('aria-current', 'step');
  await expect(page.getByText('Unable to load tree', { exact: true })).toHaveCount(0);
});
