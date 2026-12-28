import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';
import {village,seedSave,DAY} from './fixtures.mjs';
import {restoreWithReason,save} from '../web/v02/weekend/simulation.js';
import {journal} from '../web/v02/weekend/village-progress.js';

const {s}=village({fast:false});
s.time=8*DAY;
const j=journal(s);
j.since=0;
j.day=8;
j.days=Array.from({length:8},(_,day)=>({
 day,food:12,people:5,water:20,cover:0,used:0,grid:0,generated:0,imports:0,harvest:0,
 money:s.money,meals:10,hungry:true,hungryTime:35,complete:day>0,diet:{grown:4,bought:6},foodBought:400,
 dining:{by:{iara:{name:'Iara',served:6,away:0,missed:1,hungryTime:35,fetching:8},
             nina:{name:'Nina',served:4,away:1,missed:0,hungryTime:0}},
         groups:{vegetables:4,staples:6},spoiled:{meals:2},sold:{greens:4},guests:1,donated:0,missed:1,kitchen:'Waiting for power'}
}));
const check=restoreWithReason(save(s));
assert(check.state,check.reason);
await mkdir('artifacts/food',{recursive:true});
const server=await serve(),browser=await launchBrowser();
try{
 for(const [width,height]of [[1440,900],[1280,800]]){
  const page=await browser.newPage({viewport:{width,height}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await seedSave(page,s);
  await page.goto('http://127.0.0.1:'+server.address().port+'/v2/?mode=story');
  await page.locator('.time [data-panel=finances] b').waitFor();
  await page.keyboard.press('i');
  await page.locator('.management-tabs [data-manage="food"]').click();
  const report=page.locator('.meal-report'),summary=report.locator('summary');
  await summary.click();
  assert.match(await summary.textContent(),/^40%/);
  assert.match(await report.textContent(),/7 missed meals/);
  await report.evaluate(el=>el.scrollIntoView({block:'start'}));
  await page.screenshot({path:'artifacts/food/report-'+width+'.png'});
  assert(await report.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await report.getByRole('button',{name:'28 days'}).click();
  assert.match(await summary.textContent(),/unavailable/);
  assert.match(await report.textContent(),/7 complete days available/);
  await report.getByRole('button',{name:'Yesterday'}).press('Enter');
  assert.match(await summary.textContent(),/^40%/);
  assert.match(await report.textContent(),/1 missed meal/);
  assert.deepEqual(errors,[]);
  await page.close();
  console.log('PASS meal origins, daily breakdown and period controls at '+width+'×'+height);
 }
}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
