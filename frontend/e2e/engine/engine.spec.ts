import { test, expect, boot } from '../fixtures';
import { boardLastMove, boardMove } from '../support/board';
import { currentPath, moveOptions } from '../support/exploration';
import { mockEngine } from '../support/engine';
import { settleCamera, treeControlBounds } from '../support/tree';
import { engineOpener, openHelp } from '../support/workspace';

const pv = 'e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4';

const results = [
  { label: 'zero', score: 'cp 0', expected: '+0.00' },
  { label: 'large', score: 'cp 123450', expected: '+1,234.50' },
  { label: 'mate', score: 'mate -12', expected: '-M12' },
];

for (const viewport of [
  { width: 1280, height: 800 },
  { width: 320, height: 568 },
]) {
  test.describe(`engine presentation ${viewport.width}`, () => {
    test.use({ viewport, hasTouch: viewport.width === 320 });

    test('fits changing scores and depth, retaining the suggested line when paused', async ({
      page,
    }) => {
      await mockEngine(page, { line: `info depth 128 score cp 0 pv ${pv}` });
      await boot(page);
      const boardBounds = await page.locator('.cg-wrap').boundingBox();
      await engineOpener(page).click();
      await expect(page.getByTestId('engine-header-score')).toHaveText('+0.00');

      const pane = page.getByRole('complementary', { name: 'Engine', exact: true });
      await pane.focus();
      await page.keyboard.press('Tab');
      const firstControl =
        viewport.width === 320
          ? pane.getByRole('button', { name: /^Preview / }).first()
          : pane.getByRole('button', { name: 'Pause analysis', exact: true });
      await expect(firstControl).toBeFocused();

      for (const result of results) {
        await page.evaluate(
          (line) => window.emitEngineLine(line),
          `info depth 128 score ${result.score} pv ${pv}`,
        );
        await expect(page.getByTestId('engine-header-score'), result.label).toHaveText(
          result.expected,
        );
        await expect(pane.locator('.gt-engine-depth')).toHaveText('depth128');

        expect(
          await pane.evaluate((element) => {
            const header = element.querySelector('.gt-engine-header')!;
            const bounds = header.getBoundingClientRect();
            return [
              ...header.querySelectorAll(
                '.gt-engine-header-score, .gt-engine-depth, .gt-engine-actions button',
              ),
            ]
              .filter((child) => child.getClientRects().length)
              .every((child) => {
                const box = child.getBoundingClientRect();
                return (
                  box.left >= bounds.left &&
                  box.right <= bounds.right &&
                  child.scrollWidth <= child.clientWidth
                );
              });
          }),
          result.label,
        ).toBe(true);
      }

      const bounds = await pane.boundingBox();
      const lineBounds = await pane.locator('.gt-engine-pv-body').boundingBox();
      await page.getByRole('button', { name: 'Pause analysis', exact: true }).click();
      await expect(
        page.getByRole('button', { name: 'Resume analysis', exact: true }),
      ).toBeVisible();
      await expect(page.getByTestId('engine-header-score')).toHaveText('-M12');
      // Pausing must retain the complete line rather than displace it with status text.
      expect(await pane.locator('.gt-engine-pv-body').boundingBox()).toEqual(lineBounds);
      await expect(pane.locator('.gt-engine-pv-token')).toHaveCount(6);
      expect(await pane.boundingBox()).toEqual(bounds);
      expect(await page.locator('.cg-wrap').boundingBox()).toEqual(boardBounds);

      await page.getByRole('button', { name: 'Resume analysis', exact: true }).click();
      await expect(page.getByTestId('engine-header-score')).toHaveText('+0.00');
    });
  });
}

test.describe('narrow-phone engine', () => {
  test.use({ viewport: { width: 320, height: 568 }, hasTouch: true });

  test('scrolls a long live line by touch and keyboard without moving the board', async ({
    page,
  }) => {
    const longLine = 'e2e4 d7d5 e4d5 d8d5 b1c3 d5e5';
    await mockEngine(page, { line: `info depth 21 score cp 123450 pv ${longLine}` });
    await boot(page);
    const board = page.locator('.cg-wrap');
    const bounds = await board.boundingBox();
    await engineOpener(page).tap();

    const row = page.getByRole('group', { name: 'Suggested line previews' });
    const moves = row.getByRole('button');
    await expect(moves).toHaveCount(6);
    await page.evaluate(() => document.fonts.ready);
    expect(await row.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);

    const box = (await row.boundingBox())!;
    const touch = await page.context().newCDPSession(page);
    const y = box.y + box.height / 2;
    for (const [index, fraction] of [0.9, 0.65, 0.4, 0.15].entries()) {
      await touch.send('Input.dispatchTouchEvent', {
        type: index ? 'touchMove' : 'touchStart',
        touchPoints: [{ x: box.x + box.width * fraction, y }],
      });
    }
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await touch.detach();
    await expect.poll(() => row.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
    await expect.poll(() => boardLastMove(page)).toEqual([]);

    await moves.last().focus();
    await page.keyboard.press('Home');
    await expect(moves.first()).toBeFocused();
    await expect(moves.first().locator('.gt-engine-pv-move-number')).toBeInViewport({ ratio: 1 });
    await page.keyboard.press('End');
    await expect(moves.last()).toBeFocused();
    await expect(moves.last().locator('.gt-engine-pv-san')).toBeInViewport({ ratio: 1 });

    const offset = await row.evaluate((el) => el.scrollLeft);
    await page.evaluate(
      (pv) => window.emitEngineLine(`info depth 22 score cp 123451 pv ${pv} f1e2`),
      longLine,
    );
    await expect(page.getByTestId('engine-header-score')).toHaveText('+1,234.51');
    await expect(moves.last()).toBeFocused();
    expect(await row.evaluate((el) => el.scrollLeft)).toBe(offset);

    await page.evaluate(() => window.emitEngineLine('info depth 23 score cp 40 pv d2d4 d7d5'));
    await expect(row).toBeFocused();
    await expect.poll(() => boardLastMove(page)).toEqual([]);
    expect(await currentPath(page)).toBe('');
    expect(await board.boundingBox()).toEqual(bounds);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });

  test('keeps failure, Retry, pending and paused analysis stable and distinct from an even evaluation', async ({
    page,
  }) => {
    await mockEngine(page, { line: null, failFirst: true });
    await boot(page);

    const boardBounds = await page.locator('.cg-wrap').boundingBox();

    await engineOpener(page).focus();
    await page.keyboard.press('Enter');

    const pane = page.getByRole('complementary', { name: 'Engine', exact: true });

    await expect(pane).toBeFocused();
    await expect(pane.getByRole('status')).toHaveText('Analysis unavailable');

    const failed = await pane.boundingBox();

    await pane.getByRole('button', { name: 'Retry engine analysis' }).click();
    await expect(pane.getByRole('status')).toHaveText('Analyzing…');
    await expect(page.getByTestId('engine-header-score')).toHaveText('—');

    const bounds = await pane.boundingBox();

    expect(bounds).toEqual(failed);

    await page.getByRole('button', { name: 'Pause analysis', exact: true }).click();
    await expect(pane.getByRole('status')).toHaveText('Paused');
    expect(await pane.boundingBox()).toEqual(bounds);
    expect(await page.locator('.cg-wrap').boundingBox()).toEqual(boardBounds);

    await page.getByRole('button', { name: 'Resume analysis', exact: true }).click();
    await expect(pane.getByRole('status')).toHaveText('Analyzing…');

    await page.keyboard.press('Escape');
    await expect(engineOpener(page)).toBeFocused();
    await expect(pane).toHaveCount(0);
  });
});

test('resizing analysis preserves visible depth, the search, and board identity', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockEngine(page);
  await boot(page);
  await engineOpener(page).click();
  await expect(page.getByTestId('engine-header-score')).toHaveText('+0.40');

  const commands = await page.evaluate(() => window.engineCommands.length);

  const board = await page.locator('.cg-wrap').elementHandle();

  for (const [width, height] of [
    [491, 844],
    [492, 844],
    [493, 844],
    [768, 1024],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height });

    const pane = page.getByRole('complementary', { name: 'Engine', exact: true });

    await settleCamera(page);
    await expect(pane.getByRole('button', { name: 'Pause analysis' })).toBeInViewport();
    await expect(pane.locator('.gt-engine-depth')).toHaveText('depth21');
    expect(await page.evaluate(() => window.engineCommands.length)).toBe(commands);
  }

  expect(
    await board!.evaluate(
      (element) => element.isConnected && element === document.querySelector('.cg-wrap'),
    ),
  ).toBe(true);
});

test('opening and closing compact analysis preserves an unfinished manual zoom', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await mockEngine(page);
  await boot(page);
  await settleCamera(page);

  const scale = () =>
    page
      .locator('svg.touch-none > g[transform]')
      .evaluate((element) => new DOMMatrix(element.getAttribute('transform')!).a);

  const plus = page.getByRole('button', { name: 'Zoom in', exact: true });

  await plus.click();
  await plus.click();
  await plus.click();
  await engineOpener(page).click();
  await settleCamera(page);
  expect(await scale()).toBeCloseTo(1.3 ** 3, 5);

  await page.keyboard.press('e');
  await settleCamera(page);
  expect(await scale()).toBeCloseTo(1.3 ** 3, 5);
  expect(await currentPath(page)).toBe('');

  await page.getByRole('button', { name: 'Center current', exact: true }).click();
  await settleCamera(page);
  expect(await scale()).toBeCloseTo(1.3 ** 3, 5);

  const selected = (await page.locator('.gt-tree-node[data-current="true"]').boundingBox())!;
  const canvas = (await page.locator('svg.touch-none').boundingBox())!;

  expect(selected.y).toBeGreaterThanOrEqual(canvas.y);
  expect(selected.y + selected.height).toBeLessThanOrEqual(canvas.y + canvas.height);
});

test('loads the real bundled engine lazily, stays open with Theory, and stops when closed', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const commands: string[] = [];

    Object.assign(window, { engineCommands: commands });

    const post = Worker.prototype.postMessage;

    Worker.prototype.postMessage = function (message) {
      if (message === 'uci') {
        this.addEventListener('message', (event) => {
          if (typeof event.data === 'string' && event.data.startsWith('id name ')) {
            document.documentElement.dataset.engineIdentity = event.data;
          }
        });
      }

      if (typeof message === 'string') {
        commands.push(message);
      }

      return Reflect.apply(post, this, arguments);
    };
  });

  await boot(page);
  expect(page.workers()).toHaveLength(0);

  await page.keyboard.press('e');
  await expect(page.getByTestId('engine-header-score')).toHaveText(/^(?:[+-]\d|[-]?M\d)/, {
    timeout: 30_000,
  });
  expect(page.workers().length).toBeGreaterThan(0);
  await expect(page.locator('html')).toHaveAttribute(
    'data-engine-identity',
    /^id name Stockfish 19\b/,
  );
  expect(
    await page.evaluate(() => window.engineCommands.filter((command) => command.startsWith('go '))),
  ).toHaveLength(1);

  const commands = await page.evaluate(() => [...window.engineCommands]);
  await page.getByRole('button', { name: 'Show theory', exact: true }).click();
  await expect(page.getByRole('complementary', { name: 'Engine', exact: true })).toBeVisible();
  expect(await page.evaluate(() => window.engineCommands)).toEqual(commands);

  await page.getByRole('button', { name: 'Hide engine', exact: true }).click();
  expect(await page.evaluate(() => window.engineCommands.at(-1))).toBe('stop');
});

test.describe('short-screen engine', () => {
  test.use({ viewport: { width: 320, height: 568 }, hasTouch: true });

  test('keeps its height while filters, moves, errors, and Help resizing change the surroundings', async ({
    page,
  }) => {
    await mockEngine(page, { failFirst: true });
    await boot(page, { minimap: 'expanded' });

    const origin = (await page.locator('.cg-wrap').boundingBox())!;

    await engineOpener(page).tap();
    await expect(page.getByText('Analysis unavailable', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Retry engine analysis' }).tap();
    await expect(page.getByTestId('engine-header-score')).toHaveText('+0.40');

    await settleCamera(page);

    await expect
      .poll(async () => {
        const scene = (await page.locator('svg.touch-none').boundingBox())!;
        const parent = (await page.locator('.gt-treeview-canvas').boundingBox())!;

        return Math.abs(scene.height - parent.height) < 0.5;
      })
      .toBe(true);

    await settleCamera(page);

    const pane = (await page.locator('.gt-engine-pane').boundingBox())!;
    const selected = (await page.locator('.gt-tree-node[data-current="true"]').boundingBox())!;

    const rail = (await page.getByTestId('engine-eval-bar').boundingBox())!;

    expect(pane.y + pane.height).toBeLessThanOrEqual(rail.y);
    expect(selected.height).toBeGreaterThanOrEqual(43.9);

    const treeBounds = (await page.locator('svg.touch-none').boundingBox())!;

    expect(selected.y).toBeGreaterThanOrEqual(treeBounds.y);
    expect(selected.y + selected.height).toBeLessThanOrEqual(treeBounds.y + treeBounds.height);

    for (const control of await treeControlBounds(page)) {
      expect(
        selected.x + selected.width <= control.x ||
          selected.y + selected.height <= control.y ||
          selected.x >= control.x + control.width ||
          selected.y >= control.y + control.height,
      ).toBe(true);
    }

    const map = page.getByRole('button', { name: 'Exploration map', exact: true });

    await expect(map).toBeVisible();
    expect(
      (await page.getByRole('button', { name: 'Zoom in', exact: true }).boundingBox())!.height,
    ).toBeGreaterThanOrEqual(24);

    expect((await page.locator('.cg-wrap').boundingBox())!.y).toBe(origin.y);

    const instrument = await page.getByTestId('board-hud-region').boundingBox();

    await moveOptions(page).tap();
    await expect(page.locator('.gt-child-list')).not.toBeVisible();
    expect(await page.getByTestId('board-hud-region').boundingBox()).toEqual(instrument);
    expect(await page.locator('.cg-wrap').boundingBox()).toEqual(origin);

    await moveOptions(page).tap();
    await expect(page.getByRole('button', { name: 'Pause analysis' })).toBeVisible();

    await engineOpener(page).tap();
    await expect(map).toBeVisible();
    await expect(map).toBeEnabled();
    await expect(page.getByTestId('minimap-svg')).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('gtMinimapCollapsed'))).toBe('0');

    await boardMove(page, 'e2e4', true);
    await engineOpener(page).tap();
    await openHelp(page, true);
    await page.setViewportSize({ width: 844, height: 390 });
    await page.getByRole('button', { name: 'Done' }).tap();
    await expect(page.locator('.gt-engine-pane')).toBeVisible();

    await settleCamera(page);

    const canvas = (await page.locator('svg.touch-none').boundingBox())!;
    const current = (await page.locator('.gt-tree-node[data-current="true"]').boundingBox())!;

    expect(current.x).toBeGreaterThanOrEqual(canvas.x);
    expect(current.y + current.height).toBeLessThanOrEqual(canvas.y + canvas.height);

    await page.keyboard.press('e');
    await expect(engineOpener(page)).toBeFocused();

    await boardMove(page, 'e7e5', true);
  });
});

for (const width of [320, 1280]) {
  test.describe(`engine interactions ${width}`, () => {
    test.use({ viewport: { width, height: width === 320 ? 568 : 800 }, hasTouch: width === 320 });

    test('keeps hints tied to visible analysis and previews PV moves without navigating', async ({
      page,
    }) => {
      await mockEngine(page);
      await boot(page, { theme: width === 320 ? 'dark' : 'light' });
      await engineOpener(page).click();
      await expect(page.getByTestId('engine-header-score')).toHaveText('+0.40');

      const arrows = page.locator('.cg-wrap svg.cg-shapes line');

      await expect(arrows).toHaveCount(1);

      await page.getByRole('button', { name: 'Pause analysis' }).click();
      await expect(arrows).toHaveCount(1);

      await engineOpener(page).click();
      await expect(arrows).toHaveCount(0);

      await engineOpener(page).click();

      const moves = page
        .getByRole('group', { name: 'Suggested line previews' })
        .getByRole('button');

      await expect(moves.first()).toBeVisible();

      if (width === 320) {
        await moves.first().tap();
      } else {
        await moves.first().focus();
        await page.keyboard.press('Enter');
      }

      await expect.poll(() => boardLastMove(page)).toEqual(['e2', 'e4']);

      await page.keyboard.press('ArrowRight');
      await expect(moves.nth(1)).toBeFocused();
      await expect.poll(() => boardLastMove(page)).toEqual(['e5', 'e7']);
      expect(await currentPath(page)).toBe('');

      await page.keyboard.press('Escape');
      await expect.poll(() => boardLastMove(page)).toEqual([]);
      await expect(engineOpener(page)).toHaveAttribute('aria-pressed', 'true');

      await page.keyboard.press('Escape');
      await expect(engineOpener(page)).toBeFocused();
      await expect(arrows).toHaveCount(0);
    });
  });
}

test('keeps completed analysis and its tree suggestion together when revisiting a position', async ({
  page,
}) => {
  await mockEngine(page, { line: null });
  await boot(page);
  await engineOpener(page).click();
  await expect
    .poll(() => page.evaluate(() => window.engineCommands.includes('go depth 30')))
    .toBe(true);
  const emit = (line: string) => page.evaluate((line) => window.emitEngineLine(line), line);
  const marker = page.locator('.gt-tree-node[data-engine-suggestion]');
  const score = page.getByTestId('engine-header-score');
  const pane = page.getByRole('complementary', { name: 'Engine', exact: true });
  const treePosition = page.getByRole('button', { name: 'Explore e4', exact: true });
  await emit('info depth 10 score cp 40 pv e2e4 e7e5');
  await expect(marker).toHaveAttribute('data-id', 'e2e4');
  await expect(treePosition).toHaveAccessibleDescription(/Engine suggestion/);
  await expect(treePosition.locator('.gt-tree-engine-mark')).toBeVisible();

  await emit('info depth 15 score cp 45 pv a2a3');
  await expect(marker).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Explore a3', exact: true })).toHaveCount(0);

  await emit('info depth 30 score cp 55 pv d2d4 d7d5');
  await pane.getByRole('button', { name: 'Pause analysis' }).focus();
  await emit('bestmove d2d4');
  await expect(pane).toBeFocused();
  await expect(pane.getByRole('status')).toHaveText('Complete');
  await expect(pane.getByRole('button', { name: 'Pause analysis' })).toHaveCount(0);
  await expect(marker).toHaveAttribute('data-id', 'd2d4');
  await expect(score).toHaveText('+0.55');
  await expect(pane.locator('.gt-engine-depth')).toHaveText('depth30');

  await treePosition.click();
  await expect(marker).toHaveCount(0);
  await expect(score).toHaveText('—');
  await emit('info depth 8 score cp 20 pv e7e5');
  await expect(marker).toHaveAttribute('data-id', 'e2e4,e7e5');
  await page.getByRole('button', { name: 'Explore starting position', exact: true }).click();
  await expect(score).toHaveText('+0.55');
  await expect(marker).toHaveAttribute('data-id', 'd2d4');
  await expect(pane.getByRole('button', { name: 'Pause analysis' })).toBeVisible();
  await emit('info depth 8 score cp 10 pv e2e4');
  await expect(score).toHaveText('+0.55');
  await expect(marker).toHaveAttribute('data-id', 'd2d4');

  await engineOpener(page).click();
  await expect(marker).toHaveCount(0);
});
