// The player answers the roda, reads how a resident is doing, and sees a friend leave.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';
import {village, seedSave, DAY, HOUR} from './fixtures.mjs';
import {ensureCommunity} from '../web/v02/weekend/village-life.js';
import {wellbeing} from '../web/v02/weekend/wellbeing.js';
import {holdRoda} from '../web/v02/weekend/roda.js';

const server = await serve(0), browser = await launchBrowser();
try {
  await mkdir('artifacts/roda', {recursive: true});
  const {s} = village({buildings: ['gathering', 'camp-kitchen', 'home-shared'], time: 6 * DAY + 11 * HOUR, fast: false});
  const c = ensureCommunity(s), voices = {say() {}, note() {}}, luz = s.people[2], bento = s.people[1];
  c.week = 0; c.lastRodaDay = 6;
  wellbeing(luz).strain = {food: 30}; wellbeing(s.people[3]).strain = {food: 14}; wellbeing(bento).strain = {rest: 20};
  luz.wellbeing.ill = {cause: 'food', since: 0, care: 12}; bento.wellbeing.ignored = 1;
  holdRoda(s, c, s.people, voices);
  s.view = {speed: 1, paused: true, position: [64, 35, 64], target: [0, 0, 0], zoom: 1};
  const page = await browser.newPage({viewport: {width: 1440, height: 1000}}), errors = [];
  page.on('pageerror', e => errors.push(e.stack)); page.setDefaultTimeout(30000);
  await seedSave(page, s);
  await page.goto(`http://127.0.0.1:${server.address().port}/v2/?mode=story`);
  await page.locator('.time [data-panel=finances] b').waitFor();
  await page.keyboard.press('o');
  await page.locator('#management[data-screen=neighbours]').waitFor();
  await page.locator('[data-page-section=roda]').click();
  const question = page.locator('.roda-question').first();
  assert.match(await question.innerText(), /Luz.*with Cauã/s);
  await page.screenshot({path: 'artifacts/roda/questions.png'});
  await page.locator('[data-neighbour=roda-food-cook]').click();
  assert.match(await page.locator('.roda-question').first().innerText(), /Agreed · Cook ahead/);
  assert.match(await page.locator('#neighbours-screen').innerText(), /In force · Cook ahead/);
  await page.locator('[data-page-section=invite]').click();
  assert.match(await page.locator('#neighbours-screen').innerText(), /likes what they see|would not move in yet/);
  await page.screenshot({path: 'artifacts/roda/visit.png'});
  await page.keyboard.press('Escape');
  await page.keyboard.press('n');
  await page.locator('[data-resident=luz] button').click();
  assert.match(await page.locator('#resident-detail').innerText(), /How life here is going/i);
  assert.match(await page.locator('#resident-detail').innerText(), /Ill after too many missed meals/);
  await page.locator('#resident-detail').getByText('How life here is going').scrollIntoViewIfNeeded();
  await page.screenshot({path: 'artifacts/roda/resident.png'});
  assert.deepEqual(errors, []);
  await page.close();

  // A friend who is at the road leaves the scene and the roster.
  bento.farewell = {since: s.time, topic: 'rest', gone: true}; s.view.paused = false;
  const second = await browser.newPage({viewport: {width: 1440, height: 1000}});
  second.on('pageerror', e => errors.push(e.stack)); second.setDefaultTimeout(30000);
  await seedSave(second, s);
  await second.goto(`http://127.0.0.1:${server.address().port}/v2/?mode=story`);
  await second.locator('.time [data-panel=finances] b').waitFor();
  await second.waitForTimeout(4000);
  await second.keyboard.press('n');
  await second.locator('[data-resident=luz]').waitFor();
  assert.equal(await second.locator('[data-resident]').count(), 4);
  assert.equal(await second.locator('[data-resident=bento]').count(), 0);
  assert.deepEqual(errors, []);
  console.log('PASS roda questions, answers, applicant visit, resident wellbeing and a departure on screen');
} finally { await browser.close(); server.close(); }
