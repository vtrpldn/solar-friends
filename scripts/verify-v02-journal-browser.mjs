import assert from 'node:assert/strict';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';
import {village,seedSave,advance,HOUR} from './fixtures.mjs';
import {DEFAULT_SETTINGS,applySettings} from '../web/v02/weekend/world-settings.js';
const server=await serve(),browser=await launchBrowser();
try{
 const page=await browser.newPage({viewport:{width:1366,height:768}}),errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.stack)});
 page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,180))});
 const {s}=village({seed:3});
 applySettings(s,{...DEFAULT_SETTINGS,biome:'amazonia',coast:'ocean'});
 advance(s,{seconds:.2});
 // Two hourly surveys give us a returning gull and a departed fish.
 s.time=HOUR;
 advance(s,{seconds:.2});
 // Step the actual macaw animation while paused. A small test crown on
 // the initial sightline must reappear as the bird flies out from behind it.
 s.view={speed:1,paused:true,position:[20,35,20],target:[1,2,3],zoom:2};
 await page.route('**/game.js',async route=>{
  const response=await route.fetch();
  await route.fulfill({response,body:await response.text()+`
   window.perchGap=()=>{
    const nest=s.nature.visits.find(v=>v.id==='nestbird');
    if(!buildings.has(nest.tree)||!wildlifeSurvey.position(nest.id))return;
    const top=new THREE.Box3().setFromObject(buildings.get(nest.tree).root).max.y;
    return top-wildlifeSurvey.position(nest.id).y;
   };
   window.checkFlight=()=>{
    const bird=wildlifeSurvey.position('macaw'),start=bird.clone();
    const crown=new THREE.Mesh(new THREE.BoxGeometry(1,1,1));
    crown.position.subVectors(camera.position,start).setLength(4).add(start);
    buildings.set('test-crown',{standingTree:true,root:crown});
    trackAnimal();
    const blocked=!crown.visible;
    wildlifeSurvey.update(2);
    trackAnimal();
    buildings.delete('test-crown');
    crown.geometry.dispose();crown.material.dispose();
    return [blocked,crown.visible,bird.distanceTo(start)>1,controls.target.distanceTo(bird)<.001];
   };
  `});
 });
 await seedSave(page,s,{mute:true});
 await page.goto('http://127.0.0.1:'+server.address().port+'/v2/?mode=story');
 await page.waitForFunction(()=>window.perchGap && Number.isFinite(window.perchGap()));
 const gap=await page.evaluate(()=>window.perchGap());
 assert(Math.abs(gap-.46)<.09,'Restored nest bird sits just below the crown, gap '+gap);
 await page.keyboard.press('Shift+j');
 await page.locator('#journal-screen article').waitFor({timeout:12000});
 await page.waitForTimeout(450);
 if(process.env.MAP_SHOTS)await page.screenshot({path:'artifacts/journal.png'});
 const filter=page.locator('#journal-screen input');
 await filter.fill('boto');
 assert.equal(await page.locator('[data-species]').count(),1);
 await page.locator('[data-species="boto"]').click();
 const quiz=page.locator('#journal-screen .journal-quiz');
 await quiz.locator('summary').click();
 await quiz.locator('button').first().click();
 await filter.fill('no such species');
 assert.equal(await page.locator('[data-species]').count(),0);
 assert(await quiz.isHidden(),'No field question for an empty result');
 assert.equal(await quiz.locator('button').count(),0);
 await filter.fill('tucano');
 assert(await quiz.isVisible());
 assert.equal(await page.locator('[data-species="toucan"]').count(),1);
 await filter.fill('');
 const records=page.locator('#journal-screen select');
 await records.selectOption({label:'Recorded'});
 assert.equal(await page.locator('[data-species]').count(),Object.keys(s.nature.records).length);
 await page.locator('[data-species="fish"]').click();
 assert.equal(await page.locator('.journal-find').innerText(),'Visit last location');
 await page.locator('[data-species="gull"]').click();
 assert.match(await page.locator('.journal-record').innerText(),/2 observations[\s\S]*09:00[\s\S]*10:00/);
 await records.selectOption({label:'Unseen'});
 assert.equal(await page.locator('.journal-find').count(),0);
 await page.locator('#journal-screen select').selectOption({label:'Here now'});
 assert.equal(await page.locator('[data-species]').count(),s.nature.visits.length);
 await page.locator('[data-species="macaw"]').click();
 await page.locator('.journal-find').click();
 await page.locator('#management').waitFor({state:'hidden'});
 await page.waitForTimeout(650);
 if(process.env.MAP_SHOTS)await page.screenshot({path:'artifacts/journal-watch.png'});
 const stop=page.locator('#wild-watch');
 assert.match(await stop.innerText(),/Scarlet macaw.*Stop watching/);
 assert.deepEqual(await page.evaluate(()=>window.checkFlight()),[true,true,true,true]);
 await stop.click();
 assert(await stop.isHidden());
 await page.locator('#almanac-menu summary').click();
 await page.locator('#almanac-menu [data-manage="journal"]').click();
 await page.locator('#journal-screen .journal-quiz summary').click();
 await page.locator('#journal-screen .journal-quiz button').first().click();
 assert(await page.locator('.journal-quiz [role=status]').isVisible());
 await page.locator('#journal-screen details:not(.journal-quiz) summary').click();
 assert.deepEqual(errors,[]);
 console.log('PASS wildlife journal, search, filters, map focus and dock');
}finally{await browser.close();server.close();}
