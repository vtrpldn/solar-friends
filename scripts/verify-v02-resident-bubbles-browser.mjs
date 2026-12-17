import assert from 'node:assert/strict';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';
import {seedSave,village} from './fixtures.mjs';
import {inviteConversation} from '../web/v02/weekend/resident-needs.js';

const {s}=village({time:19});
s.view={speed:1,paused:true,position:[19,31,-51],target:[0,6,-75],zoom:3};
s.people.forEach((r,i)=>{
  Object.assign(r,{x:[33,33,37,32,35][i],z:[-3,-6,-6,-6,-4][i],energy:95});
  r.needs={hunger:90,bladder:90,bowels:90,hygiene:90,social:i===3?48:99,fun:90,hydration:90};
});
const [iara,bento,luz,caua]=s.people;
assert(inviteConversation(s,bento,1,{groundSpot:r=>({x:r.x,z:r.z})}));
assert.equal(bento.needTask.partner,caua.id);
for(const r of [bento,caua])r.needTask.elapsed=3;
const server=await serve(),browser=await launchBrowser();
try {
  const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
  page.setDefaultTimeout(10000);
  page.on('pageerror',e=>{errors.push(e.message);console.log(e.message);});
  // Restoring clears transient visits. Insert a live visit after that reset.
  await page.route('**/game.js',async route=>{
    const response=await route.fetch();
    const tasks=s.people.map(r=>r.needTask);
    await route.fulfill({response,body:await response.text()+
      '\ns.people.forEach((r,i)=>{r.needTask='+JSON.stringify(tasks)+'[i];if(r.needTask){r.action="chat";r.lookAt=r.needTask.partner;}});requestSceneRender();'});
  });
  await seedSave(page,s);
  await page.goto('http://127.0.0.1:'+server.address().port+'/v2/?mode=story');
  const shot=async name=>{
    await page.waitForTimeout(420);
    if(process.env.MAP_SHOTS)await page.screenshot({path:'artifacts/'+name+'.png'});
  };
  const speaker=page.locator('#resident-bubbles .speech:not([hidden]) > div');
  const idea=page.locator('#resident-bubbles .thought:not([hidden]) > div');
  await shot('bubble');
  await speaker.waitFor();
  assert.match(await speaker.innerText(),/Bento/);
  await idea.waitFor();
  await shot('bubble');
  await page.locator('.view-menu > summary').click();
  await page.selectOption('#bubble-mode','speech');
  await idea.waitFor({state:'hidden'});
  await page.selectOption('#bubble-mode','off');
  await page.locator('#resident-bubbles').waitFor({state:'hidden'});
  await page.selectOption('#bubble-mode','all');
  await page.click('#walk-picker');
  await page.click('#start-walk');
  await page.locator('#walk-hud').waitFor();
  await speaker.waitFor();
  assert.match(await speaker.innerText(),/workbench/);
  await shot('bubble-walk');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Space');
  await page.waitForFunction(()=>document.querySelector('#resident-bubbles .speech:not([hidden])')?.dataset.who==='caua');
  await shot('bubble-answer');
  assert.deepEqual(errors,[]);
  console.log('PASS paired speech, thoughts, display options, camera switch and turn change');
} finally {
  await browser.close();
  server.closeAllConnections();
  await new Promise(resolve=>server.close(resolve));
}
