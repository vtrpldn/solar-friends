// The photo album travels with an exported village and never replaces one already in the browser.
import assert from 'node:assert/strict';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';
import {seedSave,village} from './fixtures.mjs';
import {SLOT_KEY} from '../web/v02/weekend/save-slots.js';
import {text} from 'node:stream/consumers';

const server=await serve(),browser=await launchBrowser();
try{
  const context=await browser.newContext({viewport:{width:1280,height:800}}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(15000);
  const {s}=village();s.albumKey='mine';s.view={speed:1,paused:true,position:[20,35,20],target:[1,2,3],zoom:2};
  await seedSave(page,s,{once:true});
  const root='http://127.0.0.1:'+server.address().port+'/v2/';
  await page.goto(root+'?mode=story');
  await page.locator('.view-menu > summary').click();
  const stored=id=>page.evaluate(async id=>(await import('./photo-store.js')).photos(id),id);
  await page.evaluate(async()=>{
    const {photos}=await import('./photo-store.js');
    const c=document.createElement('canvas');c.width=64;c.height=40;c.getContext('2d').fillRect(0,0,9,9);
    for(const day of [1,2])await photos('mine',{day,caption:'Day out '+day,jpeg:c.toDataURL('image/jpeg')});
  });
  const album=await stored('mine');assert.equal(album.length,2);
  await page.click('#saved-villages');
  const saves=page.locator('.village-saves');
  const [download]=await Promise.all([page.waitForEvent('download'),
    saves.locator('[data-autosave=story]').getByText('Export save').click()]);
  const file=await text(await download.createReadStream());
  assert.deepEqual(JSON.parse(file).photoAlbum,album);
  await saves.locator('[type=file]').setInputFiles({name:'Copy.json',mimeType:'application/json',buffer:Buffer.from(file)});
  const preview=page.locator('.save-preview');
  await preview.getByText('2 photos').waitFor();
  if(process.env.MAP_SHOTS)await page.screenshot({path:'artifacts/photo-import.png'});
  await preview.getByRole('button',{name:'Import as new village'}).click();
  await saves.getByText('Imported “Copy”').waitFor();
  const slot=JSON.parse(await page.evaluate(k=>localStorage.getItem(k),SLOT_KEY)).slots[0];
  const copy=JSON.parse(slot.data);
  assert.equal(copy.photoAlbum,undefined,'pictures stay out of the save');
  assert.notEqual(copy.albumKey,'mine');
  assert.deepEqual(await stored(copy.albumKey),album);
  assert.deepEqual(await stored('mine'),album);
  // Photo storage that fails must not cost anyone their village.
  await page.evaluate(()=>{IDBDatabase.prototype.transaction=()=>{throw Error('blocked');};});
  const [plain]=await Promise.all([page.waitForEvent('download'),
    saves.locator('[data-autosave=story]').getByText('Export save').click()]);
  assert.equal(JSON.parse(await text(await plain.createReadStream())).photoAlbum,undefined);
  await saves.getByText('without its photo album').waitFor();
  await saves.locator('[type=file]').setInputFiles({name:'Again.json',mimeType:'application/json',buffer:Buffer.from(file)});
  await preview.getByRole('button',{name:'Import as new village'}).click();
  await saves.getByText('could not be stored').waitFor();
  assert.deepEqual(errors,[]);
  console.log('PASS album export, import into its own album, and blocked photo storage');
}finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
