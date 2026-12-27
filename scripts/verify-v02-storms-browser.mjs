// The storm card, its standing order, journal study, stump replanting and paid earthworks in the page.
import assert from 'node:assert/strict';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';
import {village,addSite,advance,seedSave,HOUR} from './fixtures.mjs';
import {STORY_SAVE} from '../web/v02/weekend/modes.js';

const {s}=village({seed:42,camp:'shade'});
s.naturalLandVersion=s.gatheringLandVersion=s.seedlingLandVersion=1;
const tree=addSite(s,'wild-pau_brasil',{x:62,z:62});
Object.assign(tree,{natural:true,felled:true,felledAt:0});
addSite(s,'garden',{x:46,z:40});addSite(s,'shed',{x:26,z:42});
advance(s,{seconds:HOUR});
s.wood=20;s.money=9000;s.materials.tree_starts=3;
const start=s.time+20*HOUR;
s.storms={version:1,active:{day:9,start,end:start+6*HOUR,severity:.7,choice:null},last:9,history:[]};
s.view={paused:true,speed:1,position:[64,35,66],target:[60,3.45,60],zoom:3};
const shots=process.env.STORM_SHOTS;
const server=await serve(),browser=await launchBrowser();
try{
  const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await seedSave(page,s,{once:true});
  await page.goto('http://127.0.0.1:'+server.address().port+'/v2/?mode=story');
  const saved=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),STORY_SAVE);
  const shot=name=>shots&&page.screenshot({path:`${shots}/${name}.png`});
  const card=page.locator('#storm-card');
  await card.waitFor();
  assert.match(await card.innerText(),/A storm arrives/);
  await page.waitForTimeout(500);await shot('storm-card');
  await card.locator('input').check();
  await card.locator('[data-choice=secure]').click();
  assert(await card.isHidden(),'a decision closes the card');
  let now=await saved();
  assert.equal(now.storms.active.choice,'secure');
  assert.equal(now.storms.standing,'secure');
  assert(now.wood<20,'the preparation uses timber');
  await page.locator('#weather-summary').click();
  assert.match(await page.locator('.storm-outlook').innerText(),/buildings tied down/);
  await shot('storm-outlook');
  await page.locator('.storm-outlook select').selectOption('');
  assert.equal((await saved()).storms.standing,undefined);
  await page.locator('#weather-summary').click();

  await page.mouse.click(720,450);
  assert.equal(await page.locator('#production').inputValue(),'replant_tree','a stump offers replanting only');
  assert.deepEqual(await page.locator('#production option').evaluateAll(all=>all.map(o=>o.value)),['replant_tree','replant_sapling']);
  await shot('stump');
  await page.locator('#queue-production').click({timeout:5000});
  assert((await saved()).operations.some(o=>o.recipe==='replant_tree'&&o.site===tree.id));
  await page.keyboard.press('Escape');

  await page.keyboard.press('Shift+j');
  await page.locator('#journal-screen article').waitFor();
  await page.waitForTimeout(400);await shot('journal');
  const quiz=page.locator('.journal-quiz');
  await quiz.locator('summary').click();
  await quiz.locator('button').first().click();
  assert.equal(Object.keys((await saved()).fieldStudy.answers).length,1,'answers are saved');
  await page.locator('#journal-screen details:not(.journal-quiz) summary').click();
  await page.locator('.journal-replant').scrollIntoViewIfNeeded();await shot('journal-habitat');
  await page.locator('#journal-screen').press('Escape');

  await page.keyboard.press('t');
  const money=(await saved()).money;
  await page.mouse.move(860,300);
  assert.match(await page.locator('#terrain-cost').innerText(),/m³ · R\$/);
  await page.mouse.click(860,300);
  const paid=(await saved()).money;
  assert(paid<money,'earthworks cost money');
  await shot('terrain');
  await page.locator('#terrain-undo').click();
  assert.equal((await saved()).money,money,'undo while paused returns it');
  assert.deepEqual(errors,[]);
  console.log('PASS storm decision, standing order, stump replanting, saved field answers and paid earthworks in the page');
}finally{await browser.close();server.close();}
