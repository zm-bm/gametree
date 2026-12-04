import { type Page } from '@playwright/test';

export const moveOptions = (page: Page) =>
  page.getByRole('button', { name: 'Move options', exact: true });

export async function chooseSource(page: Page, source: 'otb' | 'online', keepOpen = false) {
  const options = moveOptions(page);

  if ((await options.getAttribute('aria-expanded')) !== 'true') {
    await options.click();
  }

  await page.getByRole('combobox', { name: 'Game source' }).selectOption(source);

  if (!keepOpen) {
    await options.click();
  }
}

export async function showMoveResults(page: Page) {
  const filters = moveOptions(page);

  if ((await filters.getAttribute('aria-expanded')) === 'true') {
    await filters.click();
  }
}

export async function currentPath(page: Page): Promise<string> {
  return page
    .locator('.gt-position-summary-line [aria-current="step"]')
    .evaluateAll((elements) => elements[0]?.parentElement?.getAttribute('data-id') ?? '');
}
