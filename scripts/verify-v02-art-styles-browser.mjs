import assert from 'node:assert/strict';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';
import {seedSave, village} from './fixtures.mjs';

const {s} = village({fast:false});
s.view = {speed:1, paused:true, position:[20,35,20], target:[1,2,3], zoom:1};
s.rain = false;
const server = await serve();
const browser = await launchBrowser();
try {
  const page = await browser.newPage({viewport:{width:1280,height:720}});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', msg => {
    if (msg.type() === 'error' && /shader|WebGL/i.test(msg.text())) errors.push(msg.text());
  });
  await seedSave(page,s);
  await page.goto(`http://127.0.0.1:${server.address().port}/v2/?mode=story`);
  const picker = page.getByRole('combobox',{name:'Art style',exact:true});
  const open = () => page.locator('.view-menu > summary').click();
  await open();
  assert.equal(await picker.inputValue(),'miniature');
  assert.deepEqual(await picker.locator('option').allTextContents(),
    ['Handmade miniature','Cordel woodcut','Gouache countryside']);
  // Compare only the map, away from the menu and the HUD.
  const sample = async () => {
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    return page.screenshot({clip:{x:260,y:180,width:420,height:280}});
  };
  const miniature = await sample();
  await picker.selectOption('cordel');
  const print = await sample();
  await picker.selectOption('gouache');
  const gouache = await sample();
  assert(!print.equals(miniature) && !print.equals(gouache) && !miniature.equals(gouache));
  await page.reload();
  await open();
  assert.equal(await picker.inputValue(),'gouache');
  await page.evaluate(() => localStorage.setItem('solar-friends-art-style','obsolete'));
  await page.reload();
  await open();
  assert.equal(await picker.inputValue(),'miniature');
  assert.deepEqual(errors,[]);
  console.log('PASS art styles, paused redraw, persistence and unknown preference fallback');
} finally {
  await browser.close();
  server.close();
}
