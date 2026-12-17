import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {json} from 'node:stream/consumers';
import {launchBrowser} from './browser.mjs';
import {addSite} from './fixtures.mjs';
import {serve} from './serve.mjs';
import {createSandbox,plan,PROJECTS,save} from '../web/v02/weekend/simulation.js';
import {saveSlots,SLOT_KEY} from '../web/v02/weekend/save-slots.js';
import {SANDBOX_SAVE} from '../web/v02/weekend/modes.js';
const s=createSandbox(42);
for(const [key,x,z]of [['house',50,50],['kitchen',60,50],['supply-5',40,50]]){assert.equal(plan(s,key,x,z),'');s.projects.at(-1).work=PROJECTS[key].work;}
const site = addSite(s,'gathering',{x:55,z:60});
site.work=0;
s.view={speed:1,paused:true,position:[20,35,20],target:[1,2,3],zoom:1};
const values=new Map(),slots=saveSlots({getItem:key=>values.get(key)||null,setItem:(key,value)=>values.set(key,value)});
const named=slots.create('Integration village','sandbox',save(s));
const server=await serve();let browser;
try{
 browser=await launchBrowser();const page=await browser.newPage({viewport:{width:1440,height:1000}});page.setDefaultTimeout(30000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(({key,value,slotKey,slotData})=>{if(!sessionStorage.getItem('integration-fixture')){localStorage.setItem(key,value);localStorage.setItem(slotKey,slotData);sessionStorage.setItem('integration-fixture','1');}},{key:SANDBOX_SAVE,value:save(s),slotKey:SLOT_KEY,slotData:values.get(SLOT_KEY)});
 await page.goto(`http://127.0.0.1:${server.address().port}/v2/?mode=sandbox`);
 const dialog=page.locator('#management');
 // Keep direct actions and the optional pinned destination on one line.
 await page.locator('#almanac-menu > summary').click();
 await page.locator('#dock-pin').selectOption('items');
 await page.keyboard.press('Escape');
 for (const [width,height] of [[1280,720],[1440,900],[1600,900]]) {
  await page.setViewportSize({width,height});
  const row=await page.locator('#village-actions').evaluate(dock=>[...dock.children].filter(b=>b.offsetWidth).map(b=>{
   const box=b.getBoundingClientRect();
   return {y:box.y+box.height/2,left:box.left,right:box.right};
  }));
  assert(row.every(b=>Math.abs(b.y-row[0].y)<2 && b.left>=0 && b.right<=width),'one dock row at '+width);
 }
 await page.setViewportSize({width:1440,height:1000});
 await page.locator('#pinned-view').click();
 assert(await dialog.locator('[data-manage="items"][aria-pressed="true"]').isVisible());
 await page.keyboard.press('Escape');
 for(const view of ['resources','items','crafting','water','power','finances']){
  await page.locator('#almanac-menu > summary').click();
  if(view==='finances')await page.locator('#almanac-menu [data-manage="resources"]').click();
  // Finances is reached through the open Almanac's own tab; the dock button of the same name sits under the modal.
  await (view==='finances'?dialog:page).locator(`[data-manage="${view}"]:visible`).first().click();assert(await dialog.isVisible());
  if(view==='resources'){assert(await page.locator('#production-sites').isVisible());assert((await dialog.innerText()).includes('Cold storage')||(await dialog.innerText()).includes('Processing record'));}
  if(view==='resources'){
   const search=page.locator('#resource-search');
   await search.fill('timber');
   assert.equal(await page.locator('#purchase').inputValue(),'wood');
   await search.press('Enter');
   assert(await page.locator('.stock-card:focus').count(),'Enter focuses a match without buying');
   await search.fill('unknown supply');
   assert(!await page.locator('#town').isVisible(),'no stale quote');
   await search.fill('');
   await page.locator('#purchase-method').selectOption('delivery');
  }
  if(view==='power'){
   await page.locator('#network-search').fill('kitchen');
   assert.equal(await page.locator('.network-entry').count(),1);
   assert.match(await page.locator('#network-detail').innerText(),/kitchen/i);
   const toggle=page.locator('#network-detail [data-action="power"]');
   await toggle.click();
   assert(await toggle.evaluate(button=>button===document.activeElement),'same action keeps focus');
   await toggle.click();
   await page.locator('[data-network-filter="connections"]').click();
   assert(await page.locator('#network-connections').isVisible());
  }
  if(view==='items'){
   assert.equal(await page.locator('#purchase-method').inputValue(),'delivery');
   await page.locator('#purchase-method').selectOption('pickup');
   assert((await dialog.innerText()).includes('Garden tools'));assert(!(await page.locator('#production-sites').isVisible()));}
  if(view==='crafting'){assert(await dialog.getByRole('button',{name:'Make',exact:true}).isVisible());assert(await dialog.getByRole('button',{name:'Repair',exact:true}).isVisible());assert(await page.locator('.craft-entry').count()>3);}
  await mkdir('artifacts/integration-management',{recursive:true});
  if(['items','crafting'].includes(view))await page.screenshot({path:`artifacts/integration-management/${view}.png`});
  await page.keyboard.press('Escape');assert(!await dialog.isVisible());
 }
 await page.locator('[data-panel-toggle="people"]').click();await page.getByRole('button',{name:'View Iara',exact:true}).click();
 await page.locator('#people button:has-text("Work & home")').click();
 const home=page.getByLabel('Assign home for Iara');await home.selectOption(String(s.projects.find(p=>p.key==='house').id));assert.equal(await home.inputValue(),String(s.projects.find(p=>p.key==='house').id));
 await page.getByRole('button',{name:'Close residents',exact:true}).click();
 // Dismantling is never a side effect of inspecting or pressing Enter.
 await page.locator('[data-panel-toggle="projects-panel"]').click();
 const meters=page.locator('#tasks .construction-meters progress');
 assert.deepEqual(await meters.evaluateAll(bars=>bars.map(b=>b.value)),[1,0],'all deliveries complete before assembly');
 assert(await meters.evaluateAll(([first,second])=>first.getBoundingClientRect().right<second.getBoundingClientRect().left),'progress bars do not overlap');
 await page.locator('#completed-title').click();
 await page.locator('#completed-tasks .task button').first().click();
 await page.locator('#building-tabs [data-page=Maintenance]').click();
 const remove=page.locator('#remove-building'),undo=page.locator('#undo-removal');
 for(const key of ['Escape','Enter']) {
  await remove.click();
  assert.equal(await page.locator('.building-decision :focus').innerText(),'Keep building');
  await page.keyboard.press(key);
  await page.locator('.building-decision').waitFor({state:'detached'});
  assert(await remove.isVisible() && !await undo.isVisible());
 }
 await remove.click();
 const confirm=page.locator('.building-decision .destructive');
 assert.match(await confirm.innerText(),/^Salvage .+/);
 await page.locator('.removal-choices [data-mode="demolish"]').click();
 assert.match(await confirm.innerText(),/^Demolish .+/);
 await confirm.click();
 await undo.click();
 assert(await remove.isVisible());
 await page.keyboard.press('Escape');
 // A full store must leave the live village available for export. Neither
 // the menu nor loading an older named copy can silently drop newer progress.
 await page.evaluate(()=>{
   const original=Storage.prototype.setItem;
   window.restoreWrites=()=>{ Storage.prototype.setItem=original; };
   Storage.prototype.setItem=()=>{ throw new DOMException('Test storage full','QuotaExceededError'); };
 });
 await page.locator('.view-menu > summary').click();
 await page.locator('#main-menu').click();
 const saves=page.locator('.village-saves');
 await saves.getByRole('button',{name:'Export current progress'}).waitFor();
 await saves.getByRole('button',{name:'Load',exact:true}).click();
 assert.match(await saves.locator('[role=status]').innerText(),/could not autosave/);
 const exported=page.waitForEvent('download');
 await saves.getByRole('button',{name:'Export current progress'}).click();
 const file=await exported;
 // A shared Chromium session exposes downloads as streams without a local path.
 const live=await json(await file.createReadStream());
 assert.equal(live.people[0].home,s.projects.find(p=>p.key==='house').id);
 await page.evaluate(()=>window.restoreWrites());
 await saves.locator('.save-close').click();
 if(!await page.locator('#restart').isVisible())await page.locator('.view-menu > summary').click();
 await page.locator('#restart').click();
 await Promise.all([page.waitForEvent('load'),page.locator('#confirm-reset').click()]);
 const preserved=await page.evaluate(({key,id})=>{const db=JSON.parse(localStorage.getItem(key));return {active:db.active.sandbox,data:db.slots.find(slot=>slot.id===id).data};},{key:SLOT_KEY,id:named.id});
 assert.equal(preserved.active,undefined);const village=JSON.parse(preserved.data);assert.equal(village.landSeed,42);assert(village.projects.some(p=>p.key==='house'));
 assert.equal(village.people[0].home,s.projects.find(p=>p.key==='house').id,'the last home assignment is preserved in the old named village');
 await page.reload();
 const after=await page.evaluate(({key,id,auto})=>({data:JSON.parse(localStorage.getItem(key)).slots.find(slot=>slot.id===id).data,seed:JSON.parse(localStorage.getItem(auto)).landSeed}),{key:SLOT_KEY,id:named.id,auto:SANDBOX_SAVE});
 assert.equal(after.data,preserved.data,'new-world autosave and pagehide cannot overwrite the old named village');assert.notEqual(after.seed,42);
 console.log('PASS restarting and reloading a new world preserves the previous named village and its last edits');
 assert.deepEqual(errors,[]);console.log('PASS all six management views, shared equipment, crafting and resident home assignment without browser errors');
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
