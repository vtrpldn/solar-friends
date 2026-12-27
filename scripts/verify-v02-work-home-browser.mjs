import assert from 'node:assert/strict';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';
import {village, seedSave} from './fixtures.mjs';

const {s, sites: [home]} = village({seed: 0, buildings: ['home-studio'], time: (15 * 1440 + 97) / .45});
s.people[0].energy = 45;
Object.assign(s.people[1], {x: 5.5, z: 44}); // Across the river without a bridge.
s.view = {speed: 1, paused: true, position: [20,35,20], target: [1,2,3], zoom: 2};
const server = await serve();
let browser;
try {
  browser = await launchBrowser();
  const page = await browser.newPage({viewport: {width: 1440, height: 768}});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await seedSave(page, s, {once: true});
  await page.goto('http://127.0.0.1:' + server.address().port + '/v2/?mode=story');
  async function openProfile(id) {
    await page.locator('[data-panel-toggle="people"]:visible').first().click();
    await page.locator('#roster [data-resident="' + id + '"] button').click();
    await page.getByRole('button', {name: 'Work & home'}).click();
  }
  const detail = page.locator('#resident-detail');
  const suggestion = detail.getByRole('button', {name: /Accept suggestion/});
  const picker = detail.locator('select[aria-label^="Assign home"]');
  await openProfile('bento');
  assert(await picker.locator('option[value="' + home.id + '"]').isDisabled());
  assert.equal(await suggestion.count(), 0, 'never suggest a disabled home');

  const search = page.locator('#community-view input');
  const filter = page.locator('#community-view select');
  const focused = locator => locator.evaluate(el => el === document.activeElement);
  const luz = page.locator('#roster [data-resident="luz"] button');
  await detail.getByText('Story', {exact: true}).click();
  assert(await detail.evaluate(el => {
    el.scrollTop = el.scrollHeight;
    return el.querySelector('h2').getBoundingClientRect().bottom < el.getBoundingClientRect().top;
  }));
  await search.fill('Luz');
  assert(await focused(search));
  assert.deepEqual(await page.locator('#roster .person:visible strong').allInnerTexts(), ['Luz']);
  assert.match(await detail.innerText(), /Select a resident/);
  await search.fill('');
  assert.equal(await detail.locator('h2').innerText(), 'Bento');
  assert.equal(await detail.evaluate(el => el.scrollTop), 0);
  await detail.getByText('Work & home', {exact: true}).click();
  await search.fill('Luz');
  assert.equal(await detail.locator('button, input, select').count(), 0);
  await search.pressSequentially('xyz');
  assert(await focused(search));
  assert.match(await detail.innerText(), /No residents match/);
  assert.equal(await detail.locator('button, input, select').count(), 0);
  await search.fill('Luz');
  await page.keyboard.press('Tab');
  assert(await focused(filter));
  await filter.selectOption('town');
  assert(await focused(filter));
  assert.match(await detail.innerText(), /No residents match/);
  await filter.selectOption('all');
  await page.keyboard.press('Tab');
  assert(await focused(luz));
  await page.keyboard.press('Enter');
  assert(await focused(luz));
  assert.equal(await detail.locator('h2').innerText(), 'Luz');
  await detail.getByText('Book one day shift').click();
  await search.fill('');
  await page.locator('#roster [data-resident="bento"] button').click();
  assert(await detail.getByText('Book one day shift').isVisible());
  await luz.click();
  await detail.getByText('Cancel day shift').click();

  await page.reload();
  await openProfile('iara');
  await suggestion.click();
  assert.equal(await picker.inputValue(), String(home.id));
  const panel = detail.locator('.day-shift');
  const repeat = panel.locator('input:not([data-full-day])');
  await panel.getByText('Book one day shift').click();
  await repeat.check();
  if (process.env.SOLAR_EVIDENCE_DIR) await detail.screenshot({path: process.env.SOLAR_EVIDENCE_DIR + '/work-home.png'});

  await page.reload();
  await openProfile('iara');
  assert.equal(await picker.inputValue(), String(home.id));
  assert.match(await panel.innerText(), /next morning/);
  assert(await repeat.isChecked());
  await panel.getByText('Cancel day shift').click();
  await repeat.uncheck();
  await page.reload();
  await openProfile('iara');
  assert.match(await panel.innerText(), /Book one day shift/);
  assert(!await repeat.isChecked());
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  server.close();
}
