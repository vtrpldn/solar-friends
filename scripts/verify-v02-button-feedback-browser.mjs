// What a new player presses in the first days answers where they are looking.
import assert from 'node:assert/strict';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';
import {village,seedSave,addSite} from './fixtures.mjs';
import {prepareCamp,arrangeGear} from '../web/v02/weekend/simulation.js';

const {s}=village({camp:false});
prepareCamp(s);
arrangeGear(s);
s.view={paused:true,speed:1,position:[20,35,20],target:[1,2,3],zoom:1};
const home=addSite(s,'home-lane',{x:40,z:44});
const server=await serve(0),browser=await launchBrowser();
const shot=(page,name)=>process.env.SOLAR_EVIDENCE_DIR&&page.screenshot({path:process.env.SOLAR_EVIDENCE_DIR+'/'+name+'.png'});
try{
  const page=await browser.newPage({viewport:{width:1280,height:800}});
  page.setDefaultTimeout(15000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await seedSave(page,s,{once:true});
  await page.goto('http://127.0.0.1:'+server.address().port+'/v2/?mode=story');
  const at=id=>page.locator(id);
  await at('#world-loading').waitFor({state:'detached'});

  // While the camp is unpacked, the one button leads to the first builds and why they matter.
  assert.match(await at('#camp-progress').innerText(),/half an hour/);
  await shot(page,'camp');
  await at('#camp-essentials').click();
  await at('#village-goals').waitFor();
  assert(await at('#camp-progress').isHidden());
  assert(await at('[data-goal-act="seats"]').isVisible());
  await shot(page,'first-builds');

  // The residents window is modal and covers the message bar, so it says what happened itself.
  await page.keyboard.press('n');
  assert.equal(await at('#people-message').innerText(),'');
  await page.getByRole('button',{name:'Work & home',exact:true}).click();
  const picker=at('#resident-detail select').filter({has:page.locator('option[value="'+home.id+'"]')});
  await picker.selectOption(String(home.id));
  assert.match(await at('#people-message').innerText(),/Home assignment updated/);
  await shot(page,'residents-message');
  await at('#people .panel-close').click();

  // The height picker belongs to one tool, and says when it is waiting for a click.
  await page.keyboard.press('t');
  assert(await at('#terrain-pick').isHidden());
  await at('#terrain-tool').selectOption('flatten');
  assert.equal(await at('#terrain-pick').innerText(),'Next click sets the height');
  assert(await at('#terrain-pick').isDisabled());
  assert.deepEqual(errors,[]);
  console.log('PASS first builds, resident window messages and flatten picker');
}finally{await browser.close();server.closeAllConnections();server.close();}
