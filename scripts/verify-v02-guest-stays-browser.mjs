// The Weekend guests page and the guests themselves on the map. Set SHOTS to a folder for pictures.
import assert from 'node:assert/strict';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';
import {advanceUntil, seedSave, village, DAY, HOUR} from './fixtures.mjs';
import {setGuestPlace} from '../web/v02/weekend/simulation.js';
import {stayingGuests} from '../web/v02/weekend/guest-stays.js';

const {s, sites: [home, tent]} = village({buildings: ['home-lane', 'canvas-tent-teal', 'orchard', 'fire-circle'], money: 9000, food: {meals: 200}, time: (4 * 24 + 16.5 - 9) * HOUR});
assert.equal(setGuestPlace(s, home.id, 'all'), '');
home.lodging.ready = true; home.lodging.week = 0;
home.lodging.stay = {phase: 'booked', week: 0, meals: 'all', guests: [{name: 'Yara', person: 'yara', look: 1}, {name: 'Otávio', look: 2}], settled: false, paid: false, served: 0, earned: 0, problems: {}, seen: []};
s.lodging.reviews.push({day: 0, stars: 4, by: 'Marta', place: 'Lane house', text: 'There was little to see.'});
advanceUntil(s, () => home.lodging.stay.guests.every(g => g.begun !== null) && home.lodging.stay.guests[0].next === 2, {seconds: DAY, message: 'guests at supper'});
const row = stayingGuests(s)[0];
s.view = {speed: 1, paused: true, position: [(row.x - 32) * 2 + 9, 9, (row.z - 32) * 2 + 9], target: [(row.x - 32) * 2, 1, (row.z - 32) * 2], zoom: 1.6};
const server = await serve(), browser = await launchBrowser();
try {
  const page = await browser.newPage({viewport: {width: 1440, height: 900}, deviceScaleFactor: process.env.SHOTS ? 2 : 1});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await seedSave(page, s, {once: true});
  await page.goto('http://127.0.0.1:' + server.address().port + '/v2/?mode=story');
  await page.waitForFunction(() => document.getElementById('world').width > 300);
  if (process.env.SHOTS) { await page.waitForTimeout(15000); await page.screenshot({path: process.env.SHOTS + '/guests-at-supper.png'}); }
  await page.keyboard.press('o');
  await page.click('[data-page-section=guests]');
  const card = page.locator('.neighbour-card').filter({hasText: 'Guests for the weekend'});
  assert.match(await card.innerText(), /Guests staying[\s\S]*Yara and Otávio until Sunday/);
  assert.match(await card.innerText(), /4\.0 of 5 stars from 1 review/);
  assert.equal(await page.inputValue('[data-neighbour=guest-place]'), String(tent.id));
  if (process.env.SHOTS) await page.screenshot({path: process.env.SHOTS + '/guests-page.png'});
  await page.selectOption('[data-neighbour=guest-meals]', 'none');
  await page.click('[data-neighbour=guests-open]');
  assert.match(await card.innerText(), /Open to guests/);
  await page.selectOption(`[data-neighbour=guest-meals-${tent.id}]`, 'breakfast');
  assert.equal(await page.inputValue(`[data-neighbour=guest-meals-${tent.id}]`), 'breakfast');
  await page.click(`[data-neighbour=cancel-guests-${tent.id}]`);
  assert.equal(await page.inputValue('[data-neighbour=guest-place]'), String(tent.id));
  await page.click(`[data-neighbour=cancel-guests-${home.id}]`);
  assert.match(await card.innerText(), /goes back to the residents when these guests have left/);
  assert.deepEqual(errors, []);
  console.log('PASS opening a tent, changing meals, closing with and without guests, and reviews');
} finally {
  await browser.close();
  server.close();
}
