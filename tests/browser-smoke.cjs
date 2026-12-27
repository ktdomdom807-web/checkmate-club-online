'use strict';

const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const BASE = (process.env.BASE_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

async function launchPage(browser, contextOptions = {}) {
  const context = await browser.newContext(contextOptions);
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.locator('#board .square').nth(63).waitFor({ state: 'attached', timeout: 15000 });
  assert.equal(await page.locator('#board .square').count(), 64, 'board should contain 64 squares');
  return { context, page, pageErrors };
}

async function waitForWhitePawn(page) {
  await page.waitForFunction(() => {
    const piece = document.querySelector('.square[data-sq="36"] .piece-img');
    return piece && !piece.hidden && piece.alt === 'White Pawn';
  }, null, { timeout: 10000 });
}

async function run() {
  const browser = await chromium.launch({ headless: true });
  try {
    // Desktop mouse path and the CPU's reply.
    {
      const { context, page, pageErrors } = await launchPage(browser, { viewport: { width: 1440, height: 960 } });
      await page.locator('.square[data-sq="52"]').click();
      await page.locator('.square[data-sq="36"]').click();
      await waitForWhitePawn(page);
      await page.waitForFunction(() => {
        const moves = document.querySelector('#moveCount')?.textContent || '';
        return /2|round|move/i.test(moves) && document.querySelectorAll('.square .piece-img:not([hidden])').length >= 32;
      }, null, { timeout: 10000 });
      assert.deepEqual(pageErrors, [], 'desktop should not emit browser runtime errors');
      await context.close();
    }

    // Mobile viewport and touch-style taps, plus overflow protection.
    {
      const { context, page, pageErrors } = await launchPage(browser, {
        viewport: { width: 390, height: 844 },
        screen: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 2
      });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      assert.ok(overflow <= 1, 'mobile page should not overflow horizontally');
      await page.locator('.square[data-sq="52"]').tap();
      await page.locator('.square[data-sq="36"]').tap();
      await waitForWhitePawn(page);
      assert.deepEqual(pageErrors, [], 'mobile should not emit browser runtime errors');
      await context.close();
    }

    // Keyboard navigation: Enter selects e2, arrows move to e4, Enter commits.
    {
      const { context, page, pageErrors } = await launchPage(browser);
      await page.keyboard.press('Enter');
      await page.keyboard.press('ArrowUp');
      await page.keyboard.press('ArrowUp');
      await page.keyboard.press('Enter');
      await waitForWhitePawn(page);
      assert.deepEqual(pageErrors, [], 'keyboard path should not emit browser runtime errors');
      await context.close();
    }

    // Standard Gamepad API mock: A selects/plays and D-pad navigates.
    {
      const { context, page, pageErrors } = await launchPage(browser);
      await page.addInitScript(() => {
        const pad = {
          id: 'V15 automated standard gamepad',
          index: 0,
          connected: true,
          mapping: 'standard',
          timestamp: 0,
          axes: [0, 0],
          buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 }))
        };
        window.__v15TestPad = pad;
        Object.defineProperty(navigator, 'getGamepads', {
          configurable: true,
          value: () => [pad]
        });
      });
      // init script is applied to new documents, so reload into the mocked gamepad environment.
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.locator('#board .square').nth(63).waitFor({ state: 'attached' });
      await page.waitForFunction(() => document.querySelector('#controllerStatus')?.textContent.includes('Controller connected') ||
        document.querySelector('#controllerStatus')?.textContent.includes('เชื่อมต่อจอยแล้ว'), null, { timeout: 5000 });
      await page.evaluate(async () => {
        const pad = window.__v15TestPad;
        const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
        const press = async index => {
          pad.buttons[index].pressed = true;
          pad.buttons[index].value = 1;
          await wait(90);
          pad.buttons[index].pressed = false;
          pad.buttons[index].value = 0;
          await wait(190);
        };
        await press(0);  // A: select e2
        await press(12); // D-pad up: e3
        await press(12); // D-pad up: e4
        await press(0);  // A: move e2-e4
      });
      await waitForWhitePawn(page);
      await page.locator('[data-side="b"]').click();
      await page.waitForFunction(() => document.querySelector('.square[data-sq="12"]')?.classList.contains('controller-focus'), null, { timeout: 5000 });
      assert.deepEqual(pageErrors, [], 'gamepad path should not emit browser runtime errors');
      await context.close();
    }

    console.log('V15 browser checks passed: desktop mouse, mobile touch, keyboard navigation, virtual Gamepad API, black-side cursor and CPU response.');
  } finally {
    await browser.close();
  }
}

run().catch(error => {
  console.error(error);
  process.exit(1);
});
