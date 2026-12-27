import assert from 'node:assert/strict';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';
import {seedSave,village} from './fixtures.mjs';
import {saveKey} from '../web/v02/weekend/modes.js';

const server=await serve(),browser=await launchBrowser();
const root='http://127.0.0.1:'+server.address().port+'/v2/';
const errors=[];
async function desktop(){
  const page=await browser.newPage({viewport:{width:1440,height:960}});
  page.on('pageerror',error=>errors.push(error.message));
  page.setDefaultTimeout(60000);
  return page;
}
try {
  const page=await desktop();
  await page.goto(root+'menu.html');
  await page.click('[data-start=sandbox]');
  await page.click('#starting-group summary');
  await page.check('#starting-group [value=beatriz]');
  assert.equal(await page.innerText('#starting-group output'),'6 residents');
  await page.locator('#starting-group input[type=range]').press('End');
  await page.click('#starting-group button');
  assert.equal(await page.locator('#starting-group input:checked').count(),15);
  await page.waitForFunction(()=>document.querySelectorAll('#starting-group img.ready').length===15);
  if(process.env.SOLAR_EVIDENCE_DIR)await page.screenshot({path:process.env.SOLAR_EVIDENCE_DIR+'/cast.png'});
  await page.click('#setup-start');
  await page.waitForURL('**/?mode=sandbox');
  await page.click('#skip-arrival-button');
  await page.click('#gear-tray button:nth-child(2)');
  await page.waitForFunction(key=>{
    const s=JSON.parse(localStorage.getItem(key));
    return s.stage==='playing'&&s.gear?.every(item=>item.site);
  },saveKey('sandbox'));
  await page.waitForSelector('#gear-tray',{state:'hidden'});
  await page.reload();
  await page.waitForSelector('#gear-tray',{state:'hidden'});
  await page.click('[data-panel-toggle=people]');
  await page.fill('#community-view input','Beatriz');
  await page.click('[data-resident=beatriz] button');
  assert.equal(await page.innerText('#resident-detail h2'),'Beatriz');
  assert.equal(await page.innerText('#community-view output'),'1 of 20');
  await page.waitForSelector('#resident-detail .resident-heading img.ready');
  if(process.env.SOLAR_EVIDENCE_DIR)await page.locator('#people').screenshot({path:process.env.SOLAR_EVIDENCE_DIR+'/community.png'});
  await page.close();

  const story=await desktop();
  const {s}=village({buildings:['home-shared']});
  s.view={speed:1,paused:true,position:[20,35,20],target:[1,2,3],zoom:2};
  await seedSave(story,s,{once:true});
  await story.goto(root+'?mode=story');
  await story.waitForFunction(()=>document.getElementById('world').width>300);
  await story.keyboard.press('o');
  await story.click('[data-page-section=invite]');
  assert.equal(await story.locator('[data-neighbour=candidate] option').count(),3);
  await story.click('[data-neighbour=welcome]');
  // In Story they give notice and pack before they come.
  await story.waitForSelector('#neighbours-screen-invite:has-text("Joana is moving in on Day 31")');
  assert.match(await story.innerText('#neighbours-screen-invite'),/5 \/ 20 residents/);
  assert.equal(await story.locator('[data-neighbour=candidate] option').count(),2);
  if(process.env.SOLAR_EVIDENCE_DIR)await story.screenshot({path:process.env.SOLAR_EVIDENCE_DIR+'/moving-in.png'});
  await story.keyboard.press('Escape');
  await story.click('[data-panel-toggle=people]');
  assert.match(await story.innerText('#community-view'),/Joana moves in on Day 31/);
  await story.click('[data-resident=iara] button');
  await story.click('[data-resident-tab=Skills]').catch(()=>story.click('button:text-is("Skills")'));
  assert.match(await story.innerText('#resident-detail'),/Farming · 0\/5 · 0 h/);
  if(process.env.SOLAR_EVIDENCE_DIR)await story.screenshot({path:process.env.SOLAR_EVIDENCE_DIR+'/skills.png'});
  assert.deepEqual(errors,[]);
  console.log('PASS group picker, auto-layout, reload, profile search, invitations and live roster updates');
} finally {
  await browser.close();server.close();
}
