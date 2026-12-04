import { type Page } from '@playwright/test';

export const engineOpener = (page: Page) => page.locator('#workspace-tool-engine');
export const helpOpener = (page: Page) => page.locator('#workspace-help');

export async function openHelp(page: Page, touch = false) {
  const help = page.getByRole('button', { name: 'Open help', exact: true });

  if (touch) {
    await help.tap();
  } else {
    await help.click();
  }
}

export async function goToStart(page: Page) {
  await page.getByRole('button', { name: 'Start', exact: true }).click();
}
