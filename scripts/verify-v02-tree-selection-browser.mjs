import assert from 'node:assert/strict';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';
import {village,addSite,seedSave} from './fixtures.mjs';
import {STORY_SAVE} from '../web/v02/weekend/modes.js';

const {s}=village({seed:0,camp:'shade'});
const tree=addSite(s,'wild-pau_brasil',{x:37,z:32});
tree.natural=true;
s.view={paused:true,speed:1,position:[15,30,5],target:[10,0,0],zoom:4};
const server=await serve();
let browser;
try{
  browser=await launchBrowser();
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await seedSave(page,s);
  await page.goto('http://127.0.0.1:'+server.address().port+'/v2/?mode=story');
  await page.locator('#time-skip').waitFor();
  await page.mouse.click(720,450);
  assert.equal(await page.locator('#selected-name').textContent(),'Pau-brasil');
  assert.equal(await page.locator('#production').inputValue(),'fell_tree');
  await page.locator('#queue-production').click({timeout:5000});
  assert(await page.locator('#selection').isVisible(),'the selected tree remains open while work is queued');
  await page.locator('#time-skip').click();
  await page.locator('#skip-days').fill('1');
  await page.locator('#skip-start').click();
  await page.locator('#skip-summary-close').click({timeout:60000});
  const felled=await page.evaluate(({key,id})=>JSON.parse(localStorage.getItem(key)).projects.find(p=>p.id===id)?.felled,{key:STORY_SAVE,id:tree.id});
  assert(felled,'a resident felled the selected tree');
  assert(!await page.locator('#selection').isVisible(),'the panel closes when a selected tree is felled');
  await page.mouse.click(720,450);
  // The stump opens again since cleared ground can be replanted, but never to fell it twice.
  assert.deepEqual(await page.locator('#production option').evaluateAll(all=>all.map(o=>o.value)),['replant_tree','replant_sapling']);
  assert.deepEqual(errors,[]);
  console.log('PASS: a felled tree clears its selection after advancing one day.');
}finally{
  await browser?.close();
  server.closeAllConnections();
  await new Promise(resolve=>server.close(resolve));
}
