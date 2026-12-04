import { test as base, expect, type Page } from '@playwright/test';
import { openingTotals } from '../src/test/openingFixtures';

export const test = base.extend({
  page: async ({ page }, run) => {
    const errors: string[] = [];

    page.on('pageerror', (error) => errors.push(error.message));

    await page.route('**/api/totals', (route) =>
      route.fulfill({ json: openingTotals(route.request().postDataJSON().play) }),
    );

    await page.route('https://en.wikibooks.org/**', (route) => {
      const url = new URL(route.request().url());
      const title = url.searchParams.get('page');
      const paragraph =
        'White develops the pieces while Black contests the center and prepares a flexible defensive setup. ';

      return route.fulfill({
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Cross-Origin-Resource-Policy': 'cross-origin',
        },
        json: title
          ? {
              parse: {
                title,
                text: {
                  '*': `<div class="mw-parser-output"><p>${paragraph.repeat(35)}</p><h2>Plans</h2><ul><li>Develop the <em>bishop</em>.</li><li>Castle kingside.</li></ul><p>${paragraph.repeat(20)}</p></div>`,
                },
              },
            }
          : { query: { search: [] } },
      });
    });

    await run(page);
    expect(errors).toEqual([]);
  },
});

export { expect };

export async function boot(
  page: Page,
  {
    theme = 'light',
    minimap = 'auto',
  }: { theme?: 'light' | 'dark'; minimap?: 'auto' | 'expanded' | 'collapsed' } = {},
) {
  await page.emulateMedia({ colorScheme: theme });

  await page.addInitScript(
    ({ minimap }) => {
      if (minimap === 'auto') {
        localStorage.removeItem('gtMinimapCollapsed');
      } else {
        localStorage.setItem('gtMinimapCollapsed', minimap === 'collapsed' ? '1' : '0');
      }
    },
    { minimap },
  );

  await page.goto('/');
  await expect(page.getByRole('button', { name: /^Play e4,/ })).toBeVisible();
  await expect(page.locator('.gt-tree-node[data-current="true"]')).toHaveAttribute('tabindex', '0');
}
