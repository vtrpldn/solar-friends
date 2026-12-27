import assert from 'node:assert/strict';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';
import {village,seedSave} from './fixtures.mjs';
const {s}=village({buildings:['garden','kitchen']});
s.view={speed:1,paused:true,position:[30,35,30],target:[0,0,0],zoom:1};
const server=await serve(),browser=await launchBrowser();
try {
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  const loc=selector=>page.locator(selector);
  await seedSave(page,s);
  await page.goto('http://127.0.0.1:'+server.address().port+'/v2/?mode=story');
  await loc('#lens-toggle').click();
  await loc('[data-lens="chains"]').click();
  const summary=loc('#lens-results summary'),list=loc('#lens-list');
  await summary.click();
  const logs=list.getByText(/Upstream source: logs/);
  await logs.first().waitFor({timeout:6000});
  await loc('#lens-filter').selectOption('greens');
  await list.getByText(/Shared supplies.*greens/).waitFor({timeout:6000});
  async function checkGreens(){
    assert.equal(await logs.count(),0);
    assert.equal(await list.getByText(/Potential producer/).count(),1);
    assert.equal(await list.getByText(/Consumer/).count(),1);
    assert.equal(await list.locator('button').count(),3,'garden, kitchen and shared supplies');
    assert.match(await loc('#lens-count').innerText(),/^3 locations/);
  }
  await checkGreens();
  await summary.click();
  await summary.click();
  await checkGreens();
  await loc('#lens-filter').selectOption('wood');
  await logs.first().waitFor({timeout:6000});
} finally {
  await browser.close();
  server.close();
}
