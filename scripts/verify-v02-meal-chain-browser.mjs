import assert from 'node:assert/strict';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';
import {village,seedSave} from './fixtures.mjs';
import {ensureNaturalLand} from '../web/v02/weekend/natural-resources.js';
import {PROJECTS} from '../web/v02/weekend/simulation.js';

const {s,sites}=village({buildings:['camp-kitchen','garden','kitchen']});
ensureNaturalLand(s,PROJECTS);
// A player builds these sites after the wild land has been generated.
s.projects=[...s.projects.filter(p=>!sites.includes(p)),...sites];
s.view={speed:1,paused:true,position:[30,35,30],target:[0,0,0],zoom:1};
const server=await serve(),browser=await launchBrowser();
try {
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  page.setDefaultTimeout(10000);
  const loc=selector=>page.locator(selector);
  await seedSave(page,s);
  await page.goto('http://127.0.0.1:'+server.address().port+'/v2/?mode=story');
  await loc('#lens-toggle').click();
  await loc('[data-lens="chains"]').click();
  const summary=loc('#lens-results summary'),list=loc('#lens-list');
  await summary.click();
  const show=async material=>{
    await loc('#lens-filter').selectOption(material);
    await list.getByText(new RegExp('Shared supplies.*'+material+':')).waitFor();
    return list.evaluate(el=>{
      const rows=[...el.children],top=el.getBoundingClientRect().top;
      return {count:rows.length,scroll:el.scrollTop,logs:rows.filter(b=>b.textContent.includes('Upstream source: logs')).length,
        visible:rows.filter(b=>b.getBoundingClientRect().top>=top && b.getBoundingClientRect().bottom<=top+el.clientHeight).map(b=>b.textContent)};
    });
  };
  const wood=await show('wood');
  assert(wood.logs>100,'fixture needs a long list of log sources');
  await list.evaluate(el=>el.scrollTop=el.scrollHeight);
  const meals=await show('meals');
  assert.equal(meals.scroll,0);
  assert.equal(meals.logs,wood.logs,'camp cooking still traces back to logs');
  assert.equal(meals.visible.filter(row=>row.includes('Potential producer')).length,2);
  await summary.click();
  await summary.click();
  await list.evaluate(el=>el.scrollTop=el.scrollHeight);
  const logs=await show('logs');
  assert.equal(logs.scroll,0,'switching between long lists resets the scroll position');
  assert(logs.visible.some(row=>row.includes('Consumer')));
  const greens=await show('greens');
  assert.equal(greens.logs,0);
  assert.equal(greens.count,4);
  assert.deepEqual(await show('meals'),meals);
  await summary.press('Tab');
  const first=list.locator('button').first();
  assert(await first.evaluate(b=>b===document.activeElement));
  assert.match(await first.innerText(),/Camp kitchen/);
  await page.keyboard.press('Enter');
  await loc('#selection').waitFor();
  assert.match(await loc('#selected-name').innerText(),/Camp kitchen/);
} finally {
  await browser.close();
  server.close();
}
