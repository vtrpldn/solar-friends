import assert from 'node:assert/strict';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';
import {village,seedSave,DAY,HOUR} from './fixtures.mjs';
import {eventTime,recordEvent} from '../web/v02/weekend/event-history.js';
import {STORY_SAVE} from '../web/v02/weekend/modes.js';

const {s}=village({zero:true,buildings:['kitchen'],materials:{food:8}});
const start=s.time=56*DAY+97/.45+.1,end=63*DAY+104/.45+.1;
s.view={speed:1,paused:true,position:[20,35,20],target:[1,2,3],zoom:1};
recordEvent(s,'Fixture event','fixture');
recordEvent(s,'Fixture event','fixture');
const server=await serve(), browser=await launchBrowser();
try{
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const el=selector=>page.locator(selector);
  const open=()=>el('#show-alerts').click();
  const close=()=>el('#close-alerts').click();
  const banner=el('#alert-banner');
  const foodTime=()=>el('[data-alert=food] time').innerText();
  const change=data=>page.evaluate(data=>window.alertFixture(data),data);
  await page.route('**/game.js',async route=>{
    const response=await route.fetch();
    await route.fulfill({response,body:await response.text()+`
      window.alertFixture=({time,food,money})=>{
        if(time!=null)s.time=time;
        if(food!=null)s.materials.food=food;
        if(money!=null)s.money=money;
        refreshUI();
      };
      window.fixtureSave=()=>persist();
    `});
  });
  await seedSave(page,s,{once:true});
  const root='http://127.0.0.1:'+server.address().port+'/v2/';
  await page.goto(root+'?mode=story');
  await banner.waitFor();
  await open();
  assert.equal(await foodTime(),eventTime(start));
  await close();
  await change({time:end});
  await open();
  assert.equal(await foodTime(),eventTime(start));
  await close();
  await page.evaluate(()=>window.fixtureSave());
  const data=await page.evaluate(k=>localStorage.getItem(k),STORY_SAVE);
  await page.goto(root+'menu.html');
  await page.evaluate(async text=>{
    (await import('./save-slots.js')).saveSlots().copy('Unchanged shortage','story',text);
  },data);
  await page.click('#saved-villages');
  await el('.load-village').click();
  await el('#show-alerts').waitFor();
  const repeated=await banner.isVisible();
  await open();
  const since=await foodTime();
  await el('[data-alert-view=log]').click();
  assert.match(await el('#alert-entries').innerText(),/×2\s+Fixture event/);
  await el('#alert-preference').selectOption('urgent');
  await close();
  await change({food:0,money:0});
  const filtered=await banner.innerText();
  await el('#dismiss-alert').click();
  await change({food:8});
  await change({food:0,time:end+2*HOUR});
  const escalated=await banner.isVisible();
  assert.deepEqual({since,repeated,escalated,errors,showsFilteredCount:filtered.includes('more alert')},
    {since:eventTime(start),repeated:false,escalated:true,errors:[],showsFilteredCount:false});
  assert.match(filtered,/No ready food/);
  assert.equal(await el('#alert-count').innerText(),'2');
  if(process.env.SOLAR_EVIDENCE_DIR)await page.screenshot({path:process.env.SOLAR_EVIDENCE_DIR+'/sf-alert-84910.png'});
  await open();
  await el('#alert-preference').selectOption('all');
  await close();
  await change({food:45,money:20000});
  await open();
  await el('[data-alert-view=resolved]').click();
  assert.equal(await el('.alert-history').count(),2);
  await close();

  // A warning arriving during an urgent banner waits until that banner clears.
  await change({food:0,time:end+4*HOUR});
  await change({money:0});
  assert.match(await banner.innerText(),/No ready food/);
  await change({food:45});
  assert.match(await banner.innerText(),/No spending money/);
  assert(await banner.isVisible());
  await change({money:20000});
  // It says so when a problem clears while its banner is up, and leads to what was resolved.
  assert.match(await banner.innerText(),/Resolved\s+No spending money/);
  await el('#read-alert').click();
  assert.equal(await el('[data-alert-view=resolved]').getAttribute('aria-pressed'),'true');
  assert.match(await el('#alert-entries').innerText(),/No spending money/);
  await close();
  // A queued warning that resolved behind a dialog cannot bypass the cooldown.
  await page.evaluate(()=>document.body.appendChild(document.createElement('dialog')).showModal());
  await change({food:8,time:end+6*HOUR});
  await change({food:45});
  await change({food:8});
  await page.evaluate(()=>document.querySelector('dialog[open]').close());
  await change({});
  assert.equal(await banner.isVisible(),false);
  await open();
  assert.equal(await foodTime(),eventTime(end+6*HOUR));
  assert.deepEqual(errors,[]);
  console.log('PASS named reload, timestamps, grouped log, recovery, escalation and deferred banners');
}finally{await browser.close();server.closeAllConnections();server.close();}
