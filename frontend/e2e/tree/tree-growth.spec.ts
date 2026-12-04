import { test, expect, boot } from '../fixtures';
import { boardMove } from '../support/board';
import { currentPath, chooseSource, moveOptions } from '../support/exploration';
import { mockEngine } from '../support/engine';
import {
  settleCamera,
  treeTransform,
  mappedPositionCount,
  treeControlBounds,
} from '../support/tree';
import { engineOpener, goToStart } from '../support/workspace';

import { Chess } from 'chess.js';
import type { Page } from '@playwright/test';

const sicilian = [
  'e2e4',
  'c7c5',
  'g1f3',
  'd7d6',
  'd2d4',
  'c5d4',
  'f3d4',
  'g8f6',
  'b1c3',
  'a7a6',
  'c1e3',
  'e7e5',
];

async function expectFamily(page: Page) {
  await expect(page.locator('.gt-child-comparison')).toHaveAttribute('aria-busy', 'false');

  await settleCamera(page);

  const current = await currentPath(page);
  const chess = new Chess();

  current
    .split(',')
    .filter(Boolean)
    .forEach((move) => chess.move(move));

  const san = await page.locator('.gt-child-row .gt-child-move').first().innerText();
  const child = [current, chess.move(san).lan].filter(Boolean).join(',');
  const viewport = (await page.locator('svg.touch-none').boundingBox())!;
  const controls = await treeControlBounds(page);

  for (const id of [current, child]) {
    const node = page.locator(`.gt-tree-node[data-id="${id}"]`);

    await expect(node).toBeVisible();

    const box = (await node.boundingBox())!;

    expect(box.height).toBeGreaterThanOrEqual(43.9);
    expect(box.x).toBeGreaterThanOrEqual(viewport.x - 0.5);
    expect(box.y).toBeGreaterThanOrEqual(viewport.y - 0.5);
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.x + viewport.width + 0.5);
    expect(box.y + box.height).toBeLessThanOrEqual(viewport.y + viewport.height + 0.5);

    for (const control of controls) {
      expect(
        box.x + box.width <= control.x ||
          box.y + box.height <= control.y ||
          box.x >= control.x + control.width ||
          box.y >= control.y + control.height,
      ).toBe(true);
    }
  }

  const parentBox = (await page.locator(`.gt-tree-node[data-id="${current}"]`).boundingBox())!;
  const childBox = (await page.locator(`.gt-tree-node[data-id="${child}"]`).boundingBox())!;

  expect(parentBox.y).toBeCloseTo(childBox.y, 1);
}

for (const [index, { viewport, theme }] of (
  [
    { viewport: { width: 1280, height: 800 }, theme: 'light' },
    { viewport: { width: 320, height: 568 }, theme: 'dark' },
  ] as const
).entries()) {
  test.describe(`${viewport.width} ${theme}`, () => {
    test.use({ viewport, hasTouch: viewport.width < 900 });

    test('keeps the primary continuation readable after growth, revisits, and Center', async ({
      page,
    }) => {
      await mockEngine(page);
      await boot(page, {
        theme,
        minimap: (['auto', 'expanded', 'collapsed'] as const)[
          (index + Number(theme === 'dark')) % 3
        ],
      });

      for (const move of sicilian) {
        await boardMove(page, move, viewport.width < 900);
        await settleCamera(page);
      }

      await expectFamily(page);

      for (const name of ['Go to 3. d4', 'Go to 1. e4']) {
        await page.getByRole('button', { name, exact: true }).click();
        await expectFamily(page);
      }

      // Geometry follows frequency, while right-arrow must still remember the played Sicilian.
      await page.keyboard.press('ArrowRight');
      await expect.poll(() => currentPath(page)).toBe('e2e4,c7c5');

      await expectFamily(page);

      await goToStart(page);
      await expectFamily(page);

      const scene = (await page.locator('svg.touch-none').boundingBox())!;

      const before = await treeTransform(page);

      await page.mouse.move(scene.x + 64, scene.y + 25);
      await page.mouse.down();
      await page.mouse.move(scene.x + 145, scene.y + 95, { steps: 8 });
      await page.mouse.up();
      await expect.poll(() => treeTransform(page)).not.toBe(before);

      await page.getByRole('button', { name: 'Center current', exact: true }).click();
      await expectFamily(page);

      if (viewport.width < 800) {
        const board = (await page.locator('.cg-wrap').boundingBox())!;

        await engineOpener(page).click();
        await expectFamily(page);
        await moveOptions(page).click();
        await expect(page.locator('.gt-child-list')).not.toBeVisible();

        await moveOptions(page).click();
        await expectFamily(page);

        const after = (await page.locator('.cg-wrap').boundingBox())!;

        expect(after).toEqual(board);

        const row = (await page.locator('.gt-child-row').first().boundingBox())!;
        const list = (await page.locator('.gt-child-list').boundingBox())!;

        expect(row.y + row.height).toBeLessThanOrEqual(list.y + list.height + 0.5);
        expect((await page.locator('svg.touch-none').boundingBox())!.height).toBeGreaterThanOrEqual(
          151.9,
        );
      }

      await chooseSource(page, 'online');
      await expectFamily(page);
    });
  });
}

test('compact controls preserve focus and runtime map preferences across the 216px boundary', async ({
  page,
}) => {
  await boot(page, { minimap: 'expanded' });

  await page.setViewportSize({ width: 320, height: 568 });
  await settleCamera(page);

  const height = 568 + 216 - (await page.locator('svg.touch-none').boundingBox())!.height;

  await page.setViewportSize({ width: 320, height });
  await expect
    .poll(async () => (await page.locator('svg.touch-none').boundingBox())!.height)
    .toBe(216);
  await page.getByTestId('minimap-svg').focus();

  await page.setViewportSize({ width: 320, height: height - 1 });
  await expect(page.getByRole('button', { name: 'Center current', exact: true })).toBeFocused();
  await expect(page.getByRole('button', { name: 'Exploration map', exact: true })).toHaveCount(0);
  await expect(page.getByTestId('minimap-svg')).toHaveCount(0);
  expect(
    (await page.getByRole('button', { name: 'Zoom in', exact: true }).boundingBox())!.height,
  ).toBeGreaterThanOrEqual(24);

  await page.setViewportSize({ width: 320, height });
  await expect(page.getByTestId('minimap-svg')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Center current', exact: true })).toBeFocused();

  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new Error('Storage blocked');
    };
  });

  await page.getByRole('button', { name: 'Exploration map', exact: true }).click();
  expect(await page.evaluate(() => localStorage.getItem('gtMinimapCollapsed'))).toBe('0');

  await page.setViewportSize({ width: 320, height: height - 1 });
  await expect(page.getByRole('button', { name: 'Exploration map', exact: true })).toHaveCount(0);

  await page.setViewportSize({ width: 320, height });
  await expect(page.getByRole('button', { name: 'Exploration map', exact: true })).toHaveAttribute(
    'aria-expanded',
    'false',
  );
});

test('a growing map retains explored neighborhoods while culling the canvas and collapsed minimap', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await boot(page, { minimap: 'expanded' });

  const count = () => mappedPositionCount(page);
  const moves = page.getByRole('region', { name: 'Next moves' });
  const rows = moves.getByRole('button', { name: /^Play / });

  const ready = async () => {
    await expect(moves).toHaveAttribute('aria-busy', 'false');

    await settleCamera(page);
  };

  await ready();

  const initial = await count();
  let previous = initial;

  for (const family of ['e4', 'd4', 'Nf3', 'c4']) {
    await moves.getByRole('button', { name: new RegExp(`^Play ${family},`) }).click();
    await ready();

    for (const choice of [0, 1]) {
      await rows.nth(choice).click();
      await ready();
      await rows.first().click();
      await ready();
      await page.getByRole('button', { name: `Go to 1. ${family}`, exact: true }).click();
      await ready();
    }

    await expect.poll(count).toBeGreaterThan(previous);

    previous = await count();

    await goToStart(page);
    await ready();
  }

  const retained = await count();

  const mounted = await page.locator('.gt-tree-node').count();

  expect(retained).toBeGreaterThan(100);
  expect(mounted).toBeLessThan(retained / 2);
  await expect(page.getByTestId('minimap-svg').locator('path')).toHaveCount(2);

  await page.getByRole('button', { name: 'Exploration map', exact: true }).click();
  await expect(page.getByTestId('minimap-svg')).toHaveCount(0);

  await page.getByRole('button', { name: 'Exploration map', exact: true }).click();
  expect(await count()).toBe(retained);
});
