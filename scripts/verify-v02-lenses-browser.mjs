import {launchBrowser} from './browser.mjs';
import assert from 'node:assert/strict';
import {serve} from './serve.mjs';
import {mkdir} from 'node:fs/promises';
const out=process.env.LENS_SCREENSHOTS||'/tmp/solar-lenses';await mkdir(out,{recursive:true});
const server=await serve(0);
const browser=await launchBrowser();
const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));
try {
await page.goto(`http://127.0.0.1:${server.address().port}/v2/?utilities-preview&interactions&lighting-hour=12`);
await page.waitForSelector('#lens-toggle');
// The lighting preview starts paused, which also exercises view updates without simulation ticks.
const ids=['power','water','construction','resources','residents','access','food','sanitation','work','land','comfort','ecology','chains'];
for(const id of ids){await page.locator('#lens-toggle').click();await page.locator(`[data-lens="${id}"]`).click();await page.waitForTimeout(850);assert.equal(await page.locator('body').getAttribute('data-lens'),id);assert(await page.locator('#lens-legend').isVisible());console.log(id,await page.locator('#lens-count').innerText());
  if(id==='access'||id==='comfort'){
    // The village is paused here: the walks are measured all the same.
    await page.locator('#lens-results summary').click();
    await page.waitForFunction(()=>{const text=document.getElementById('lens-list').innerText;return text&&!text.includes('Measuring');});
    if(id==='access')assert.match(await page.locator('#lens-list').innerText(),/\d+ m on foot from the shared supplies/);
    await page.locator('#lens-hint .hint-dot').click();
    assert.match(await page.locator('#hint-note').innerText(),/way/);
    await page.locator('#lens-hint .hint-dot').click();
  }
  if(id==='work'){
    assert.match(await page.locator('#lens-count').innerText(),/No blocked jobs/);
    await page.locator('#lens-filter').selectOption('blocked');
    await page.locator('#lens-results').waitFor({state:'hidden'});
    await page.locator('#lens-filter').selectOption('idle');
    await page.locator('#lens-results summary').click();
    await page.locator('#lens-list button').first().waitFor();
    assert(!/tree/i.test(await page.locator('#lens-list').innerText()),'idle sites exclude wild trees');
  }
}
await page.locator('#lens-filter').selectOption('food');
await page.waitForTimeout(850);
await page.screenshot({path:`${out}/chains.png`});
await page.keyboard.press('Escape');assert.equal(await page.locator('body').getAttribute('data-lens'),'');
await page.keyboard.press('l');assert(await page.locator('#lens-panel').isVisible());
await page.locator('[data-lens="power"]').click();await page.waitForTimeout(850);
await page.screenshot({path:`${out}/power.png`});
// A paused village can stop drawing before the next throttled lens refresh.
await page.locator('#lens-results summary').click();
const solar=page.locator('#lens-list button').filter({hasText:/solar farm/i});
await solar.click();
await page.locator('#toggle-building').click();
assert.match(await solar.innerText(),/Switched off · battery/);
assert.doesNotMatch(await solar.innerText(),/generating|supplied/);
await page.locator('#toggle-building').click();
assert.match(await solar.innerText(),/Enabled/);
await page.locator('#close-selection').click();
await page.locator('#lens-results summary').click();
await page.locator('#pause').click(); // Keep buttons clickable while live values refresh.
await page.locator('#lens-results summary').click();await page.locator('#lens-list button').filter({hasText:'Workshop'}).click();
assert(await page.locator('#selection').isVisible());
assert.equal(await page.locator('body').getAttribute('data-lens'),'power');
await page.setViewportSize({width:1000,height:750});await page.screenshot({path:`${out}/small.png`});
await page.keyboard.press('Escape');
assert(!(await page.locator('#selection').isVisible()),'first Escape closes the selection');
assert.equal(await page.locator('body').getAttribute('data-lens'),'power','the lens stays open');
// The workshop selected in the list is centered, but the marker floats above it.
// Find its actual canvas position from its tooltip without reaching into game state.
const center=await page.evaluate(()=>({x:innerWidth/2,y:innerHeight/2}));
let marker;
for(let y=center.y;y>center.y-100;y-=10){
  await page.mouse.move(center.x,y);
  await page.evaluate(()=>new Promise(requestAnimationFrame));
  if(await page.locator('#lens-tooltip').isVisible()&&/Workshop/i.test(await page.locator('#lens-tooltip').innerText())){
    marker={x:center.x,y};break;
  }
}
assert(marker,'the centered workshop has a marker');
await page.mouse.click(marker.x,marker.y);
assert(await page.locator('#selection').isVisible());
assert.match(await page.locator('#selected-name').innerText(),/Workshop/i,'clicking a marker inspects the same project');
await page.keyboard.press('Escape');
await page.keyboard.press('Escape');
assert.equal(await page.locator('body').getAttribute('data-lens'),'');
assert.deepEqual(errors,[]);
} finally { await browser.close();server.close(); }
console.log('PASS every lens selector, filter, keyboard dismissal and empty states; no browser exceptions');
