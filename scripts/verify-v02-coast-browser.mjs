import assert from 'node:assert/strict';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';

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
  await page.locator('[data-start="sandbox"]').click();
  const type=page.locator('#setup-coast');
  assert.equal(await type.inputValue(),'ocean');
  await page.locator('#setup-seed').fill('17');
  const preview=page.locator('#land-preview');
  assert.match(await preview.getAttribute('aria-label'),/ocean/);
  await type.selectOption('inland');
  assert.match(await preview.getAttribute('aria-label'),/Inland/);
  await type.selectOption('ocean');
  await page.locator('#established').click();
  await page.locator('#setup-start').click();
  await page.waitForURL(/mode=sandbox/);
  const tide=page.locator('#ocean-view');
  await tide.click();
  await page.locator('#locate-bed').click();
  assert.match(await page.locator('#selected-name').innerText(),/Shellfish bed/);
  const action=page.locator('#queue-production');
  assert.match(await action.innerText(),/Gather shellfish|Queue for low tide/);
  await action.click();
  await page.locator('#production-activity').waitFor();
  await page.reload();
  await tide.click();
  await page.locator('#site-pump').click();
  await page.locator('#message').filter({hasText:'Highlighted squares reach the sea'}).waitFor();
  await page.locator('#cancel').click();
  await page.locator('[data-manage="water"]').first().click();
  assert.match(await page.locator('#connection-hint').innerText(),/Seawater filters/);

  await page.goto(root+'menu.html');
  await page.locator('[data-start="story"]').click();
  await type.selectOption('inland');
  await page.locator('#established').click();
  await page.locator('#setup-start').click();
  await page.waitForURL(/mode=story/);
  await page.locator('#build-field').waitFor({state:'attached'});
  assert(await tide.isHidden());
  assert(await page.locator('#coast-view').isHidden());
  assert.deepEqual(errors,[]);
  console.log('PASS coastal setup, estuary navigation, shellfish work, reload, pump placement, water panel and inland start');
} finally {
  await browser?.close();
  server.close();
}
