import assert from 'node:assert/strict';
import {saveSlots,SLOT_KEY} from '../web/v02/weekend/save-slots.js';
import {saveKey} from '../web/v02/weekend/modes.js';
import {village} from './fixtures.mjs';
import {save} from '../web/v02/weekend/simulation.js';
import {readVillageFile} from '../web/v02/weekend/save-import.js';

{
  const {s} = village({story:true});
  const data = save(s), raw = JSON.parse(data);
  assert.deepEqual(readVillageFile(data), {mode:'story',data});
  for (const bad of ['broken', '{}', '{"version":2,"projects":[]}',
      JSON.stringify({...raw, mode:'unknown'}), JSON.stringify({...raw, version:3}),
      JSON.stringify({...raw, projects:[{key:'constructor'}]}),
      JSON.stringify({...raw, projects:[{key:'house', number:'invalid'}]}),
      JSON.stringify({...raw, log:['<b>markup</b>']}).replaceAll('<','\\u003c'),
      '{"__proto__":{},' + data.slice(1), '{"attribute":1e999,' + data.slice(1)]) {
    assert.throws(() => readVillageFile(bad));
  }
}
console.log('PASS file import validates mode, version, contents and decoded markup before saving');
const values=new Map(),storage={getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v)};
const slots=saveSlots(storage),a=slots.create(' Forest ','story','a'),b=slots.create('Desert','sandbox','b');
slots.autosave('story','new-a');assert.equal(slots.list().find(s=>s.id===a.id).data,'new-a');assert.equal(slots.list().find(s=>s.id===b.id).data,'b');
slots.detach('story');slots.autosave('story','fresh');assert.equal(slots.list().find(s=>s.id===a.id).data,'new-a');
assert.throws(()=>slots.load(a.id),/confirm replacement/,'an unnamed village needs a decision before loading');
assert.equal(storage.getItem(saveKey('story')),'fresh');
slots.load(a.id,{decision:'replace'});assert.equal(storage.getItem(saveKey('story')),'new-a');slots.rename(a.id,'River');assert.equal(slots.list().find(s=>s.id===a.id).name,'River');
slots.remove(a.id);slots.autosave('story','after-delete');assert.equal(slots.list().length,1);assert.throws(()=>slots.create('  ','story','x'));assert(values.has(SLOT_KEY));
console.log('PASS named save creation, mode isolation, autosaving, fresh games, load, rename and deletion');
const first=slots.create('First','story','one'),second=slots.create('Second','story','two');
assert.equal(slots.autosave('story','stale-tab',first.id),false);assert.equal(slots.list().find(s=>s.id===second.id).data,'two');
console.log('PASS an older open tab cannot overwrite the active named village');

assert.equal(slots.autosave('story','updated-two',second.id),true);
assert.equal(slots.list().find(s=>s.id===second.id).previous,'two');
slots.recover(second.id);
assert.equal(storage.getItem(saveKey('story')),'two');
assert.equal(slots.list().find(s=>s.id===second.id).previous,'updated-two');
// Multiple views of a single origin, including pagehide's final write.
for(const named of [false,true]) {
  const values = new Map();
  const storage = {getItem:key=>values.get(key)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
  const one = saveSlots(storage), two = saveSlots(storage);
  if (named) one.create('Shared','story','first');
  else one.start('story','first');
  one.track('story');
  two.track('story');
  const id = one.active('story'), prior = one.list()[0];
  if (named) assert(two.autosave('story','second',id));
  else two.start('story','second',{decision:'copy'});
  const intact = new Map(values);
  assert.equal(one.current('story').data,'second');
  assert.equal(one.autosave('story','old tab closes',id),false);
  assert.throws(()=>one.detach('story'),/Another tab/);
  if (named) {
    assert.throws(()=>one.rename(id,'stale',prior),/Another tab/);
    assert.throws(()=>one.remove(id,prior),/Another tab/);
  }
  assert.deepEqual(values,intact);
  const copy = one.create('Rescued','story','old tab');
  assert(copy.detached);
  assert.equal(one.list().find(s=>s.id===copy.id).data,'old tab');
  assert.equal(one.active('story'),id);
  assert.equal(one.current('story').data,'second');
  assert.equal(one.autosave('story','still stale',id),false);
  assert(two.autosave('story','third',id));
  assert.equal(two.current('story').data,'third');
  assert(one.autosave('sandbox','separate mode'));
  const imported = one.copy('Imported','story','other village');
  assert.equal(two.current('story').data,'third');
  assert.equal(two.active('story'),id);
  assert.equal(one.list().find(s=>s.id===imported.id).data,'other village');
}
console.log('PASS stale unnamed and same-slot writers cannot overwrite newer saves, including after saving a separate copy');
const {loadVillage}=await import('../web/v02/weekend/load-village.js');
const before=new Map(values);
assert.throws(()=>loadVillage(storage,saveKey('story'),()=>null),/preserved/);
assert.deepEqual(values,before,'failed restoration does not change any saved bytes');
console.log('PASS recoverable previous snapshot and rejected-load preservation');
const {readFileSync}=await import('node:fs');
const game=readFileSync(new URL('../web/v02/weekend/game.js',import.meta.url),'utf8');
const restart=game.slice(game.indexOf('$("confirm-reset").onclick'),game.indexOf('const actionText'));
assert(restart.indexOf('slots.detach(mode)')>=0&&restart.indexOf('slots.detach(mode)')<restart.indexOf('createWeekend(seed)'),'in-game restart detaches named save before creating fresh state');
assert.match(restart,/activeSaveSlot=null/);
console.log('PASS in-game restart preserves the previous named village');

{
  const story=saveKey('story'), sandbox=saveKey('sandbox');
  const files=new Map();
  let blocked;
  const saves=saveSlots({
    getItem:key=>files.get(key)??null,
    removeItem:key=>files.delete(key),
    setItem(key,value) {
      if (blocked===key) throw Error('Quota exceeded');
      files.set(key,value);
    },
  });
  const slot=saves.create('Beach','story','previous');
  saves.autosave('story','latest');
  saves.autosave('sandbox','sandbox data');
  assert.equal(saves.current('story').name,'Beach');
  saves.start('story','unnamed');
  assert.equal(saves.current('story').name,null);
  assert(saves.current('story').updated);
  const original=new Map(files);
  for(const action of ['load','recover']){
    assert.throws(()=>saves[action](slot.id),/confirm replacement/);
    assert.throws(()=>saves[action](slot.id,{decision:'replace',expected:'stale'}),/changed/);
    assert.throws(()=>saves[action](slot.id,{decision:'replace',source:'stale'}),/changed/);
    assert.deepEqual(files,original);
    for(blocked of [SLOT_KEY,story]) {
      assert.throws(()=>saves[action](slot.id,{decision:'copy'}),/Quota/);
      assert.deepEqual(files,original,'failed copy leaves the active village and both snapshots intact');
    }
    blocked=null;
  }
  saves.load(slot.id,{decision:'copy',expected:'unnamed'});
  assert.equal(files.get(story),'latest');
  assert(saves.list().some(s=>s.data==='unnamed'));
  saves.start('story','{broken');
  assert.equal(saves.current('story').data,'{broken','damaged autosave remains available for export');
  assert.throws(()=>saves.start('story','fresh'),/confirm replacement/);
  saves.recover(slot.id,{decision:'copy'});
  assert.equal(files.get(story),'previous');
  assert(saves.list().some(s=>s.data==='{broken'));
  assert.equal(saves.list().find(s=>s.id===slot.id).previous,'latest');
  saves.start('story','again');
  saves.recover(slot.id,{decision:'replace'});
  assert(!saves.list().some(s=>s.data==='again'));
  assert.equal(files.get(story),'latest');
  assert.equal(files.get(sandbox),'sandbox data');
  assert.equal(saves.current('sandbox').updated,Number(original.get(sandbox+'-updated')));
  console.log('PASS unprotected Load, Recover and Start require consent, preserve failed copies and isolate the other mode');
}
