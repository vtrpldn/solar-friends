import assert from 'node:assert/strict';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';
import {village,seedSave} from './fixtures.mjs';
import {PROJECTS,PROCESSES,storageCapacity} from '../web/v02/weekend/simulation.js';
import {ensureNaturalLand} from '../web/v02/weekend/natural-resources.js';
import {depositCapacity} from '../web/v02/weekend/land-layout.js';

const {s}=village({zero:true,materials:{stone:34},wood:94});
ensureNaturalLand(s,PROJECTS);
s.view={speed:1,paused:true,position:[30,35,30],target:[0,0,0],zoom:1};
const site=s.projects.filter(p=>p.key==='supply-3').sort((a,b)=>Math.hypot(a.x-s.stock.x,a.z-s.stock.z)-Math.hypot(b.x-s.stock.x,b.z-s.stock.z))[0];
const cap=depositCapacity(s.landSeed,site,PROCESSES.stone);
const server=await serve(),browser=await launchBrowser();
try {
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  page.setDefaultTimeout(8000);
  await seedSave(page,s);
  await page.route('**/game.js',async route=>{
    const response=await route.fetch();
    await route.fulfill({response,body:await response.text()+`
      window.probeState=()=>s.operations?.filter(o=>!o.done).map(o=>[o.site,o.recipe])||[];
      window.fixture=({id,hunger,stock,wood,extracted})=>{
        s.operations=[];s.people.forEach(r=>r.needs={...r.needs,hunger});
        s.materials.stone=stock;s.wood=wood;s.projects.find(p=>p.id===id).extracted=extracted;
        refreshUI();
      };`});
  });
  const loc=selector=>page.locator(selector);
  await page.goto('http://127.0.0.1:'+server.address().port+'/v2/?mode=story');
  await loc('#village-actions').waitFor();
  const card=loc('[data-production-id="'+site.id+'"]');
  const start=card.locator('[data-action=production]'),gather=loc('#queue-production');
  const inspect=button=>button.evaluate(b=>{
    const light=css=>css.match(/\d+/g).slice(0,3).reduce((sum,n,i)=>{
      const c=Number(n)/255;
      return sum+[.2126,.7152,.0722][i]*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
    },0);
    const style=getComputedStyle(b),a=light(style.color),bg=light(style.backgroundColor);
    return {disabled:b.disabled,reason:b.dataset.disabledReason,contrast:(Math.max(a,bg)+.05)/(Math.min(a,bg)+.05)};
  });
  for(const [name,hunger,stock,wood,extracted] of [
    ['stock',100,34,94,0],['hungry',0,34,94,0],['empty',100,0,0,0],
    ['full',100,34,storageCapacity(s)-34,0],['exhausted',100,34,94,cap]
  ]){
    const setup=()=>page.evaluate(args=>window.fixture(args),{id:site.id,hunger,stock,wood,extracted});
    await setup();
    await page.keyboard.press('i');
    await loc('#resource-search').fill('stone');
    const resource=await inspect(start);
    if(!resource.disabled)await start.click();
    const queued=await page.evaluate(()=>window.probeState());
    await setup();
    await card.getByText(/Find in village/).click();
    await gather.waitFor();
    assert.equal(await loc('#production').getAttribute('data-site'),String(site.id));
    const detail=await inspect(gather);
    await loc('#production').press('Tab');
    const tab=await page.evaluate(()=>document.activeElement.id);
    if(!detail.disabled)await gather.click();
    const result=await page.evaluate(()=>window.probeState());
    assert.equal(detail.disabled,resource.disabled,name);
    assert.equal(detail.reason,resource.reason,name);
    if(detail.disabled)assert.match(detail.reason,/exhausted/);
    else {
      assert.equal(tab,'queue-production',name);
      assert(detail.contrast>=4.5,name+' gather button contrast '+detail.contrast);
    }
    assert.deepEqual(result,queued);
    assert.deepEqual(queued,extracted===cap?[]:[[site.id,'stone']]);
    await loc('#close-selection').click();
  }
  console.log('PASS stone queue parity, reasons, focus and contrast');
} finally {
  await browser.close();
  server.close();
}
