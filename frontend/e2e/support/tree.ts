import { type Page, expect } from '@playwright/test';

export const treeTransform = (page: Page) =>
  page.locator('svg.touch-none > g[transform]').getAttribute('transform');

// Each overview branch starts with M; its root accounts for the remaining position.
export const mappedPositionCount = (page: Page) =>
  page
    .getByTestId('minimap-svg')
    .locator('path')
    .first()
    .evaluate((path) => (path.getAttribute('d')?.match(/M/g)?.length ?? 0) + 1);

export const treeControlBounds = (page: Page) =>
  page
    .locator(
      '[data-testid="tree-bottom-left-controls"], [data-testid="tree-bottom-right-controls"]',
    )
    .evaluateAll((elements) =>
      elements
        .map((element) => {
          const { x, y, width, height } = element.getBoundingClientRect();

          return { x, y, width, height };
        })
        .filter((rect) => rect.width > 0 && rect.height > 0),
    );

export async function settleCamera(page: Page) {
  // Camera planning waits for ResizeObserver. A stable old transform alone can
  // otherwise look settled while a tray/dock resize is still being measured.
  await expect
    .poll(() =>
      page.locator('svg.touch-none').evaluate((element) => {
        const svg = element.getBoundingClientRect();
        const parent = element.parentElement!.parentElement!.getBoundingClientRect();

        return (
          Math.abs(svg.width - parent.width) < 0.5 && Math.abs(svg.height - parent.height) < 0.5
        );
      }),
    )
    .toBe(true);

  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const element = document.querySelector('svg.touch-none > g[transform]')!;
        let previous = '';
        let stableFrames = 0;
        const deadline = performance.now() + 10_000;

        const sample = () => {
          const current = element.getAttribute('transform') ?? '';

          stableFrames = current === previous ? stableFrames + 1 : 0;
          previous = current;

          if (stableFrames >= 6) {
            resolve();
          } else if (performance.now() > deadline) {
            reject(new Error('Camera did not settle'));
          } else {
            requestAnimationFrame(sample);
          }
        };

        requestAnimationFrame(sample);
      }),
  );
}
