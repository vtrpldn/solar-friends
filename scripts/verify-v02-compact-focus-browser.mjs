import assert from 'node:assert/strict';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';

const server = await serve();
let browser;
try {
  browser = await launchBrowser();
  const page = await browser.newPage({viewport: {width: 1024, height: 660}});
  await page.addInitScript(() => localStorage.setItem('solar-friends.accessibility', JSON.stringify({text: 'large'})));
  await page.goto('http://127.0.0.1:' + server.address().port + '/v2/?utilities-preview&interactions&lighting-hour=12');
  await page.waitForSelector('.time [data-panel=finances] b');
  const press = key => page.keyboard.press(key);
  async function focused(selector, container) {
    assert(await page.evaluate(([selector, container]) => {
      const active = document.activeElement;
      if (!active.matches(selector)) return false;
      const rect = active.getBoundingClientRect();
      const bounds = document.querySelector(container).getBoundingClientRect();
      return rect.top >= bounds.top && rect.bottom <= bounds.bottom &&
        rect.left >= bounds.left && rect.right <= bounds.right;
    }, [selector, container]), selector + ' has visible focus in ' + container);
  }

  await press('b');
  await page.locator('#build-categories button:last-child').focus();
  await press('Escape');
  await press('b');
  await focused('#build-categories [aria-pressed=true]', '#build-categories');
  await press('Escape');
  await press('v');
  await focused('#show-controls', '.view-menu .controls');
  await press('Enter');
  await focused('#close-controls', '#controls-dialog');
  for (const key of ['Tab', 'Shift+Tab']) {
    await page.locator('#controls-dialog').evaluate(e => e.scrollTop = e.scrollHeight);
    await press(key);
    await focused('#close-controls', '#controls-dialog');
  }
  await press('Escape');
  await focused('#show-controls', '.view-menu .controls');
  await press('Escape');
  await focused('.view-menu > summary', 'footer');

  const summary = page.locator('details:has(#open-album) > summary');
  await summary.press('Enter');
  await page.locator('#open-album').press('Enter');
  await focused('.snapshot', '#photo-album');
  await press('Shift+Tab');
  await focused('.close-album', '#photo-album');
  await press('Tab');
  await focused('.snapshot', '#photo-album');
  await press('Escape');
  assert(await summary.evaluate(e => e === document.activeElement));

  await press('v');
  await page.locator('#accessibility').press('Enter');
  await page.locator('#accessibility-dialog select[name=scale]').selectOption('120');
  await press('Escape');
  await page.locator('#copy-diagnostics').focus();
  await press('Escape');
  await press('v');
  await focused('#show-controls', '.view-menu .controls');
} finally {
  await browser?.close();
  server.close();
}
