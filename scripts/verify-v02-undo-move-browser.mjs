import assert from 'node:assert/strict';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';
import {village,seedSave,addSite} from './fixtures.mjs';
import {moveProject} from '../web/v02/weekend/simulation.js';
import {ensureCommunity,bookFavour} from '../web/v02/weekend/village-life.js';

const {s,sites:[shop]}=village({buildings:[{key:'workshop',x:40,z:40}]});
assert.equal(moveProject(s,shop.id,50,50,0),'');
// The destination was taken while residents were working.
Object.assign(shop.removal,{work:shop.removal.required,blocked:true,recheckAt:s.time+1,status:'Move blocked. Another project occupies that space.'});
addSite(s,'gathering',{x:50,z:50});
ensureCommunity(s).farms.acude.owed=1;
assert(bookFavour(s,s.people[0],'acude'));
s.view={paused:true,speed:1,position:[20,35,20],target:[1,2,3],zoom:1};
const server=await serve();
let browser;
try{
  browser=await launchBrowser();
  const page=await browser.newPage({viewport:{width:1280,height:800}});
  page.setDefaultTimeout(7000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const shot=async name=>{if(process.env.SOLAR_EVIDENCE_DIR){await page.waitForTimeout(300);await page.screenshot({path:process.env.SOLAR_EVIDENCE_DIR+'/'+name+'.png'});}};
  await seedSave(page,s,{once:true});
  await page.goto('http://127.0.0.1:'+server.address().port+'/v2/?mode=story');
  await page.locator('#village-actions').waitFor();
  await page.keyboard.press('o');
  const keep=page.getByRole('button',{name:'Keep '+s.people[0].name+' here',exact:true});
  await keep.scrollIntoViewIfNeeded();
  await shot('favour');
  await keep.click();
  assert.equal(await keep.count(),0);
  assert(await page.locator('[data-neighbour="send-acude"]').isEnabled());
  await page.keyboard.press('Escape');
  await page.keyboard.press('z');
  await page.locator('.visit-site[data-site="'+shop.id+'"]').click();
  const undo=page.locator('#undo-removal');
  await undo.waitFor();
  assert.equal(await undo.innerText(),'Undo move');
  assert.match(await page.locator('#selected-state').innerText(),/occupies/);
  await shot('undo-move');
  await undo.click();
  await undo.waitFor({state:'hidden'});
  assert(await page.locator('#move').isEnabled());
  assert.deepEqual(errors,[]);
  console.log('PASS a blocked move can be undone and a booked day of help called off');
}finally{await browser?.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
