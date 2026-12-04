import { type Page, expect } from '@playwright/test';
import { currentPath } from './exploration';

export async function boardMove(page: Page, uci: string, touch = false) {
  const before = await currentPath(page);
  const board = page.locator('.cg-wrap');
  const box = await board.boundingBox();

  if (!box) {
    throw new Error('Board has no bounds');
  }

  const square = (key: string) => {
    const file = key.charCodeAt(0) - 97;
    const rank = Number(key[1]);

    return {
      x: box.x + ((file + 0.5) * box.width) / 8,
      y: box.y + ((8 - rank + 0.5) * box.height) / 8,
    };
  };

  const from = square(uci.slice(0, 2));
  const to = square(uci.slice(2, 4));

  if (touch) {
    await page.touchscreen.tap(from.x, from.y);
    await page.touchscreen.tap(to.x, to.y);
  } else {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 8 });
    await page.mouse.up();
  }

  if (uci.length === 5) {
    const piece = { q: 'queen', r: 'rook', b: 'bishop', n: 'knight' }[uci[4]];
    const choice = page.getByRole('button', { name: `Promote to ${piece}`, exact: true });

    if (touch) {
      await choice.tap();
    } else {
      await choice.click();
    }
  }

  await expect.poll(() => currentPath(page)).toBe([before, uci].filter(Boolean).join(','));
}

// Read the displayed move from board coordinates, independent of selection or preview state.
export async function boardLastMove(page: Page) {
  return page.locator('.cg-wrap').evaluate((board) => {
    const bounds = board.getBoundingClientRect();

    return [...board.querySelectorAll('square.last-move')]
      .map((square) => {
        const rect = square.getBoundingClientRect();
        const file = Math.round((rect.x - bounds.x) / (bounds.width / 8));
        const rank = 8 - Math.round((rect.y - bounds.y) / (bounds.height / 8));

        return `${String.fromCharCode(97 + file)}${rank}`;
      })
      .sort();
  });
}
