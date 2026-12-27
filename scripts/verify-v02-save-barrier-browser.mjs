import assert from 'node:assert/strict';
import {buffer} from 'node:stream/consumers';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';
import {village} from './fixtures.mjs';
import {save,restore} from '../web/v02/weekend/simulation.js';
import {SLOT_KEY,RESCUE_PREFIX} from '../web/v02/weekend/save-slots.js';
import {SANDBOX_SAVE} from '../web/v02/weekend/modes.js';

const {s} = village({sandbox:true,seed:44});
s.view = {speed:1,paused:true,position:[20,35,20],target:[1,2,3],zoom:1};
const old = save(s), next = save({...s,time:100});
const server = await serve(), root = 'http://127.0.0.1:'+server.address().port+'/v2/';
const browser = await launchBrowser();
try {
  const ctx = await browser.newContext({viewport:{width:1280,height:720}});
  const writer = await ctx.newPage(), reader = await ctx.newPage(), errors = [];
  for (const page of [writer,reader]) page.on('pageerror',e=>errors.push(e.message));
  await writer.goto(root+'menu.html');
  // Publish only the first key of a real named save. Keep the second key
  // buffered until the other tab has tried to autosave and rescue its edits.
  const id = await writer.evaluate(async ({old,next})=>{
    const {saveSlots} = await import('./save-slots.js');
    const {SANDBOX_SAVE} = await import('./modes.js');
    const {id} = saveSlots().create('Shared','sandbox',old);
    const slots = saveSlots({
      getItem:k=>localStorage.getItem(k),
      setItem(k,v) {
        if (k===SANDBOX_SAVE) window.finishWrite=()=>localStorage.setItem(k,v);
        else localStorage.setItem(k,v);
      },
    });
    slots.track('sandbox');
    if (!slots.autosave('sandbox',next,id)) throw Error('Could not stage write');
    return id;
  },{old,next});
  async function check(page,raw,count) {
    await page.waitForFunction(({prefix,mode,count,raw})=>
      Object.keys(localStorage).filter(k=>k.startsWith(prefix)).length===count-1 && localStorage.getItem(mode)===raw,
      {prefix:RESCUE_PREFIX,mode:SANDBOX_SAVE,count,raw});
    const db = await page.evaluate(async key=>{
      const {saveSlots}=await import('./save-slots.js');
      return {...JSON.parse(localStorage.getItem(key)),visible:saveSlots().list()};
    },SLOT_KEY);
    assert.equal(db.slots.length,1);
    assert.equal(db.visible.length,count);
    assert.equal(db.active.sandbox,id);
    assert.equal(db.slots[0].data,next);
    assert.equal(db.slots[0].previous,old);
    if (count===2) {
      const copy=restore(db.visible.find(s=>s.name==='Rescue').data);
      assert.equal(copy.time,s.time);
      assert.equal(copy.instantBuild,false);
    }
    return db;
  }
  await reader.goto(root+'menu.html');
  await check(reader,old,1);
  await reader.goto(root+'?mode=sandbox');
  await reader.locator('#village-actions').waitFor();
  await reader.locator('#sandbox-instant').evaluate(button=>button.click());
  await reader.locator('#autosave-warning').waitFor();
  await reader.locator('.view-menu > summary').click();
  await reader.locator('#saved-villages').click();
  const dialog=reader.locator('.village-saves'), status=dialog.locator('[role=status]');
  await dialog.getByText(/Autosave blocked/).waitFor();
  await reader.evaluate(key=>{
    const write=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){
      if (k.startsWith(key)) throw new DOMException('Full','QuotaExceededError');
      return write.call(this,k,v);
    };
    window.retrySave=()=>{Storage.prototype.setItem=write;};
  },RESCUE_PREFIX);
  await dialog.locator('.save-current input').fill('Rescue');
  const submit=dialog.locator('.save-current button');
  await submit.click();
  await status.filter({hasText:'storage is full'}).waitFor();
  assert.deepEqual(await check(reader,old,1),await check(writer,old,1));
  const [download]=await Promise.all([reader.waitForEvent('download'),
    dialog.getByText('Export current progress').click()]);
  const exported=restore((await buffer(await download.createReadStream())).toString());
  assert.equal(exported.instantBuild,false);
  assert.equal(exported.time,s.time);
  await reader.evaluate(()=>window.retrySave());
  await submit.click();
  await status.filter({hasText:'Saved a separate copy'}).waitFor();
  assert.match(await status.innerText(),/still blocked/);
  const saved=await check(reader,old,2);
  assert.deepEqual(await check(writer,old,2),saved);
  const rescueId=saved.visible.find(s=>s.name==='Rescue').id;
  await dialog.locator('[data-slot="'+rescueId+'"] .load-village').click();
  await reader.locator('.save-replace [data-decision=replace]').click();
  await status.filter({hasText:'separate copy is safe'}).waitFor();
  assert.deepEqual(await check(reader,old,2),saved);
  await writer.evaluate(()=>window.finishWrite());
  for (const page of [reader,writer]) assert.deepEqual(await check(page,next,2),saved);
  await reader.goto(root+'menu.html'); // pagehide cannot overwrite the winner
  for (const page of [reader,writer]) {
    await page.reload();
    assert.deepEqual(await check(page,next,2),saved);
  }
  await reader.locator('#saved-villages').click();
  await reader.locator('[data-slot="'+rescueId+'"] .load-village').click();
  await reader.locator('#village-actions').waitFor();
  assert(await reader.locator('#autosave-warning').isHidden());
  const loaded=await reader.evaluate(key=>JSON.parse(localStorage.getItem(key)),SLOT_KEY);
  assert.equal(loaded.active.sandbox,rescueId);
  assert.equal(loaded.slots[0].data,next);
  assert.equal(restore(loaded.slots[1].data).instantBuild,false);
  assert.deepEqual(errors,[]);
  await ctx.close();

  // Reverse order: a story save rolls back a cached index after another
  // tab rescued its own progress. Start with the existing v1 slot format.
  const story = village({story:true,seed:73}).s;
  const initial = save({...story,view:s.view}), mine = save({...story,time:80,view:s.view});
  const original = JSON.stringify({slots:[{id:'existing',name:'Home',mode:'story',data:initial,updated:1}],active:{story:'existing'}});
  const storyCtx=await browser.newContext();
  const a=await storyCtx.newPage(), b=await storyCtx.newPage();
  for (const tab of [a,b]) {
    tab.on('pageerror',e=>errors.push(e.message));
    await tab.goto(root+'menu.html');
  }
  await a.evaluate(async ({original,initial,next})=>{
    const {SLOT_KEY}=await import('./save-slots.js');
    const {STORY_SAVE}=await import('./modes.js');
    localStorage.setItem(STORY_SAVE,initial);
    const pending=JSON.parse(original);
    pending.slots[0].data=next;
    localStorage.setItem(SLOT_KEY,JSON.stringify(pending));
  },{original,initial,next:save({...story,time:40})});
  await b.waitForFunction(key=>!!localStorage.getItem(key),SLOT_KEY);
  const ids=await b.evaluate(async mine=>{
    const {saveSlots}=await import('./save-slots.js');
    const slots=saveSlots();
    slots.track('story');
    return ['Story rescue','Spare'].map(label=>slots.create(label,'story',mine).id);
  },mine);
  await a.evaluate(({key,original})=>localStorage.setItem(key,original),{key:SLOT_KEY,original});
  for (const tab of [a,b]) {
    await tab.reload();
    await tab.locator('#saved-villages').click();
    await tab.locator('[data-slot="'+ids[0]+'"]').waitFor();
    await tab.locator('[data-slot="'+ids[1]+'"]').waitFor();
    assert.equal(await tab.evaluate(k=>localStorage.getItem(k),SLOT_KEY),original);
  }
  await b.locator('[data-slot="'+ids[1]+'"]').getByText('Delete',{exact:true}).click();
  await b.getByRole('button',{name:'Delete village'}).click();
  await b.reload();
  await b.locator('#saved-villages').click();
  assert.equal(await b.locator('[data-slot="'+ids[1]+'"]').count(),0);
  const load=b.locator('[data-slot="'+ids[0]+'"] .load-village');
  await b.evaluate(async ()=>{
    const {STORY_SAVE}=await import('./modes.js');
    const write=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){
      if(k===STORY_SAVE) throw new DOMException('Full','QuotaExceededError');
      return write.call(this,k,v);
    };
  });
  await load.click();
  await b.locator('.village-saves [role=status]').filter({hasText:'storage is full'}).waitFor();
  assert.equal(await b.evaluate(k=>localStorage.getItem(k),SLOT_KEY),original);
  assert.equal(await b.evaluate(k=>JSON.parse(localStorage.getItem(k)).data,RESCUE_PREFIX+ids[0]),mine);
  await b.reload();
  await b.locator('#saved-villages').click();
  await load.click();
  await b.locator('#village-actions').waitFor();
  const after=await b.evaluate(k=>JSON.parse(localStorage.getItem(k)),SLOT_KEY);
  assert.equal(after.active.story,ids[0]);
  assert.equal(after.slots[0].data,initial);
  assert.equal(restore(after.slots[1].data).time,80);
  assert.equal(await b.evaluate(k=>localStorage.getItem(k),RESCUE_PREFIX+ids[0]),null);
  assert.deepEqual(errors,[]);
} finally {await browser.close();server.close();}
