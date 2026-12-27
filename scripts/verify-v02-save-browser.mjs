import assert from 'node:assert/strict';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';
import {seedSave, village} from './fixtures.mjs';
import {save, restore} from '../web/v02/weekend/simulation.js';
import {SLOT_KEY} from '../web/v02/weekend/save-slots.js';
import {STORY_SAVE, SANDBOX_SAVE} from '../web/v02/weekend/modes.js';

const {s: story} = village({story:true, seed:73});
const {s: sandbox} = village({sandbox:true, seed:44});
sandbox.view = {speed:1, paused:true, position:[20,35,20], target:[1,2,3], zoom:1};
const exported = save(sandbox);
const server = await serve(), root = 'http://127.0.0.1:' + server.address().port + '/v2/';
let browser;
try {
  browser = await launchBrowser();
  const context = await browser.newContext({viewport:{width:1280,height:720}});
  const page = await context.newPage(), errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const saves = page.locator('.village-saves'), status = saves.locator('[role=status]');
  const preview = page.locator('.save-preview');
  const file = data => saves.locator('input[type=file]').setInputFiles({
    name:'River.json', mimeType:'application/json', buffer: Buffer.from(data),
  });
  const read = key => page.evaluate(key => localStorage.getItem(key), key);
  const index = async () => JSON.parse(await read(SLOT_KEY));
  await seedSave(page, story, {once:true});
  await page.goto(root + 'menu.html');
  await page.locator('#saved-villages').click();
  await file('{"bad');
  await status.filter({hasText:'damaged'}).waitFor();
  await file('{"version":2,"projects":[]}');
  await status.filter({hasText:'failed validation'}).waitFor();
  assert.equal(await index(), null);
  assert.equal(await read(STORY_SAVE), save(story));

  await file(JSON.stringify({...sandbox, version:3}));
  await status.filter({hasText:'not a supported'}).waitFor();
  assert.equal(await index(), null);
  assert.equal(await read(STORY_SAVE), save(story));
  await file(exported);
  await preview.waitFor();
  assert.match(await preview.innerText(), /Sandbox · Day 1/);
  await preview.getByRole('button', {name:'Cancel'}).click();
  assert.equal(await index(), null);
  await file(exported);
  await preview.locator('input').fill('Imported');
  await preview.getByRole('button', {name:'Import as new village'}).click();
  await status.filter({hasText:'Imported'}).waitFor();
  const db = await index();
  assert.equal(db.slots.length, 1);
  assert.equal(db.slots[0].name, 'Imported');
  assert.equal(db.slots[0].data, exported);
  assert.deepEqual(db.active, {});
  assert.equal(await read(SANDBOX_SAVE), null);
  assert.equal(await read(STORY_SAVE), save(story));

  // A failed import must leave the existing named slot and both modes intact.
  const original = await read(SLOT_KEY);
  await file(save(story));
  await preview.waitFor();
  await page.evaluate(key => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function(k, value) {
      if (k === key) throw new DOMException('Full', 'QuotaExceededError');
      return write.call(this, k, value);
    };
  }, SLOT_KEY);
  await preview.getByRole('button', {name:'Import as new village'}).click();
  await preview.getByText(/storage is full/).waitFor();
  await preview.getByRole('button', {name:'Cancel'}).click();
  await page.reload();
  await page.locator('#saved-villages').click();
  assert.equal(await read(SLOT_KEY), original);
  assert.equal(await read(STORY_SAVE), save(story));
  assert.equal(await read(SANDBOX_SAVE), null);
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    saves.locator('[data-slot]').getByText('Export save').click(),
  ]);
  const {buffer} = await import('node:stream/consumers');
  assert.deepEqual(await buffer(await download.createReadStream()), Buffer.from(exported));

  // Stop before module evaluation to check what is visible on a slow connection.
  let resume;
  const gate=new Promise(resolve=>{resume=resolve;});
  await page.route('**/game.js',async route=>{await gate;await route.continue();},{times:1});
  await saves.locator('.load-village').click({noWaitAfter:true});
  try {
    await page.locator('#world-loading').waitFor();
    assert.match(await page.locator('#world-loading').innerText(),/Loading/);
    assert(await page.locator('#message').isHidden());
  } finally {resume();}
  await page.locator('#world-loading').waitFor({state:'detached'});
  await page.waitForURL(root + '?mode=sandbox');
  await page.locator('#village-actions').waitFor();
  const other = await context.newPage();
  await other.goto(root + 'menu.html');
  const updated = save({...sandbox, time:100});
  // The menu can be ready before localStorage has received both keys.
  // This case exercises a committed write, not the split-read barrier.
  const binding = {key:SLOT_KEY, raw:SANDBOX_SAVE, id:db.slots[0].id};
  const linked = ({key, raw, id, expected}) => {
    const index = JSON.parse(localStorage.getItem(key));
    const data = localStorage.getItem(raw);
    return !!data && index?.active.sandbox === id &&
      index.slots.find(s=>s.id===id)?.data === data && (!expected || data === expected);
  };
  await other.waitForFunction(linked, binding);
  await other.evaluate(async ({data,id}) => {
    const {saveSlots} = await import('./save-slots.js');
    const slots = saveSlots();
    slots.track('sandbox');
    if (!slots.autosave('sandbox', data, id)) throw Error('Second tab could not save.');
  }, {data:updated,id:binding.id});
  await page.waitForFunction(linked, {...binding, expected:updated});
  await page.bringToFront();
  await page.locator('.view-menu > summary').click();
  await page.locator('#saved-villages').click();
  await saves.getByText('Unsaved changes').waitFor();
  await saves.locator('.save-current input').fill('Rescue');
  await saves.locator('.save-current button').click();
  await status.filter({hasText:'Saved a separate copy'}).waitFor();
  const copied = await index();
  assert.equal(copied.active.sandbox, db.slots[0].id);
  assert.equal(copied.slots[0].data, updated);
  assert.equal(copied.slots[1].name, 'Rescue');
  assert.equal(restore(copied.slots[1].data).time, sandbox.time);
  await file(save(story));
  await preview.waitFor();
  assert.match(await preview.innerText(), /Story · Day 1/);
  await preview.getByRole('button', {name:'Import as new village'}).click();
  await status.filter({hasText:'Imported'}).waitFor();
  assert.equal((await index()).slots.length, 3);
  // Closing the old game with pagehide must not undo the other tab's save.
  await page.goto(root + 'menu.html');
  assert.equal(await read(SANDBOX_SAVE), updated);
  assert.equal(await read(STORY_SAVE), save(story));
  assert.equal((await index()).slots[0].data, updated);
  assert.equal((await index()).active.sandbox, binding.id);
  assert.deepEqual(errors, []);
  console.log('PASS menu and in-game import, safe preview and validation, two tabs, copy and pagehide');
} finally {
  await browser?.close();
  server.close();
}
