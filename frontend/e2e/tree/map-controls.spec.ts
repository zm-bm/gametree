import { interactionProfiles } from '../support/profiles';
import { test, expect, boot } from '../fixtures';
import { boardMove } from '../support/board';
import { currentPath, moveOptions } from '../support/exploration';
import { mockEngine } from '../support/engine';
import { settleCamera, treeTransform, treeControlBounds } from '../support/tree';
import { engineOpener } from '../support/workspace';

import type { Page } from '@playwright/test';

async function camera(page: Page) {
  return page.locator('svg.touch-none').evaluate((svg) => {
    const matrix = new DOMMatrix(svg.querySelector('g[transform]')!.getAttribute('transform')!);
    const bounds = svg.getBoundingClientRect();

    return {
      scale: matrix.a,
      x: (bounds.width / 2 - matrix.e) / matrix.a,
      y: (bounds.height / 2 - matrix.f) / matrix.d,
    };
  });
}

async function unobscured(page: Page, id: string) {
  const node = (await page.locator(`.gt-tree-node[data-id="${id}"]`).boundingBox())!;
  const viewport = (await page.locator('svg.touch-none').boundingBox())!;

  expect(node.height / (await camera(page)).scale).toBeGreaterThanOrEqual(43.9);
  expect(node.x).toBeGreaterThanOrEqual(viewport.x - 0.5);
  expect(node.y).toBeGreaterThanOrEqual(viewport.y - 0.5);
  expect(node.x + node.width).toBeLessThanOrEqual(viewport.x + viewport.width + 0.5);
  expect(node.y + node.height).toBeLessThanOrEqual(viewport.y + viewport.height + 0.5);

  for (const control of await treeControlBounds(page)) {
    expect(
      node.x + node.width <= control.x ||
        node.x >= control.x + control.width ||
        node.y + node.height <= control.y ||
        node.y >= control.y + control.height,
    ).toBe(true);
  }
}

for (const { viewport, theme } of interactionProfiles) {
  test.describe(`engine camera stability ${viewport.width} ${theme}`, () => {
    test.use({ viewport, hasTouch: viewport.width < 900 });

    test('keeps a panned, zoomed view fixed through engine toggles and pause', async ({ page }) => {
      await mockEngine(page, { failFirst: true });
      await boot(page, { theme, minimap: 'expanded' });
      await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
      await settleCamera(page);

      const canvas = page.locator('svg.touch-none');
      const bounds = (await canvas.boundingBox())!;

      await page.getByTestId('minimap-svg').focus();

      for (let pan = 0; pan < 4; pan++) {
        await page.keyboard.press('ArrowDown');
        await settleCamera(page);
      }

      expect(
        await canvas.evaluate((svg) => {
          const selected = svg.querySelector('[data-current="true"]')?.getBoundingClientRect();
          const view = svg.getBoundingClientRect();

          return (
            !selected ||
            selected.right <= view.left ||
            selected.left >= view.right ||
            selected.bottom <= view.top ||
            selected.top >= view.bottom
          );
        }),
      ).toBe(true);

      const browsed = await treeTransform(page);

      const unchanged = async (engineOpen = false) => {
        await settleCamera(page);
        if (!engineOpen) {
          expect(await canvas.boundingBox()).toEqual(bounds);
        }
        expect(await treeTransform(page)).toBe(browsed);
        expect(await currentPath(page)).toBe('');
      };

      await engineOpener(page).click();
      await expect(page.getByText('Analysis unavailable', { exact: true })).toBeVisible();

      await unchanged(true);

      await page.getByRole('button', { name: 'Retry engine analysis' }).click();
      await expect(page.getByTestId('engine-header-score')).toHaveText('+0.40');

      await unchanged(true);

      const rail = page.getByTestId('engine-eval-bar');
      const railBounds = await rail.boundingBox();

      await page.getByRole('button', { name: 'Pause analysis', exact: true }).click();
      await expect(
        page.getByRole('button', { name: 'Resume analysis', exact: true }),
      ).toBeVisible();
      await expect(rail).toHaveAttribute('data-available', 'true');

      await unchanged(true);

      await page.getByRole('button', { name: 'Hide engine', exact: true }).click();
      await unchanged();

      const railAfter = (await rail.boundingBox())!;

      expect(railAfter.width).toBe(railBounds!.width);
      expect(railAfter.height).toBe(railBounds!.height);
      await expect(rail).toHaveAttribute('aria-hidden', 'true');
      await expect(rail.locator('.gt-engine-bar-track')).toHaveCount(0);

      await page.keyboard.press('e');
      await expect(page.getByTestId('engine-header-score')).toHaveText('+0.40');

      await unchanged(true);
      await page.keyboard.press('e');
      await expect(rail).toHaveAttribute('aria-hidden', 'true');

      await unchanged();

      await page.setViewportSize({ width: viewport.width, height: viewport.height - 16 });
      await settleCamera(page);
      expect(await treeTransform(page)).toBe(browsed);

      const map = page.getByRole('button', { name: 'Exploration map', exact: true });

      await map.click();
      await settleCamera(page);
      expect(await treeTransform(page)).toBe(browsed);

      await map.click();
      await settleCamera(page);
      expect(await treeTransform(page)).toBe(browsed);

      await page.setViewportSize(viewport);
      await unchanged();
      await page.keyboard.press('ArrowRight');
      await settleCamera(page);
      expect(await currentPath(page)).toBe('e2e4');

      await unobscured(page, 'e2e4');
    });
  });
}

for (const { viewport, theme } of [
  { viewport: { width: 1280, height: 800 }, theme: 'light' },
  { viewport: { width: 320, height: 568 }, theme: 'dark' },
] as const) {
  test.describe(`map controls ${viewport.width} ${theme}`, () => {
    test.use({ viewport, hasTouch: viewport.width < 900 });

    test('separates corners, owns pointer/keyboard focus, and preserves browsing while zooming', async ({
      page,
    }) => {
      await mockEngine(page);
      await boot(page, { theme, minimap: 'expanded' });
      await settleCamera(page);

      const left = (await page.getByTestId('tree-bottom-left-controls').boundingBox())!;
      const right = (await page.getByTestId('tree-bottom-right-controls').boundingBox())!;

      const canvas = (await page.locator('svg.touch-none').boundingBox())!;

      expect(left.x).toBeGreaterThanOrEqual(canvas.x);
      expect(right.x + right.width).toBeLessThanOrEqual(canvas.x + canvas.width);
      expect(left.x + left.width).toBeLessThan(right.x);

      await unobscured(page, '');
      await unobscured(page, 'e2e4');

      const map = page.getByTestId('minimap-svg');

      if (viewport.width < 900) {
        await map.tap();
      } else {
        await map.click();
      }

      await expect(map).toBeFocused();

      const before = await camera(page);

      await page.keyboard.press('ArrowRight');
      await settleCamera(page);
      expect((await camera(page)).x).toBeGreaterThan(before.x);
      expect(await currentPath(page)).toBe('');

      const browsed = await camera(page);

      await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
      await settleCamera(page);

      const zoomed = await camera(page);

      expect(zoomed.scale).toBeCloseTo(1.3);
      expect(zoomed.x).toBeCloseTo(browsed.x);
      expect(zoomed.y).toBeCloseTo(browsed.y);

      await page.getByRole('button', { name: 'Zoom out', exact: true }).click();
      await settleCamera(page);
      expect((await camera(page)).scale).toBe(1);
      expect((await camera(page)).x).toBeCloseTo(browsed.x);

      await page.getByRole('button', { name: 'Exploration map', exact: true }).click();
      expect(await page.getByTestId('tree-bottom-left-controls').boundingBox()).toEqual(left);

      await page.getByRole('button', { name: 'Exploration map', exact: true }).click();
      await boardMove(page, 'e2e4', viewport.width < 900);
      await settleCamera(page);

      if (viewport.width === 320) {
        const board = await page.locator('.cg-wrap').boundingBox();

        await engineOpener(page).click();
        await moveOptions(page).click();
        await settleCamera(page);
        expect(await page.locator('.cg-wrap').boundingBox()).toEqual(board);
        await expect(map).toBeVisible();

        await unobscured(page, 'e2e4');
        await unobscured(page, 'e2e4,e7e5');
      }
    });
  });
}

test('rapid zoom presses accumulate, clamp exact limits, and keep Center separate', async ({
  page,
}) => {
  await boot(page, { minimap: 'expanded' });

  const plus = page.getByRole('button', { name: 'Zoom in', exact: true });
  const minus = page.getByRole('button', { name: 'Zoom out', exact: true });

  for (let press = 0; press < 3; press++) {
    await plus.click();
  }

  await settleCamera(page);
  expect((await camera(page)).scale).toBeCloseTo(1.3 ** 3, 5);

  for (let press = 0; press < 3; press++) {
    await minus.click();
  }

  await settleCamera(page);
  expect((await camera(page)).scale).toBeCloseTo(1, 5);

  for (let press = 0; press < 10 && (await plus.isEnabled()); press++) {
    await plus.click();
  }

  await settleCamera(page);
  expect((await camera(page)).scale).toBe(4);
  await expect(plus).toBeDisabled();

  for (let press = 0; press < 20 && (await minus.isEnabled()); press++) {
    await minus.click();
  }

  await settleCamera(page);
  expect((await camera(page)).scale).toBe(0.5);
  await expect(minus).toBeDisabled();

  await plus.click();
  await plus.click();
  await settleCamera(page);
  await page.getByRole('button', { name: 'Center current', exact: true }).click();
  await settleCamera(page);
  expect((await camera(page)).scale).toBeCloseTo(0.5 * 1.3 ** 2, 5);
  expect(await currentPath(page)).toBe('');
});

for (const touch of [false, true]) {
  test.describe(`${touch ? 'touch' : 'mouse'} minimap drag`, () => {
    test.use({ hasTouch: touch });

    test('preserves the grab offset, tracks directly, and stops moving after release', async ({
      page,
    }) => {
      await boot(page, { minimap: 'expanded' });

      const plus = page.getByRole('button', { name: 'Zoom in', exact: true });

      for (let press = 0; press < 6 && (await plus.isEnabled()); press++) {
        await plus.click();
      }

      await settleCamera(page);

      const map = page.getByTestId('minimap-svg');
      const marker = page.getByTestId('minimap-viewport');

      // Bring the camera rectangle onto the overview before grabbing its edge.
      await map.click();
      await settleCamera(page);

      const box = (await marker.boundingBox())!;
      const bounds = (await map.boundingBox())!;
      const left = Math.max(box.x, bounds.x);
      const right = Math.min(box.x + box.width, bounds.x + bounds.width);
      const top = Math.max(box.y, bounds.y);
      const bottom = Math.min(box.y + box.height, bounds.y + bounds.height);

      expect(right).toBeGreaterThan(left);
      expect(bottom).toBeGreaterThan(top);

      const point = { x: left + (right - left) * 0.2, y: top + (bottom - top) * 0.25 };

      const before = await camera(page);
      const cdp = await page.context().newCDPSession(page);

      if (touch) {
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [{ id: 0, ...point }],
        });
      } else {
        await page.mouse.move(point.x, point.y);
        await page.mouse.down();
      }

      await expect(map).toBeFocused();
      expect((await camera(page)).x).toBeCloseTo(before.x);
      expect((await camera(page)).y).toBeCloseTo(before.y);

      if (touch) {
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [{ id: 0, x: point.x + 15, y: point.y - 8 }],
        });
      } else {
        await page.mouse.move(point.x + 15, point.y - 8);
      }

      const moved = (await marker.boundingBox())!;

      expect(moved.x - box.x).toBeCloseTo(15, 1);
      expect(moved.y - box.y).toBeCloseTo(-8, 1);

      if (touch) {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } else {
        await page.mouse.up();
      }

      const released = await camera(page);

      await page.evaluate(
        () =>
          new Promise<void>((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
          ),
      );

      expect(await camera(page)).toEqual(released);
      expect(await currentPath(page)).toBe('');
    });
  });
}
