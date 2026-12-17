import assert from 'node:assert/strict';
import {village,seedSave,DAY} from './fixtures.mjs';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';
import {ensureAnimalCare} from '../web/v02/weekend/animal-care.js';
import {ensureCultivation} from '../web/v02/weekend/cultivation.js';
import {save,restore} from '../web/v02/weekend/simulation.js';

const {s,sites:[pen,coop,garden],sys}=village({
  fast:false,buildings:['goat_pasture','coop','garden','compost'],materials:{fodder:8},
});
const goats=ensureAnimalCare(s,pen,pen.key),hens=ensureAnimalCare(s,coop,coop.key);
Object.assign(goats,{feed:1.5,water:8,grassKg:2.5,manureKg:4.1});
Object.assign(hens,{feed:1,water:2,produced:1,lots:[{n:1,expires:DAY}]});
sys.nodes[pen.id].water[0]=32;
const beds=ensureCultivation(s,garden).beds;
for(const b of beds)Object.assign(b,{stage:'growing',crop:'beans',growth:.5,elapsed:DAY*30});
s.view={speed:1,paused:true,position:[32,35,32],target:[0,0,0],zoom:1};
assert(restore(save(s)));
const server=await serve(0),browser=await launchBrowser();
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await seedSave(page,s,{once:true});
 const el=selector=>page.locator(selector);
 const manage=async selector=>{
   await el('#almanac-menu > summary').click();
   await el('#almanac-menu [data-manage="resources"]').click();
   await el(selector+' button').first().click();
 };
 const inspectPen=async site=>manage('[data-pen="'+site.id+'"]');
 const inspectBed=async()=>{
   await manage('[data-cultivation-site="'+garden.id+'"]');
   await el('#farm-inspect-bed').click();
   await el('#farm-bed').waitFor();
 };
 await page.goto('http://127.0.0.1:'+server.address().port+'/v2/?mode=story');
 await inspectPen(pen);
 assert.match(await el('#pen-ration').innerText(),/3 kg fodder/);
 await el('#pen-graze').click();
 assert.match(await el('#pen-ration').innerText(),/2 kg fodder \+ 1 kg grass/);
 await el('#pen-refill').click();
 assert(await el('#pen-refill').isDisabled());
 await el('#pen-clean').click();
 assert.match(await el('#pen-activity').innerText(),/cleaned/);
 await el('#close-selection').click();
 await inspectPen(coop);
 assert(!await el('#pen-pasture').isVisible());
 assert.match(await el('#pen-ready').innerText(),/1 egg ready/);
 await el('#pen-collect').click();
 await el('#close-selection').click();
 await inspectBed();
 assert.match(await el('#farm-harvest-time').innerText(),/days to harvest/);
 await el('#farm-rotation').selectOption('corn');
 assert.match(await el('#farm-plan-preview').innerText(),/Bush beans.*Sweet corn/);
 await page.reload();
 await inspectPen(pen);
 assert.equal(await el('#pen-graze').getAttribute('aria-pressed'),'true');
 assert(await el('#pen-refill').isDisabled());
 assert.match(await el('#pen-activity').innerText(),/cleaned/);
 await el('#close-selection').click();
 await inspectBed();
 assert.equal(await el('#farm-rotation').inputValue(),'corn');
 await el('#farm-whole-site').click();
 await el('#farm-rotation').selectOption('rest');
 await el('#farm-inspect-bed').click();
 assert.equal(await el('#farm-rotation').inputValue(),'rest');
 assert.equal(await el('#farm-crop').inputValue(),'beans','future plans preserve the standing crop');
 assert.deepEqual(errors,[]);
 console.log('PASS desktop farm controls, partial rations, care, pen cleaning, egg collection, rest and persisted rotation');
}finally{await browser.close();server.close();}
