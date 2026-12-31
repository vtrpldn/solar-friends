// What people eat, on the Food page, a resident's page, the roda and the field planner.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';
import {village, seedSave, DAY, HOUR} from './fixtures.mjs';
import {ensureCommunity} from '../web/v02/weekend/village-life.js';
import {holdRoda} from '../web/v02/weekend/roda.js';
import {noteMeal} from '../web/v02/weekend/diet.js';

const {s} = village({buildings: ['gathering', 'camp-kitchen'], time: 5 * DAY, fast: false, materials: {cassava: 20, corn: 10}});
const c = ensureCommunity(s);
for (let day = 0; day < 8; day++) {
  s.time = (5 + day) * DAY + 4 * HOUR;
  for (const [i, r] of s.people.entries()) {
    noteMeal(s, r, {staples: 1}); noteMeal(s, r, {staples: .6, pulses: .4});
    if (i > 2 || day % 4 === 0) noteMeal(s, r, {vegetables: 1});
  }
}
s.people[0].wellbeing = {strain: {diet: 9}, ignored: 0}; s.people[1].wellbeing = {strain: {diet: 7}, ignored: 0};
s.people[2].diet.lack = 34;
c.week = 0; c.lastRodaDay = 6;
holdRoda(s, c, s.people, {say() {}, note() {}});
s.view = {speed: 1, paused: true, position: [64, 35, 64], target: [0, 0, 0], zoom: 1};

const server = await serve(0), browser = await launchBrowser();
try {
  await mkdir('artifacts/diet', {recursive: true});
  const page = await browser.newPage({viewport: {width: 1440, height: 1000}, deviceScaleFactor: Number(process.env.SHOT_SCALE) || 1}), errors = [];
  page.on('pageerror', e => errors.push(e.stack)); page.setDefaultTimeout(45000);
  await seedSave(page, s);
  await page.goto(`http://127.0.0.1:${server.address().port}/v2/?mode=story`);
  await page.locator('.time [data-panel=finances] b').waitFor();
  await page.keyboard.press('i');
  await page.locator('.management-tabs [data-manage="food"]').click();
  const card = page.locator('.diet-card');
  assert.match(await card.innerText(), /3 of 5 residents eat too much of the same/);
  assert.match(await card.innerText(), /Milk\s+0 of 7 days\s+From goats/);
  assert.match(await card.innerText(), /Luz: tired after weeks of narrow meals/);
  assert.equal(await card.locator('.diet-week').count(), 6);
  await card.scrollIntoViewIfNeeded();
  await page.screenshot({path: 'artifacts/diet/food.png'});
  await card.locator('[data-action=mixed-shopping]').click();
  assert.equal(await card.locator('[data-action=mixed-shopping]').getAttribute('aria-pressed'), 'true');
  await page.keyboard.press('Escape');
  await page.keyboard.press('o');
  await page.locator('#management[data-screen=neighbours]').waitFor();
  await page.locator('[data-page-section=roda]').click();
  const question = page.locator('.roda-question', {hasText: 'same pot day after day'});
  assert.match(await question.innerText(), /Promise to grow what is missing/);
  await question.scrollIntoViewIfNeeded();
  await page.screenshot({path: 'artifacts/diet/roda.png'});
  await page.keyboard.press('Escape');
  await page.keyboard.press('n');
  await page.locator('[data-resident=luz] button').click();
  assert.match(await page.locator('#resident-detail').innerText(), /Diet: narrow, little or no .*milk this week/);
  await page.locator('#resident-detail').getByText('How life here is going').scrollIntoViewIfNeeded();
  await page.screenshot({path: 'artifacts/diet/resident.png'});
  await page.keyboard.press('Escape');
  await page.keyboard.press('b');
  await page.locator('#build-search').fill('cultivated');
  await page.locator('#build-field').click();
  await page.locator('#field-crop').waitFor();
  const note = page.locator('#field-diet');
  await page.locator('#field-crop').selectOption('greens');
  const first = await note.innerText();
  await page.locator('#field-crop').selectOption('cassava');
  await page.locator('#field-pair').selectOption('');
  console.log(first, '|', await note.innerText());
  assert.match(first, /This field brings vegetables/);
  assert.match(await note.innerText(), /These crops do not add any/);
  await page.screenshot({path: 'artifacts/diet/field.png'});
  assert.deepEqual(errors, []);
  console.log('PASS diet on the Food page, at the roda, on a resident and in the field planner');
} finally { await browser.close(); server.close(); }
