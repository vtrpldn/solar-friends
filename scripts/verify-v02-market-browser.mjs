import assert from 'node:assert/strict';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';
import {advanceUntil,seedSave,village} from './fixtures.mjs';
import {sellFoodSurplus,supplyRun} from '../web/v02/weekend/simulation.js';
import {requestDayShift} from '../web/v02/weekend/outside-work.js';
import {brl} from '../web/v02/weekend/money.js';

const {s}=village({food:{greens:16},emergencyFood:false});
s.view={speed:1,paused:true,position:[56,35,56],target:[36,0,36],zoom:1.15};
sellFoodSurplus(s);
const server=await serve(),browser=await launchBrowser();
const errors=[];
const shot=async(page,name)=>{
  if(process.env.MARKET_SHOTS)await page.screenshot({path:'artifacts/market-'+name+'.png'});
};
async function pantry(state=s){
  const page=await browser.newPage({viewport:{width:1280,height:800}});
  page.on('pageerror',e=>errors.push(e.message));
  await seedSave(page,state);
  await page.goto('http://127.0.0.1:'+server.address().port+'/v2/?mode=story');
  await page.locator('#systems-menu > summary').click();await page.locator('#supplies [data-panel="food"]').click();
  await page.locator('.food-market').waitFor();
  return page;
}
try{
  // One pantry total for two batches, with individual routing and cancellation.
  const queued=await pantry({...s,money:1.04});
  assert.match(await queued.locator('.food-market').innerText(),/16 kg leafy greens/);
  await queued.locator('.management-tabs [data-manage="resources"]').click();
  await queued.getByRole('button',{name:'Work & trade',exact:true}).click();
  const orders=queued.locator('.market-order');
  assert.equal(await orders.count(),2);
  assert((await orders.first().textContent()).includes('A dedicated trip needs '+brl(7.70)+' for fuel. '+brl(1.04)+' available.'));
  await orders.first().getByRole('button',{name:'Wait for shared trip'}).click();
  await orders.first().getByRole('button',{name:'Allow dedicated trip'}).click();
  await orders.first().getByRole('button',{name:'Wait for shared trip'}).click();
  await orders.first().scrollIntoViewIfNeeded();
  await shot(queued,'orders');
  await orders.last().getByRole('button',{name:'Cancel sale'}).click();
  assert.equal(await orders.count(),1);
  await queued.locator('.management-tabs [data-manage="food"]').click();
  const held=await queued.locator('.food-market').innerText();
  assert(held.includes('Waiting to share a trip')&&held.includes('10 kg leafy greens'));
  await queued.close();

  // The driver sells two sale batches and picks up ingredients on the same run.
  assert(supplyRun(s,'food'));
  const driver=s.trip.person;
  const departure=await pantry();
  const going=await departure.locator('.food-market').innerText();
  assert(going.includes('On the way')&&going.includes('16 kg leafy greens'));
  assert(!going.includes('gross today'));
  assert(!/Leafy greens: .*in transit/.test(await departure.locator('.food-management').innerText()));
  assert.match(await departure.locator('#trip').innerText(),/16 kg leafy greens to market.*ingredients/);
  await shot(departure,'outbound');
  await departure.keyboard.press('Escape');
  await departure.keyboard.press('n');
  assert.match(await departure.locator('[data-resident="'+driver+'"] .resident-status').first().innerText(),/16 kg leafy greens to market/);
  await departure.locator('[data-resident="'+driver+'"] .resident-picker').click();
  await shot(departure,'resident');
  await departure.close();

  advanceUntil(s,()=>s.trip?.phase==='inbound',{seconds:900,dt:.5});
  const gross=brl(s.trade.orders.filter(o=>o.status==='sold').reduce((n,o)=>n+o.cents,0)/100);
  const home=await pantry();
  const paid=await home.locator('.food-market').innerText();
  assert(paid.includes('Sold today')&&paid.includes(gross)&&!paid.includes('On the way'));
  assert.match(await home.locator('#trip').innerText(),/Returning with .*ingredients.*Sold 16 kg leafy greens/);
  await shot(home,'return');
  await home.close();
  // A light basket can ride to town with a commuter without a car trip.
  const {s:commute}=village({food:{greens:1},emergencyFood:false});
  commute.view=s.view;
  sellFoodSurplus(commute);
  const rider=commute.people[0];
  assert(requestDayShift(commute,rider));
  advanceUntil(commute,()=>rider.outsideWork?.phase==='away',{seconds:160,dt:.5});
  const bus=await pantry(commute);
  assert.match(await bus.locator('#trip').innerText(),/1 kg leafy greens to market on the way to work/);
  assert.match(await bus.locator('.food-market').innerText(),/On the way/);
  await shot(bus,'commute');
  await bus.close();
  assert.deepEqual(errors,[]);
  console.log('PASS food market totals, manual sale routing, cancellation, resident journey, mixed cargo receipts and commuter baskets');
}finally{
  await browser.close();
  server.close();
}
