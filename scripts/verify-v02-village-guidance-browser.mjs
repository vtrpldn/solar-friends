import assert from 'node:assert/strict';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';
import {village,seedSave,advanceUntil} from './fixtures.mjs';
import {prepareCamp,arrangeGear} from '../web/v02/weekend/simulation.js';

const {s}=village({camp:false});
prepareCamp(s);
arrangeGear(s);
advanceUntil(s,()=>!s.unpack,{seconds:150});
s.view={paused:true,speed:1,position:[20,35,20],target:[1,2,3],zoom:1};
const server=await serve(0),browser=await launchBrowser();
try {
  const page=await browser.newPage({viewport:{width:1024,height:660}});
  page.setDefaultTimeout(30000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await seedSave(page,s);
  await page.addInitScript(()=>localStorage.setItem('solar-friends.dock-pin','food'));
  await page.goto('http://127.0.0.1:'+server.address().port+'/v2/?mode=story');
  const at=id=>page.locator(id),key=k=>page.keyboard.press(k);
  await at('#village-actions').waitFor();
  await at('#world-loading').waitFor({state:'detached'});
  await key('h');
  const guide=at('.notebook [data-page="guide"]');
  await guide.waitFor();
  assert(await guide.evaluate(el=>el.open));
  assert.match(await guide.innerText(),/15 portions/);
  assert(await guide.locator('p').evaluate(p=>{
    const style=getComputedStyle(p);
    return parseFloat(style.fontSize)>=15&&parseFloat(style.lineHeight)>=1.45*parseFloat(style.fontSize);
  }),'Camp copy stays readable at default scale');
  if(process.env.GUIDE_CAPTURES)await page.screenshot({path:'artifacts/camp.png'});
  await guide.getByText('Hide introductory guidance').click();
  const outlook=at('[data-page="outlook"]');
  await outlook.locator('summary').click();
  const link=outlook.locator('[data-record="outlook-finances"]');
  await link.focus();await key('Enter');
  await at('#almanac-pin').click();
  await at('#almanac-back').click();
  assert(await link.evaluate(el=>document.activeElement===el));
  assert(!await guide.evaluate(el=>el.open));
  await at('#almanac-pin').click();
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('solar-friends.dock-pins'))),['food','finances','overview']);
  await key('Escape');
  await key('v');
  // The details toggle is queued after the shortcut. Wait for the status
  // written by its handler before checking the visible mode.
  await at('.view-menu[open] #save-link-status').filter({hasText:/Story/}).waitFor();
  assert.match(await at('#save-link-status').innerText(),/Story/);
  const rows=at('.view-menu .view-control-row [data-shortcut]');
  assert.equal(await rows.count(),4);
  const coastHidden=await at('#coast-view').evaluate(b=>b.hidden);
  for(const [width,height,large] of [[1440,900,false],[1280,720,true],[1024,660,false]]){
    await page.setViewportSize({width,height});
    await page.evaluate(large=>document.documentElement.toggleAttribute('data-large-text',large),large);
    // Exercise both inland and coastal button counts without changing the map.
    await at('#coast-view').evaluate((b,hidden)=>b.hidden=hidden,width===1024?coastHidden:width===1440);
    assert.deepEqual(await rows.evaluateAll(buttons=>buttons.filter(b=>
      !getComputedStyle(b,'::after').content.includes(b.dataset.shortcut)||
      b.scrollHeight>b.clientHeight+1||b.scrollWidth>b.clientWidth+1||
      b.parentElement.scrollWidth>b.parentElement.clientWidth+1
    ).map(b=>b.id)),[], 'Shortcut containment at '+width);
  }
  if(process.env.GUIDE_CAPTURES)await page.screenshot({path:'artifacts/camera.png'});
  await at('#audio-ambience').focus();await key('ArrowRight');
  await key('Escape');
  await at('#time-skip').click();
  for(const type of ['food','water'])assert(await at('#stop-'+type).isChecked());
  assert(!await at('#stop-built').isChecked());
  assert(await at('#skip-start').isVisible());
  assert(await at('#skip-start').evaluate(el=>{
    const r=el.getBoundingClientRect();
    return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===el;
  }),'Advance visible above the fold with default text');
  if(process.env.GUIDE_CAPTURES)await page.screenshot({path:'artifacts/advance.png'});
  await at('#skip-outlook').click();
  await outlook.locator('p').first().waitFor();
  await key('Escape');
  await page.close();

  const {s:shop}=village({fast:false,wood:0,materials:{tool_heads:0,'carpentry-tools':0},
    buildings:[{key:'supply-5',x:40,z:39}]});
  shop.view=s.view;
  const tab=await browser.newPage({viewport:{width:1280,height:720}});
  tab.on('pageerror',e=>errors.push(e.message));
  await seedSave(tab,shop);
  await tab.goto('http://127.0.0.1:'+server.address().port+'/v2/?mode=story');
  await tab.locator('#systems-menu > summary').click();
  await tab.locator('#systems-menu [data-manage="crafting"]').click();
  const craft=tab.locator('#crafting-screen');
  await craft.locator('[data-craft-focus="entry-craft_garden-tools"]').click();
  await craft.getByRole('button',{name:'Queue order'}).click();
  if(process.env.GUIDE_CAPTURES)await tab.screenshot({path:'artifacts/order.png'});
  const input=craft.locator('[data-craft-focus="find-tool_heads"]');
  await input.focus();
  await tab.keyboard.press('Enter');
  await tab.locator('#resource-search').waitFor();
  assert.match(await tab.locator('#resource-search').inputValue(),/garden tool heads/i);
  await tab.locator('#almanac-back').click();
  assert(await input.evaluate(el=>document.activeElement===el));
  assert.match(await craft.locator('.craft-entry[aria-pressed=true]').innerText(),/Order 1/);
  assert.deepEqual(errors,[]);
}finally{await browser.close();server.close();}
