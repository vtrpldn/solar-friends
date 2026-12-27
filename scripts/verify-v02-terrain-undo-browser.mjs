import assert from 'node:assert/strict';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';
import {village,seedSave} from './fixtures.mjs';

const {s}=village({sandbox:true,seed:42});
// Keep the disposable plot clear when the renderer initializes natural land.
s.naturalLandVersion=s.gatheringLandVersion=s.seedlingLandVersion=1;
s.view={speed:1,paused:true,position:[64,35,66],target:[60,3.45,60],zoom:3};
const browser=await launchBrowser(), server=await serve();
try {
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  // Use real terrain and undo controls. Set up and cancel the later road
  // through the same planning functions used by the path brush.
  await page.route('**/game.js',async route=>{
    const response=await route.fetch();
    await route.fulfill({response,body:await response.text()+`
      window.testRoad=add=>add?plan(s,'road',62,62):erasePathStroke(s,[{x:62,z:62}]);
      window.testHeight=()=>elevationAt(60,60,s.elevationSeed,s.terrainPads);
    `});
  });
  await seedSave(page,s,{mode:'sandbox',once:true});
  await page.goto('http://127.0.0.1:'+server.address().port+'/v2/?mode=sandbox');
  const ready=()=>page.waitForFunction(()=>typeof window.testHeight==='function');
  await ready();
  const undo=page.locator('#terrain-undo');
  const height=()=>page.evaluate(()=>window.testHeight());
  const before=await height();
  await page.keyboard.press('t');
  await page.selectOption('#terrain-radius','12');
  await page.mouse.click(720,450);
  const raised=await height();
  assert(raised>before);
  assert.equal(await page.evaluate(()=>window.testRoad(true)),'');
  for (const expected of [/Open ground restored/,/Undo paused/]) {
    await undo.click();
    assert.match(await page.innerText('#message'),expected);
    assert(await undo.isEnabled());
    assert.equal(await height(),raised);
  }
  assert.equal(await page.evaluate(()=>window.testRoad(false)),'');
  await undo.click();
  assert.match(await page.innerText('#message'),/Terrain edit undone/);
  assert(await undo.isDisabled());
  assert.equal(await height(),before);
  await page.reload();
  await ready();
  assert.equal(await height(),before);
  assert(await undo.isDisabled());
  assert.deepEqual(errors,[]);
  console.log('PASS terrain undo reports partial, blocked and complete results in the paused village');
} finally {
  await browser.close();
  server.close();
}
