import { test, expect, boot } from '../fixtures';
import { currentPath } from '../support/exploration';
import { settleCamera, treeTransform } from '../support/tree';

import type { Page } from '@playwright/test';

const scale = (page: Page) =>
  page
    .locator('svg.touch-none > g[transform]')
    .evaluate(
      (element) => (element as SVGGraphicsElement).transform.baseVal.consolidate()!.matrix.a,
    );

async function wheelPoint(page: Page) {
  const box = (await page.locator('svg.touch-none').boundingBox())!;

  return { x: box.x + box.width * 0.7, y: box.y + box.height * 0.25 };
}

async function pinchCenter(page: Page) {
  return page.locator('svg.touch-none').evaluate((svg) => {
    const canvas = svg.getBoundingClientRect();

    // Begin on the canvas rather than an inline button that owns its pointer input.
    for (const y of [48, canvas.height / 2, canvas.height - 48]) {
      for (const x of [canvas.width / 2, canvas.width / 4]) {
        const clear = [-50, 50].every((offset) => {
          const target = document.elementFromPoint(canvas.x + x + offset, canvas.y + y);

          return target && svg.contains(target) && !target.closest('[data-fold-id]');
        });

        if (clear) {
          return { x: canvas.x + x, y: canvas.y + y };
        }
      }
    }

    throw new Error('No clear canvas area for a two-finger pinch');
  });
}

test('ignores horizontal wheels, diagonal noise, Shift-wheel, and zero input without cancelling navigation', async ({
  page,
}) => {
  await boot(page);
  await settleCamera(page);

  const before = await treeTransform(page);
  const initial = (await page.locator('.gt-tree-node[data-current="true"]').boundingBox())!;
  const point = await wheelPoint(page);

  await page.mouse.move(point.x, point.y);

  for (const [x, y] of [
    [160, 0],
    [-160, 0],
    [160, 1],
    [-160, -1],
    [160, 160],
  ]) {
    await page.mouse.wheel(x, y);
  }

  await page.keyboard.down('Shift');
  await page.mouse.wheel(0, 160);
  await page.keyboard.up('Shift');
  await page.keyboard.down('Control');
  await page.mouse.wheel(160, 0);
  await page.keyboard.up('Control');

  for (const ctrlKey of [false, true]) {
    await page.locator('svg.touch-none').dispatchEvent('wheel', { deltaX: 0, deltaY: 0, ctrlKey });
  }

  await settleCamera(page);
  expect(await treeTransform(page)).toBe(before);
  expect(await currentPath(page)).toBe('');

  await page.getByRole('button', { name: /^Play e4,/ }).click();
  await page.locator('svg.touch-none').dispatchEvent('wheel', { deltaX: 160, deltaY: 0 });
  await settleCamera(page);

  const current = (await page.locator('.gt-tree-node[data-current="true"]').boundingBox())!;

  expect(Math.abs(current.x + current.width / 2 - (initial.x + initial.width / 2))).toBeLessThan(1);
  expect(await currentPath(page)).toBe('e2e4');
});

test('keeps vertical wheel direction, step, and zoom limits', async ({ page }) => {
  await boot(page);
  await settleCamera(page);

  const point = await wheelPoint(page);

  await page.mouse.move(point.x, point.y);
  await page.mouse.wheel(1, -160);
  await expect.poll(() => scale(page)).toBeCloseTo(1.06, 5);

  await page.mouse.wheel(1, 160);
  await expect.poll(() => scale(page)).toBeCloseTo(1.06 * 0.94, 5);

  for (const [deltaY, count] of [
    [-160, 48],
    [160, 64],
  ]) {
    await page.locator('svg.touch-none').evaluate(
      async (element, { deltaY, count, point }) => {
        for (let index = 0; index < count; index++) {
          element.dispatchEvent(
            new WheelEvent('wheel', {
              bubbles: true,
              cancelable: true,
              clientX: point.x,
              clientY: point.y,
              deltaY,
            }),
          );
          // Commit each input before the next; a synchronous burst tests React batching instead of wheel zoom.
          await new Promise(requestAnimationFrame);
          await new Promise(requestAnimationFrame);
        }
      },
      { deltaY, count, point },
    );

    const actual = await scale(page);

    expect(actual).toBeGreaterThanOrEqual(0.5);
    expect(actual).toBeLessThanOrEqual(4);

    if (deltaY < 0) {
      expect(actual).toBeGreaterThan(3.7);
    } else {
      expect(actual).toBeLessThan(0.54);
    }
  }

  expect(await currentPath(page)).toBe('');
});

test.describe('pinch input', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('preserves Ctrl-wheel and emulated two-finger pinch without selecting moves', async ({
    page,
  }) => {
    await boot(page);
    await settleCamera(page);

    const point = await wheelPoint(page);

    await page.mouse.move(point.x, point.y);
    await page.keyboard.down('Control');
    await page.mouse.wheel(0, -40);
    await page.keyboard.up('Control');
    await expect.poll(() => scale(page)).toBeGreaterThan(1);

    // The gesture library emits a final pinch event after its 140ms wheel debounce.
    await page.waitForTimeout(200);

    const pinched = await scale(page);

    await page.keyboard.down('Control');
    await page.mouse.wheel(0, 40);
    await page.keyboard.up('Control');
    await expect.poll(() => scale(page)).toBeLessThan(pinched);

    await page.waitForTimeout(200);

    const client = await page.context().newCDPSession(page);
    let center = await pinchCenter(page);

    const fingers = (distance: number) => [
      { id: 1, x: center.x - distance, y: center.y },
      { id: 2, x: center.x + distance, y: center.y },
    ];

    const before = await scale(page);

    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: fingers(30) });

    for (const distance of [35, 40, 45, 50]) {
      await client.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: fingers(distance),
      });
    }

    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect.poll(() => scale(page)).toBeGreaterThan(before);

    const expanded = await scale(page);

    center = await pinchCenter(page);
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: fingers(50) });

    for (const distance of [45, 40, 35, 30]) {
      await client.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: fingers(distance),
      });
    }

    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect.poll(() => scale(page)).toBeLessThan(expanded);
    expect(await scale(page)).toBeGreaterThanOrEqual(0.5);
    expect(await scale(page)).toBeLessThanOrEqual(4);
    expect(await currentPath(page)).toBe('');

    await client.detach();
  });
});
