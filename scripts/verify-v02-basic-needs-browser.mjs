import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';
import {village,seedSave} from './fixtures.mjs';
import {ensureInfrastructure} from '../web/v02/weekend/infrastructure.js';
const server=await serve(0),browser=await launchBrowser();
try{
 const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(30000);
 const {s}=village({sandbox:true,story:true,fast:false,money:1200,materials:{food:0,eggs:0,milk:0,greens:0,beans:0,corn:0,meals:12}});delete s.foodStorage;ensureInfrastructure(s).nodes[0].water=[3,0,110,0];s.view={speed:1,paused:true,position:[64,35,64],target:[0,0,0],zoom:1};
 await seedSave(page,s);
 await page.goto(`http://127.0.0.1:${server.address().port}/v2/?mode=story`);await page.locator('#supplies [data-need="water"]').waitFor();
 assert.equal(await page.locator('#supplies [data-need]').count(),4);
 assert.match(await page.locator('[data-need="water"] .need-status').innerText(),/Low reserve/);
 assert.match(await page.locator('[data-need="sanitation"] .need-status').innerText(),/Tanks filling/);
 assert.match(await page.locator('#tank-attention').getAttribute('aria-label'),/Greywater tank nearly full/);
 assert.match(await page.locator('[data-need="food"] .need-status').innerText(),/19 h left/);
 await mkdir('/tmp/solar-needs',{recursive:true});
 for(const width of [1440,1280]){
  await page.setViewportSize({width,height:width===1280?720:1000});
  const valid=await page.locator('#supplies').evaluate(e=>{const a=e.getBoundingClientRect(),b=document.querySelector('header > .time').getBoundingClientRect();return a.left>=0&&a.right<=b.left&&a.height<90&&e.scrollWidth<=e.clientWidth;});assert(valid,'inline status stays in existing counters without overlapping clock');
  await page.screenshot({path:`/tmp/solar-needs/needs-${width}.png`});
 }
 for(const [id,title]of [['power','Power'],['water','Water & sanitation'],['sanitation','Water & sanitation'],['food','Food']]){
  await page.locator(`[data-need="${id}"]`).click();await page.locator('#management').waitFor();assert.equal(await page.locator('#management-title').innerText(),title);if(id==='water')assert.match(await page.locator('#management-stats').innerText(),/Toilets & washing/i);await page.locator('#close-management').click();
 }
 const dry = village({story:true,fast:false,buildings:['supply-6']});
 dry.s.view=s.view;
 dry.s.people[0].needs.hydration=12;
 dry.sys.nodes[0].water[0]=0;
 const batteryId=dry.sites[0].id;
 Object.assign(dry.sys.nodes[batteryId],{enabled:false,charge:4});
 // Release the first WebGL scene before loading the independent water-alert fixture.
 const storyURL=page.url();
 await page.close();
 const urgent=await browser.newPage({viewport:{width:1280,height:720}});
 urgent.on('pageerror',e=>errors.push(e.message));
 await seedSave(urgent,dry.s);
 await urgent.goto(storyURL);
 const thirst=urgent.locator('#supplies [data-need="water"]');
 assert.match(await thirst.innerText(), /Empty · 1 thirsty/);
 await thirst.click();
 assert(await urgent.locator('#watershed-summary').isVisible());
 assert.match(await urgent.locator('#management-intro').innerText(), /thirsty.*Carry water/);
 assert.equal(await urgent.locator('[data-network-filter="attention"]').getAttribute('aria-pressed'),'true');
 const carry=urgent.locator('#network-detail [data-action="carry"]');
 assert(await carry.isVisible() && await carry.isEnabled());
 await urgent.screenshot({path:'/tmp/solar-needs/water-alert.png'});
 await carry.click();
 assert(await carry.isDisabled());
 assert.match(await urgent.locator('.network-entry[aria-pressed="true"]').innerText(),/Water delivery queued/);
 await urgent.locator('#close-management').click();
 const battery=urgent.locator('#supplies [data-need="power"]');
 assert.equal(await battery.locator('b').innerText(),'0.0');
 await battery.click();
 assert(!(await urgent.locator('#watershed-summary').isVisible()));
 assert.match(await urgent.locator('#management-stats').innerText(),/4.0 kWh switched off/i);
 await urgent.locator('.network-entry[data-site-id="'+batteryId+'"]').click();
 assert.match(await urgent.locator('#network-detail').innerText(),/Battery 4\.0 \/ 4\.0 kWh.*Unavailable/i);
 await urgent.locator('#network-detail [data-action="power"]').click();
 assert.equal(await battery.locator('b').innerText(),'4.0');
 assert.deepEqual(errors,[]);console.log('PASS desktop needs summary fit and independent links, concurrent warnings and food duration');
}finally{await browser.close();server.close();}
