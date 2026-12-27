import assert from 'node:assert/strict';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';
import {village,seedSave} from './fixtures.mjs';

const {s,sites:[shop,kitchen,warehouse,plan]}=village({
  buildings:[{key:'workshop',x:40,z:40},{key:'kitchen',x:47,z:40},{key:'warehouse',x:54,z:40},{key:'house',x:40,z:50,built:false}],
  materials:{planks:10,hardware:10,frames:0}
});
shop.condition=63;
s.view={paused:true,speed:1,position:[20,35,20],target:[1,2,3],zoom:1};
const server=await serve();
let browser;
try{
  browser=await launchBrowser();
  const page=await browser.newPage({viewport:{width:1280,height:800}});
  page.setDefaultTimeout(7000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const at=q=>page.locator(q);
  const click=async (q,name)=>at(q).getByRole('button',{name,exact:true}).click();
  const edit=p=>at('[data-manage-site="'+p.id+'"]').click();
  const shots=async name=>{
    if(process.env.SOLAR_EVIDENCE_DIR)await page.waitForTimeout(300);
    if(process.env.SOLAR_EVIDENCE_DIR)await page.screenshot({path:process.env.SOLAR_EVIDENCE_DIR+'/'+name+'.png'});
  };
  const editor='.directory-editor';
  const open=async()=>{
    await at('#village-actions').waitFor();
    await page.keyboard.press('z');
    await at('#directory-search').waitFor();
  };
  await seedSave(page,s,{once:true});
  await page.goto('http://127.0.0.1:'+server.address().port+'/v2/?mode=story');
  await open();
  await edit(plan);
  await click(editor,'Do this next');
  const next=at(editor+' button').first();
  assert.match(await next.innerText(),/Doing this next/);
  assert.equal(await next.getAttribute('aria-pressed'),'true');
  await edit(kitchen);
  await click(editor,'Switch power off');
  await click(editor,'Switch power on');
  await edit(warehouse);
  await click(editor,'Prefer deliveries within 20 m');
  await click(editor,'Pause stocking');
  await click(editor,'Resume stocking');
  await edit(shop);
  await at(editor+' select').selectOption('frames');
  await at(editor+' input').fill('5');
  await click(editor,'Set target');
  await shots('directory-edit');
  assert.match(await at(editor).innerText(),/0 \/ 5/);
  assert(await at('.directory-body').evaluate(el=>el.scrollWidth<=el.clientWidth));
  await click(editor,'Start batch');
  await page.reload();
  await open();
  await at('.visit-site[data-site="'+shop.id+'"]').click();
  await shots('building-overview');
  await click('#building-tabs','Operations');
  await shots('building-operations');
  assert.equal(await at('#stock-target input').inputValue(),'5');
  assert.match(await at('#stock-target').innerText(),/1 \/ 5/);
  await at('#stock-target input').fill('8');
  await click('#stock-target','Update target');
  assert.match(await at('#stock-target').innerText(),/1 \/ 8/);
  await click('#stock-target','Clear target');
  assert(await at('#production-activity').isVisible());
  await click('#building-tabs','Storage');
  await click('#local-shelves','Pause stocking');
  await click('#building-tabs','Maintenance');
  assert.match(await at('#maintenance-info').innerText(),/63%/);
  assert(await at('#move').isVisible());
  assert.deepEqual(errors,[]);
  console.log('PASS directory actions, construction priority, local intake, power, inspector pages, work orders and saved targets');
}finally{await browser?.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
