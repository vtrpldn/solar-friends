import assert from 'node:assert/strict';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';
import {seedSave,village,HOUR} from './fixtures.mjs';
import {PROJECTS,tick} from '../web/v02/weekend/simulation.js';
import {planEvent} from '../web/v02/weekend/village-life.js';
import {farmOf} from '../web/v02/weekend/neighbours.js';

const {s,sites:[hall]}=village({buildings:['community-hall','home-shared']});
assert.equal(planEvent(s,'festa',{site:hall.id,day:0,farms:['acude']},PROJECTS),'');
assert.equal(planEvent(s,'course',{site:hall.id,day:5,teacher:'iara'},PROJECTS),'');
farmOf(s,'boa-vista').owed=2;
s.time=8*HOUR;
tick(s,.1);
s.view={speed:1,paused:true,position:[20,35,20],target:[1,2,3],zoom:2};
const server=await serve(),browser=await launchBrowser();
try{
  const page=await browser.newPage({viewport:{width:1440,height:960}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await seedSave(page,s,{once:true});
  await page.goto('http://127.0.0.1:'+server.address().port+'/v2/?mode=story');
  await page.waitForFunction(()=>document.getElementById('world').width>300);
  await page.keyboard.press('o');
  // The farms open first: what is owed to each, and a way to return a day.
  assert.deepEqual(await page.locator('.neighbour-farm strong').allInnerTexts(),['Sítio Boa Vista','Sítio do Açude','Chácara Beija-Flor']);
  assert.match(await page.innerText('[data-farm="boa-vista"]'),/You owe them 2 days of work/);
  assert.match(await page.innerText('[data-farm="acude"]'),/Nothing owed either way/);
  assert.equal(await page.locator('[data-neighbour^=send-]').count(),1,'only a farm that is owed or asking takes a day');
  await page.click('[data-neighbour="send-boa-vista"]');
  assert.match(await page.innerText('[data-farm="boa-vista"]'),/is booked to go/);
  await page.click('[data-neighbour^="keep-"]');
  await page.click('[data-page-section=festa]');
  assert.match(await page.innerText('#neighbours-screen-festa .farm-picker'),/Sítio do Açude · 3 people/);
  await page.click('[data-page-section=invite]');
  const planned=page.locator('#management-stats div').filter({hasText:'Planned'}).locator('strong');
  assert.equal(await planned.innerText(),'1');
  assert.match(await page.innerText('[data-booking="1"]'),/happening now.*3 neighbours from Sítio do Açude$/);
  await page.click('[data-neighbour="cancel-2"]');
  assert.equal(await planned.innerText(),'0');
  assert.match(await page.innerText('.application-letter'),/I know Iara/);
  await page.selectOption('[data-neighbour=candidate]','marina');
  assert.match(await page.innerText('.application-letter'),/Marina · Amazonas/);
  await page.click('[data-neighbour=welcome]');
  assert.deepEqual(await page.locator('[data-neighbour=candidate] option').evaluateAll(options=>options.map(o=>o.value)),['joana','davi']);
  assert.deepEqual(errors,[]);
  console.log('PASS the farms and what is owed, planned and active events, letter connections and welcoming a selected applicant');
}finally{
  await browser.close();
  server.close();
}
