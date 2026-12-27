import assert from 'node:assert/strict';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';
import {DAY,seedSave,village} from './fixtures.mjs';
import {ensureNeeds} from '../web/v02/weekend/resident-needs.js';
import {brl} from '../web/v02/weekend/money.js';

const {s}=village({time:67*DAY+232,money:57.59,materials:{food:0,meals:0,eggs:0,milk:0},grid:false});
for(const r of s.people){
  r.energy=72;
  ensureNeeds(r).hunger=0;
}
s.view={speed:1,paused:true,position:[56,35,56],target:[36,0,36],zoom:1.15};
const server=await serve(),browser=await launchBrowser();
try{
  const page=await browser.newPage({viewport:{width:1280,height:800}});
  await seedSave(page,s);
  await page.goto('http://127.0.0.1:'+server.address().port+'/v2/?mode=story');
  await page.locator('#systems-menu > summary').click();await page.locator('#supplies [data-panel="food"]').click();
  await page.locator('.management-tabs [data-manage="resources"]').click();
  await page.locator('#purchase').selectOption('cassava');
  const town=page.locator('#town');
  await town.filter({hasText:'52,70'}).waitFor();
  assert((await town.textContent()).includes(brl(52.70)));
  await town.click();
  await page.screenshot({path:'artifacts/pickup.png'});
  assert.match(await page.locator('#management-message').textContent(),/too hungry.*over 25% fullness.*Ingredients and Prepared meals/);
  await page.locator('#purchase-method').selectOption('delivery');
  await town.filter({hasText:'89,60'}).waitFor();
  assert(await town.isDisabled());
}finally{
  await browser.close();
  server.close();
}
