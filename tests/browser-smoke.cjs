'use strict';

const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const BASE = (process.env.BASE_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

async function authenticatePage(page, credentials, register = false) {
  await page.locator('#cmcAccountOverlay').waitFor({ state: 'attached' }).catch(() => {});
  if (register) await page.locator('#cmcRegisterTab').click();
  const form = register ? '#cmcRegisterForm' : '#cmcSignInForm';
  await page.locator(form + ' [name="username"]').fill(credentials.username);
  if (register) await page.locator('#cmcRegisterForm [name="displayName"]').fill('Browser QA');
  await page.locator(form + ' [name="password"]').fill(credentials.password);
  await page.locator(form + ' button[type="submit"]').click();
  await page.locator('#cmcAccountProfile').waitFor({ state: 'visible', timeout: 10000 });
  await page.locator('#cmcAccountClose').click();
}
async function launchPage(browser, contextOptions = {}, credentials, register = false) {
  const context = await browser.newContext(contextOptions);
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.locator('#board .square').nth(63).waitFor({ state: 'attached', timeout: 15000 });
  assert.equal(await page.locator('#board .square').count(), 64, 'board should contain 64 squares');
  await authenticatePage(page, credentials, register);
  return { context, page, pageErrors };
}

async function waitForWhitePawn(page) {
  await page.locator('.square[data-sq="36"] .piece-img[alt="White Pawn"]:not([hidden])')
    .waitFor({ state: 'visible', timeout: 10000 });
}

async function waitForMoveCount(page, expectedMoves, timeoutMs = 10000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const value = (await page.locator('#moveCount').textContent()) || '';
    if (new RegExp('·\\s*' + expectedMoves + '\\b').test(value)) return;
    await delay(100);
  }
  throw new Error('Timed out waiting for ' + expectedMoves + ' moves in #moveCount.');
}

async function waitForText(page, selector, expected, timeoutMs = 5000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const value = (await page.locator(selector).textContent().catch(() => '')) || '';
    if (value.includes(expected)) return value;
    await delay(80);
  }
  throw new Error('Timed out waiting for text "' + expected + '" in ' + selector + '.');
}

async function waitForFocusedSquare(page, expectedSquare, timeoutMs = 5000) {
  const deadline = Date.now() + timeoutMs;
  let lastFocused = null;
  while (Date.now() < deadline) {
    lastFocused = await page.locator('.square.controller-focus').first().getAttribute('data-sq').catch(() => null);
    if (lastFocused === String(expectedSquare)) return;
    await delay(80);
  }
  throw new Error('Controller focus expected square ' + expectedSquare + ' but last focused square was ' + lastFocused + '.');
}

async function run() {
  const browser = await chromium.launch({ headless: true });
  const credentials = { username: ('bqa' + Date.now().toString(36)).slice(0, 18), password: 'Browser-Smoke-Only-2026!' };
  try {
    // Desktop mouse input and a complete CPU reply.
    {
      const { context, page, pageErrors } = await launchPage(browser, { viewport: { width: 1440, height: 960 } }, credentials, true);
      await page.locator('.square[data-sq="52"]').click();
      await page.locator('.square[data-sq="36"]').click();
      await waitForWhitePawn(page);
      await waitForMoveCount(page, 2);
      assert.deepEqual(pageErrors, [], 'desktop should not emit browser runtime errors');
      await context.close();
    }

    // Mobile viewport with touch-style taps.
    {
      const { context, page, pageErrors } = await launchPage(browser, {
        viewport: { width: 390, height: 844 },
        screen: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 2
      }, credentials);
      const board = await page.locator('#board').boundingBox();
      assert.ok(board && board.width <= 390, 'mobile board should fit the viewport');
      await page.locator('.square[data-sq="52"]').tap();
      await page.locator('.square[data-sq="36"]').tap();
      await waitForWhitePawn(page);
      assert.deepEqual(pageErrors, [], 'mobile should not emit browser runtime errors');
      await context.close();
    }

    // Keyboard navigation: Enter selects e2, arrows move to e4, Enter commits.
    {
      const { context, page, pageErrors } = await launchPage(browser, {}, credentials);
      await page.keyboard.press('Enter');
      await page.keyboard.press('ArrowUp');
      await page.keyboard.press('ArrowUp');
      await page.keyboard.press('Enter');
      await waitForWhitePawn(page);
      assert.deepEqual(pageErrors, [], 'keyboard path should not emit browser runtime errors');
      await context.close();
    }

    // Standard Gamepad API mock. The init script supplies a browser-level device
    // and sends the same button states a physical standard-mapped controller sends.
    {
      const context = await browser.newContext({ viewport: { width: 1440, height: 960 } });
      const page = await context.newPage();
      const pageErrors = [];
      page.on('pageerror', error => pageErrors.push(error.message));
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
        Object.defineProperty(navigator, 'getGamepads', {
          configurable: true,
          value: () => [pad]
        });
        window.addEventListener('load', () => {
          const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
          const press = async index => {
            pad.buttons[index].pressed = true;
            pad.buttons[index].value = 1;
            await wait(90);
            pad.buttons[index].pressed = false;
            pad.buttons[index].value = 0;
            await wait(190);
          };
          setTimeout(async () => {
            // Allow the game to initialise its Gamepad polling loop first.
            await press(0);  // A: select e2
            await press(12); // D-pad up: e3
            await press(12); // D-pad up: e4
            await press(0);  // A: move e2-e4
          }, 250);
        }, { once: true });
      });
      await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.locator('#board .square').nth(63).waitFor({ state: 'attached', timeout: 15000 });
      await authenticatePage(page, credentials, false);
      await waitForText(page, '#controllerStatus', 'Controller connected');
      await waitForWhitePawn(page);
      await page.locator('[data-side="b"]').click();
      await waitForFocusedSquare(page, 12);
      assert.deepEqual(pageErrors, [], 'gamepad path should not emit browser runtime errors');
      await context.close();
    }

    console.log('V16 authenticated browser checks passed: desktop mouse, mobile touch, keyboard navigation, virtual Gamepad API, black-side cursor and CPU response.');
  } finally {
    await browser.close();
  }
}

run().catch(error => {
  console.error(error);
  process.exit(1);
});
