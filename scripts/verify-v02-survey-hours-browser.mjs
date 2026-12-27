import assert from 'node:assert/strict';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';
import {village,seedSave} from './fixtures.mjs';
import {tick,restore} from '../web/v02/weekend/simulation.js';
import {STORY_SAVE} from '../web/v02/weekend/modes.js';

const {s}=village({seed:3,time:398});
tick(s,1);
s.view={speed:1,paused:true,position:[20,35,20],target:[1,2,3],zoom:2};
const server=await serve(),browser=await launchBrowser();
try{
 const page=await browser.newPage({viewport:{width:1366,height:768}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await seedSave(page,s,{once:true});
 await page.route('**/game.js',async route=>{
  const response=await route.fetch();
  await route.fulfill({response,body:await response.text()+`
   window.stepToNoon=()=>{tick(s,1);requestSceneRender();};
   window.surveyState=()=>s.nature;
  `});
 });
 await page.goto('http://127.0.0.1:'+server.address().port+'/v2/?mode=story');
 const open=async()=>{
  await page.waitForFunction(()=>window.surveyState);
  await page.keyboard.press('Shift+j');
  await page.locator('#journal-screen article').waitFor();
 };
 const stop=page.locator('#wild-watch'),find=page.locator('.journal-find');
 await open();
 await page.locator('[data-species="coati"]').click();
 await find.click();
 await stop.waitFor();
 await page.evaluate(()=>window.stepToNoon());
 await stop.waitFor({state:'hidden'});
 await open();
 await page.locator('[data-species="coati"]').click();
 assert.equal(await find.innerText(),'Visit last location');
 assert.deepEqual(await page.evaluate(()=>window.surveyState().records.coati),s.nature.records.coati);
 await find.click();
 assert(await stop.isHidden());

 await page.locator('#time-skip').click();
 await page.locator('#skip-days').fill('1');
 await page.locator('#skip-fast').check();
 await page.locator('#skip-start').click();
 await page.locator('#skip-summary-dialog').waitFor({timeout:60000});
 const after=restore(await page.evaluate(key=>localStorage.getItem(key),STORY_SAVE));
 assert.equal(after.time,3600);
 assert.equal(after.nature.slot,27);
 await page.locator('#skip-summary-close').click();
 await page.reload();
 await open();
 assert.deepEqual(await page.evaluate(()=>window.surveyState()),after.nature);
 await page.locator('#journal-screen select').selectOption({label:'Here now'});
 const rows=await page.locator('[data-species]').evaluateAll(bs=>bs.map(b=>b.dataset.species));
 assert.deepEqual(rows.sort(),after.nature.visits.map(v=>v.id).sort());
 assert.deepEqual(errors,[]);
 console.log('PASS Watch releases departed coati, historical location and noon survey survive Advance days and reload',rows);
}finally{await browser.close();server.close();}
