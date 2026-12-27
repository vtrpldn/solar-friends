import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';
import {village,seedSave} from './fixtures.mjs';

const server=await serve(0),browser=await launchBrowser();
const root=`http://127.0.0.1:${server.address().port}/v2/`;
const errors=[];
try {
  const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce',contrast:'more'});
  page.on('pageerror',e=>{ errors.push(e.message); console.error(e.message); });
  page.setDefaultTimeout(20000);
  const {s}=village({story:true,buildings:['supply-6','kitchen','house']});
  s.view={speed:1,paused:true,position:[64,35,64],target:[0,0,0],zoom:1};
  await seedSave(page,s,{once:true});
  const el=s=>page.locator(s);
  const shot=async name=>{
    if(!process.env.ACCESS_SCREENSHOTS)return;
    await mkdir('artifacts/accessibility',{recursive:true});
    await page.screenshot({path:'artifacts/accessibility/'+name+'.jpg',quality:82});
  };
  const inside=async (name,...selectors)=>{
    const issues=await page.evaluate(selectors=>selectors.flatMap(selector=>{
      const node=document.querySelector(selector);
      if(!node?.checkVisibility())return [selector+' not shown'];
      const {left,top,right,bottom}=node.getBoundingClientRect();
      return left < -1 || top < -1 || right>innerWidth+1 || bottom>innerHeight+1 || node.scrollWidth>node.clientWidth+2
        ? [selector+' '+JSON.stringify({left,top,right,bottom,scroll:node.scrollWidth,client:node.clientWidth})] : [];
    }),selectors);
    if(issues.length)errors.push(name+' ' +issues.join(', '));
  };
  const field=name=>el('#accessibility-dialog [name="'+name+'"]');
  const open=()=>el('#accessibility').click();
  const close=()=>el('#accessibility-dialog .primary-action').click();

  await page.goto(root+'menu.html');
  await el('#accessibility-dialog').waitFor({state:'attached'});
  assert.equal(await el('html[data-reduced-motion][data-high-contrast]').count(),1);
  assert.match(await el('.motion').innerText(),/Play scene/);
  assert.equal(await el('.panorama').getAttribute('src'),null,'no live panorama loaded for reduced motion');
  await open();
  await field('motion').selectOption('reduced');
  await field('contrast').selectOption('high');
  await field('text').selectOption('large');
  assert.equal(await el('html[data-large-text]:not([data-scaled])').count(),1);
  await field('scale').selectOption('90');
  await inside('compact settings','#accessibility-dialog');
  await field('scale').selectOption('120');
  await shot('settings');
  await inside('settings','#accessibility-dialog');
  await close();
  await page.emulateMedia({reducedMotion:'no-preference',contrast:'no-preference'});
  await shot('menu');
  await inside('menu','.welcome','.menu-actions','#accessibility','.motion');
  await el('[data-start=story]').click();
  await shot('setup');
  await inside('setup','#world-setup');
  await el('#setup-back').click();
  await el('#saved-villages').click();
  await shot('saved-villages');
  await inside('saved villages','.village-saves','.save-foot');
  await page.keyboard.press('Escape');

  await page.goto(root+'?mode=story');
  await el('#village-actions').waitFor();
  await page.evaluate(()=>document.fonts.ready);
  assert.equal(await el('html[data-scaled][data-large-text][data-reduced-motion][data-high-contrast]').count(),1);
  await el('#almanac-menu summary').click();
  await el('#dock-pin').selectOption('items');
  await page.keyboard.press('Escape');
  for(const [width,height] of [[1280,720],[1440,900],[1600,900]]){
    await page.setViewportSize({width,height});
    // setViewportSize can resolve before the game's resize event updates Three.js.
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => resolve())));
    await shot('village-'+width);
    await inside('desktop '+width,'#world','.time','.time [data-panel=finances]','#village-actions');
    await el('#almanac-menu summary').click();
    await inside('almanac '+width,'#almanac-menu .almanac-choices');
    await el('#systems-menu summary').click();
    assert(!await el('#almanac-menu .almanac-choices').isVisible());
    await inside('systems '+width,'#systems-menu .almanac-choices','#supplies');
    assert(await page.evaluate(()=>{
      const nodes=[document.querySelector('.time .resource-trend'),
        ...['food','power','water','sanitation'].map(id=>document.querySelector('#supplies [data-need='+id+'] .resource-trend')),
        document.querySelector('#clock')];
      const previous=nodes.map(el=>el.textContent);
      const worst=['−R$ 1.785,70 in 24 h','✓ ~124.6 d left','! Grid backup','! No drinking water','! Residents waiting','Day 312 · 12:45'];
      nodes.forEach((el,i)=>el.textContent=worst[i]);
      const fits=document.querySelector('.time').getBoundingClientRect().right<=innerWidth &&
        nodes.slice(0,-1).every(node=>{
          const card=node.closest('button');
          return card.scrollWidth<=card.clientWidth+1 && card.scrollHeight<=card.clientHeight+1;
        });
      nodes.forEach((el,i)=>el.textContent=previous[i]);
      return fits;
    }),'long supply and clock labels at '+width);
    assert(await page.evaluate(()=>{
      const box=q=>document.querySelector(q).getBoundingClientRect();
      return box('#show-alerts').right<=box('.time').left &&
        Math.abs(box('#world').width-innerWidth)<1 && Math.abs(box('#world').height-innerHeight)<1;
    }),'scaled text keeps HUD separate and canvas at native size');
    await el('#systems-menu [data-manage=water]').click();
    await shot('water-'+width);
    assert(await page.evaluate(()=>{
      const child=document.querySelector('.network-entry[aria-pressed=true] small');
      return child && getComputedStyle(child).color===getComputedStyle(child.closest('button')).color;
    }),'high contrast for selected details');
    await inside('water '+width,'#management','.management-tabs','.network-toolbar');
    await page.keyboard.press('Escape');
  }
  await page.setViewportSize({width:1280,height:720});
  for (const [key,selector] of [
    ['n','#people'],['b','#build'],['i','#resource-screen'],['m','#finance-screen'],
    ['o','#neighbours-screen'],['y','#resource-screen'],['k','#resource-screen'],
    ['p','#network-screen'],['c','#crafting-screen'],['h','.reserve-ledger'],
    ['z','.directory-tools'],['j','#projects-panel'],['t','#terrain-panel'],
    ['l','#lens-panel'],['v','.view-menu .controls'],
  ]) {
    await page.keyboard.press(key);
    await el(selector).waitFor();
    await shot('view-'+key);
    // Tall lists scroll inside the almanac. Measure their viewport, not the full list.
    const pane=await el(selector).evaluate(node=>Boolean(node.closest('.management-main')));
    await inside('scaled '+key,pane?'.management-main':selector);
    if(key!=='v')await page.keyboard.press('Escape');
  }
  await open();
  assert.equal(await field('scale').inputValue(),'120');
  assert.equal(await field('text').inputValue(),'large');
  await el('#accessibility-dialog button[type=button]').click();
  assert(await page.evaluate(()=>document.querySelector('html:not([data-high-contrast]):not([data-large-text]):not([data-scaled]):not([data-reduced-motion])')!==null));
  await page.emulateMedia({reducedMotion:'reduce'});
  await el('html[data-reduced-motion]').waitFor({state:'attached'});
  await field('motion').selectOption('full');
  assert.equal(await el('html[data-reduced-motion]').count(),0,'user setting overrides operating system');
  await page.keyboard.press('Escape');
  await el('#accessibility-dialog').waitFor({state:'hidden'});
  assert.equal(await el('#pause').getAttribute('aria-label'),'Resume simulation');
  assert.deepEqual(errors,[]);
  console.log('PASS accessibility settings, system defaults, menu persistence, independent text and UI scale, and desktop panel fit');
} finally { await browser.close(); await new Promise(done=>server.close(done)); }
