import assert from 'node:assert/strict';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';
import {village, seedSave} from './fixtures.mjs';

const server = await serve();
let browser;
try {
  browser = await launchBrowser();
  for (const text of ['standard', 'large']) {
    const page = await browser.newPage({viewport: {width: 1024, height: 660}});
    const {s} = village({seed: 0});
    s.view = {speed: 1, paused: true, position: [20,35,20], target: [1,2,3], zoom: 2};
    await seedSave(page, s, {once: true});
    await page.addInitScript(text => localStorage.setItem('solar-friends.accessibility', JSON.stringify({text})), text);
    await page.goto('http://127.0.0.1:' + server.address().port + '/v2/?mode=story');
    const pane = page.locator('#resident-detail');
    const click = name => page.getByRole('button', {name, exact: true}).click();
    const atTop = async () => {
      assert.equal(await pane.locator('h2').innerText(), 'Iara');
      assert.equal(await pane.evaluate(e => e.scrollTop), 0, text);
    };
    await page.locator('[data-panel-toggle="people"]:visible').first().click();
    await click('View Bento');
    await click('Story');
    await pane.evaluate(e => e.scrollTop = e.scrollHeight);
    await click('View Iara');
    await atTop();
    // Leave the tabs reachable while scrolling the identity out of view.
    assert(await pane.evaluate(e => {
      e.scrollTop = 88;
      const top = e.getBoundingClientRect().top;
      return e.querySelector('h2').getBoundingClientRect().bottom < top &&
        e.querySelector('.resident-tabs').getBoundingClientRect().top >= top;
    }));
    await click('Overview');
    await atTop();
    assert(await pane.locator('.resident-tabs [aria-pressed=true]').evaluate(e => e === document.activeElement));
    await page.keyboard.press('Escape');
    await page.locator('#people').waitFor({state: 'hidden'});
    await page.keyboard.press('n');
    await page.locator('#people').waitFor();
    await atTop();
    await page.close();
  }
} finally {
  await browser?.close();
  server.close();
}
