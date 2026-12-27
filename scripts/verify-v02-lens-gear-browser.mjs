import assert from 'node:assert/strict';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';
import {seedSave, village} from './fixtures.mjs';
import {prepareCamp, pitchGear, PROJECTS} from '../web/v02/weekend/simulation.js';
import {ensureNaturalLand} from '../web/v02/weekend/natural-resources.js';

// Mark just the first tent so the game is running with the gear tray still open.
const {s} = village({camp:false, seed:42});
prepareCamp(s);
ensureNaturalLand(s, PROJECTS);
assert(pitchGear(s, 0, {x:s.stock.x+6, z:s.stock.z+6, rotation:0}));
const browser = await launchBrowser(), server = await serve();
try {
  const page = await browser.newPage({viewport:{width:1440,height:900}});
  await seedSave(page, s);
  await page.goto('http://127.0.0.1:'+server.address().port+'/v2/?mode=story');
  await page.click('#lens-toggle');
  await page.click('[data-lens=ecology]');
  await page.click('#lens-results summary');
  await page.locator('#lens-list button').filter({hasText:'Earth deposit'}).first().click();
  await page.waitForSelector('#selection');
  assert.match(await page.innerText('#selected-name'), /Earth deposit/);
  assert.match(await page.innerText('#lens-key'), /Natural resources/);
  const tray = page.locator('#gear-tray'), inspector = page.locator('#selection');
  for (const [width,height] of [[1440,900],[1000,750]]) {
    await page.setViewportSize({width,height});
    for (const expanded of [true,false]) {
      assert.equal(await tray.evaluate(e=>e.open), expanded);
      const gear = await tray.boundingBox(), detail = await inspector.boundingBox();
      assert(gear.y + gear.height <= detail.y, 'gear does not cover the inspector');
      assert(detail.y + detail.height <= (await page.locator('footer').boundingBox()).y, 'inspector fits above dock');
      await page.locator('#close-selection').click({trial:true});
      if (expanded) await tray.locator('select').click({trial:true});
      await tray.locator('summary').click();
    }
  }
  await page.click('#lens-off');
  assert((await inspector.boundingBox()).x > 500, 'inspector returns to the right');
  assert(await tray.evaluate(e=>e.open), 'gear remains expanded');
  console.log('PASS Ecology deposit inspection leaves Camp gear and inspector accessible');
} finally {
  await browser.close();
  server.close();
}
