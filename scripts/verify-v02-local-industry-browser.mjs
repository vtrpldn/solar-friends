import assert from 'node:assert/strict';
import { serve } from './serve.mjs';
import { launchBrowser } from './browser.mjs';
import { village, seedSave } from './fixtures.mjs';
const server = await serve(0),
  browser = await launchBrowser();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', (error) => {
    errors.push(error.message);
    console.error(error.message);
  });
  page.on('response', (r) => {
    if (r.status() >= 400) console.error(r.status(), r.url());
  });
  page.setDefaultTimeout(45000);
  const { s } = village({ buildings: ['earthworks'], materials: { sifted: 12, fibre: 4 } });
  s.view = { speed: 1, paused: true, position: [20, 35, 20], target: [1, 2, 3], zoom: 1 };
  await seedSave(page, s);
  await page.goto('http://127.0.0.1:' + server.address().port + '/v2/?mode=story');
  await page.locator('#supplies [data-need]').first().waitFor();
  await page.keyboard.press('i');
  const guide = page.locator('#source-guide');
  await guide.locator('summary').click();
  const topic = guide.getByLabel('Reference topic');
  assert.match(await guide.innerText(), /28 kg/);
  await guide.evaluate((e) => e.scrollIntoView({ block: 'start' }));
  if (process.env.SOLAR_EVIDENCE_DIR)
    await page.screenshot({ path: process.env.SOLAR_EVIDENCE_DIR + '/sources.png' });
  const links = new Set();
  for (const value of ['kiln', 'earth', 'air', 'land', 'village', 'trade']) {
    await topic.selectOption(value);
    assert(await guide.evaluate((e) => e.scrollWidth <= e.clientWidth));
    for (const url of await guide.locator('a').evaluateAll((nodes) => nodes.map((n) => n.href))) {
      assert(url.startsWith('https://'));
      links.add(url);
    }
  }
  assert.equal(links.size, 16);
  await guide.locator('summary').click();
  const panel = page.locator('#local-production');
  await panel.locator(':scope > summary').click();
  await panel.getByRole('button', { name: 'Add order' }).click();
  await panel.getByRole('button', { name: 'Replace order' }).waitFor();
  await panel.getByLabel('Supply plan').selectOption('local');
  await panel.getByLabel('Walls', { exact: true }).selectOption('adobe_bricks');
  await panel.locator('summary').filter({ hasText: 'batches' }).click();
  assert.match(await panel.innerText(), /Sun-dry adobe.*days waiting/);
  await panel.getByLabel('Walls', { exact: true }).selectOption('rammed');
  await panel.getByRole('button', { name: 'Apply to next build' }).click();
  await panel.getByRole('button', { name: 'Clear plan' }).waitFor();
  await panel.evaluate((e) => e.scrollIntoView({ block: 'start' }));
  if (process.env.SOLAR_EVIDENCE_DIR)
    await page.screenshot({ path: process.env.SOLAR_EVIDENCE_DIR + '/local-production.png' });
  assert(await panel.evaluate((e) => e.scrollWidth <= e.clientWidth));
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.close();
}
