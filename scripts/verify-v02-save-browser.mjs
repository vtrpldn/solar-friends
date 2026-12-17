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

  await saves.locator('.load-village').click();
  await page.waitForURL(root + '?mode=sandbox');
  await page.locator('#village-actions').waitFor();
  const other = await context.newPage();
  await other.goto(root + 'menu.html');
  const updated = save({...sandbox, time:100});
  await other.evaluate(async data => {
    const {saveSlots} = await import('./save-slots.js');
    const slots = saveSlots();
    slots.track('sandbox');
    if (!slots.autosave('sandbox', data)) throw Error('Second tab could not save.');
  }, updated);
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
  assert.deepEqual(errors, []);
  console.log('PASS menu and in-game import, safe preview and validation, two tabs, copy and pagehide');
} finally {
  await browser?.close();
  server.close();
}
