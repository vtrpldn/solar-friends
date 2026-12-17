import assert from 'node:assert/strict';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';
import {SANDBOX_SAVE} from '../web/v02/weekend/modes.js';

// New-game flows run in an isolated browser context with empty save slots.
const server=await serve(0);
const root=`http://127.0.0.1:${server.address().port}/v2/`;
let browser;
try {
  browser=await launchBrowser();
  const page=await browser.newPage({viewport:{width:1366,height:768}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error' && /WebGL|GLSL|shader/i.test(m.text()))errors.push(m.text());});
  await page.goto(root+'menu.html');
  assert(await page.locator('#story-description').isVisible());
  assert(await page.locator('#sandbox-description').isVisible());
  await page.locator('#saved-villages').click();
  assert.equal(await page.locator('.save-list [data-autosave]').count(),2);
  assert(await page.locator('.save-current').isHidden());
  await page.locator('.save-close').click();
  // A failed autosave is still exportable, and starting fresh still needs consent.
  await page.evaluate(key => localStorage.setItem(key,'{broken'), SANDBOX_SAVE);
  await page.locator('#saved-villages').click();
  const damaged = page.locator('[data-autosave="sandbox"]');
  assert.match(await damaged.innerText(), /Cannot load/);
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    damaged.getByRole('button',{name:'Export save'}).click(),
  ]);
  let bytes = '';
  for await (const chunk of await download.createReadStream()) bytes += chunk;
  assert.equal(bytes,'{broken');
  await page.locator('.save-close').click();
  await page.locator('[data-start="sandbox"]').click();
  assert.equal(await page.locator('#setup-title').innerText(),'New sandbox');
  assert.equal(await page.locator('#setup-preset').inputValue(),'balanced');
  assert(await page.locator('#setup-seed').isHidden());
  await page.locator('#setup-details > summary').click();
  assert(await page.locator('#setup-supplies').isDisabled());
  await page.locator('#setup-preset').selectOption('remote');
  assert.equal(await page.locator('#setup-town').inputValue(),'remote');
  await page.locator('#setup-preset').selectOption('balanced');
  assert.equal(await page.locator('#setup-town').inputValue(),'drive');
  const type=page.locator('#setup-coast');
  assert.equal(await type.inputValue(),'ocean');
  await page.locator('#setup-seed').fill('17');
  const preview=page.locator('#land-preview'), reach=page.locator('#setup-ocean-reach');
  assert(await reach.isVisible());
  assert.equal(await reach.inputValue(),'15');
  assert.equal(await reach.getAttribute('max'),'40');
  assert.match(await preview.getAttribute('aria-label'),/15% ocean/);
  const original=await preview.screenshot();
  await reach.press('End');
  assert.equal(await reach.inputValue(),'40');
  assert.match(await preview.getAttribute('aria-label'),/40% ocean/);
  assert(!original.equals(await preview.screenshot()),'the same seed redraws with a deeper ocean');
  await type.selectOption('inland');
  assert(await reach.isHidden());
  assert.match(await preview.getAttribute('aria-label'),/Inland/);
  await type.selectOption('ocean');
  await page.locator('#established').click();
  assert.equal(await page.locator('#village-name').innerText(),'Paraty');
  await page.locator('#village-photo').evaluate(img=>img.decode());
  assert.equal(await reach.getAttribute('max'),'32');
  assert.equal(await reach.inputValue(),'32');
  assert.match(await page.locator('#village-preview').getAttribute('aria-label'),/32% ocean/);
  await page.locator('#fresh-land').click();
  assert.equal(await reach.inputValue(),'40','the village limit preserves the fresh plot choice');
  await page.locator('#established').click();
  await page.locator('#setup-start').click();
  await page.locator('#cancel-new').click();
  assert.equal(await page.evaluate(key=>localStorage.getItem(key),SANDBOX_SAVE),'{broken');
  await page.locator('#setup-start').click();
  await page.locator('#confirm-new').click();
  await page.waitForURL(/mode=sandbox/);
  const tide=page.locator('#ocean-view');
  await tide.click();
  const extent=page.locator('#coast-extent');
  assert.match(await extent.innerText(),/32%/);
  await page.locator('#locate-bed').click();
  assert.match(await page.locator('#selected-name').innerText(),/Shellfish bed/);
  const action=page.locator('#queue-production');
  assert.match(await action.innerText(),/Gather shellfish|Queue for low tide/);
  await action.click();
  await page.locator('#production-activity').waitFor();
  await page.reload();
  for(const [button,hint,rotates] of [
    ['#site-pier', /pier snaps to the shoreline/i, false],
    ['#site-tidal', /highlighted strip for tidal power/i, true],
    ['#site-pump', /highlighted squares reach the sea/i, true],
  ]){
    await tide.click();
    assert.match(await extent.innerText(),/32%/,'ocean reach survives reload');
    await page.locator(button).click();
    await page.locator('#message').filter({hasText:hint}).waitFor();
    assert(await page.locator('#coast-info').isHidden());
    assert.equal(await page.locator('#rotate-placement').isVisible(),rotates);
    await page.locator('#cancel').click();
  }
  await page.locator('#almanac-menu > summary').click();
  await page.locator('[data-manage="water"]').first().click();
  assert.match(await page.locator('#connection-hint').innerText(),/Seawater filters/);

  await page.goto(root+'menu.html');
  await page.locator('[data-start="story"]').click();
  assert.equal(await page.locator('#setup-title').innerText(),'New story');
  assert(await page.locator('#setup-seed').isHidden());
  await type.selectOption('inland');
  await page.locator('#established').click();
  assert(await reach.isHidden());
  assert(await page.locator('#village-preview').isHidden());
  await page.locator('#setup-start').click();
  await page.waitForURL(/mode=story/);
  await page.locator('#build-field').waitFor({state:'attached'});
  assert(await tide.isHidden());
  assert(await page.locator('#coast-view').isHidden());
  await page.goto(root+'?nature-preview=coast&land-seed=17&ocean-reach=32&harbor');
  await tide.click();
  assert.match(await extent.innerText(),/32%/);
  assert.match(await page.locator('#fish-stock').innerText(),/5 kg reserved/);
  assert.match(await page.locator('#net-window').innerText(),/closes/);
  await page.locator('#locate-pier').click();
  assert.match(await page.locator('#selected-name').innerText(),/Fishing pier/);
  assert.match(await page.locator('#production-activity').innerText(),/High-tide net/);
  assert.equal(await page.locator('#production').inputValue(),'tide_net');
  assert(await page.locator('#production').isDisabled());
  await page.keyboard.press('3');
  const follow=page.locator('#follow-canoe');
  await follow.waitFor({state:'visible'});
  await page.keyboard.press('1');
  await follow.click();
  assert.equal(await follow.innerText(),'Stop following');
  await follow.click();
  assert.equal(await follow.innerText(),'Follow canoe');
  assert.deepEqual(errors,[]);
  console.log('PASS ocean reach, village cap, previews, shellfish work, reload, pier, tidal and pump placement, water panel and inland start');
} finally {
  await browser?.close();
  server.close();
}
