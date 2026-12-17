import assert from 'node:assert/strict';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';
import {village, seedSave} from './fixtures.mjs';

const {s,sys} = village({buildings:['garden','kitchen'], zero:true, materials:{food:8}, fast:false});
sys.nodes[0].water[0] = 0;
s.people[0].needs.hydration = 18;
s.view = {speed:1,paused:true,position:[20,35,20],target:[1,2,3],zoom:1};
const server = await serve();
let browser;
try {
  browser = await launchBrowser();
  const page = await browser.newPage({viewport:{width:1280,height:720}});
  page.setDefaultTimeout(45000);
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  // Change supplies in the paused village between real UI interactions.
  await page.route('**/game.js',async route=>{
    const response = await route.fetch();
    await route.fulfill({response,body:await response.text()+`
      window.changeVillage = ({water,food,dry}) => {
        if (water != null) {
          s.infrastructure.nodes[0].water[0] = water;
          s.people[0].needs.hydration = 100;
        }
        if (food != null) s.materials.food = food;
        if (dry) Object.assign(ensureCultivation(s,s.projects.find(p=>p.key==='garden')).beds[1],
          {stage:'growing',moisture:.09,droughtDamage:.1,irrigation:false});
        refreshUI();
      };
    `});
  });
  await seedSave(page, s);
  await page.goto('http://127.0.0.1:'+server.address().port+'/v2/?mode=story');
  const el = selector => page.locator(selector);
  const banner = el('#alert-banner'), bell = el('#show-alerts'), panel = el('#village-alerts');
  const change = data => page.evaluate(data=>window.changeVillage(data),data);
  const pause = value => page.waitForSelector('body[data-paused="'+value+'"]',{state:'attached'});
  const shortcut = () => page.keyboard.press('Shift+N');
  await banner.waitFor();
  assert.match(await banner.innerText(), /No drinking water/);
  assert.match(await bell.getAttribute('aria-label'), /2 active, 1 urgent/);
  assert.equal(await page.evaluate(()=>document.activeElement.id),'world');
  for (const width of [1280,1440]) {
    await page.setViewportSize({width,height:720});
    assert(await page.evaluate(()=>{
      const rect = selector=>document.querySelector(selector).getBoundingClientRect();
      return rect('#show-alerts').right <= rect('#supplies').left && rect('#supplies').right <= rect('header > .time').left &&
        rect('#alert-banner').top >= rect('body > header').bottom;
    }),'bell and banner clear the supply bar');
  }
  await el('#read-alert').click();
  await panel.waitFor();
  assert.deepEqual(await el('[data-alert]').evaluateAll(els=>els.map(e=>e.dataset.alert)), ['water','food']);
  await el('[data-alert=water] button').click();
  await el('#management[open]').waitFor();
  assert.equal(await el('#management-title').innerText(),'Water & sanitation');
  assert(await el('#network-detail [data-action="carry"]').isEnabled());
  await el('#close-management').click();
  await pause(true);
  await change({water:100});
  await shortcut();
  await panel.waitFor();
  await el('[data-alert-view=resolved]').click();
  assert.match(await el('#alert-entries').innerText(), /No drinking water/);
  await el('[data-alert-view=log]').click();
  assert((await el('.alert-history').count()) > 0);
  await el('#alert-preference').selectOption('urgent');
  await el('#close-alerts').click();
  await change({water:2});
  assert(!await banner.isVisible(), 'warning stays in the list in urgent-only mode');
  await change({food:0});
  assert.match(await banner.innerText(), /No ready food/);
  await el('#dismiss-alert').click();
  await change({food:0});
  assert(!await banner.isVisible());
  assert.equal(await el('#alert-count').innerText(),'2');
  await change({food:30,water:100});
  assert(!await el('#alert-count').isVisible());
  await bell.click();
  assert.match(await el('#alert-entries').innerText(), /No active alerts/);
  await el('#alert-preference').selectOption('off');
  await page.keyboard.press('Escape');
  await panel.waitFor({state:'hidden'});
  assert.equal(await page.evaluate(()=>document.activeElement.id),'show-alerts');
  await change({dry:true});
  assert(!await banner.isVisible());
  await bell.click();
  await el('[data-alert=dry-crops] button').click();
  await el('#cultivation-panel').waitFor();
  assert.equal(await el('#farm-bed').inputValue(),'1','open the affected bed directly');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'close-farm');
  await page.reload();
  await bell.waitFor();
  assert(!await banner.isVisible(),'Off persists across reload');
  await el('#pause').click();
  await pause(false);
  await bell.click();
  await pause(true);
  assert.equal(await el('#alert-preference').inputValue(),'off');
  await shortcut();
  await pause(false);
  assert.deepEqual(errors,[]);
  console.log('PASS desktop alerts, urgency, navigation, quiet modes, history, field inspection, pause and keyboard');
} finally {
  await browser?.close();
  server.closeAllConnections();
  server.close();
}
