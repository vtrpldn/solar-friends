import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';
import {village,seedSave,DAY} from './fixtures.mjs';
import {save,restoreWithReason} from '../web/v02/weekend/simulation.js';
import {foodChange} from '../web/v02/weekend/food-storage.js';

const dir=process.env.SOLAR_EVIDENCE_DIR;
if(dir)await mkdir(dir,{recursive:true});
const inputs={
  camp_cook_greens:'4 kg Leafy greens + 6 kg Raw wood',
  camp_cook_beans:'4 kg Bush beans + 6 kg Raw wood',
  camp_pot:'2 kg Sweet corn + 2 kg Cowpeas + 6 kg Raw wood',
};
const server=await serve();
let browser;
try{
  browser=await launchBrowser();
  for(const stocked of [false,true]){
    const {s,sites:[k]}=village({fast:false,zero:true,time:67*DAY,buildings:['camp-kitchen']});
    if(stocked)for(const [key,n] of Object.entries({greens:4,beans:4,corn:2,cowpea:2,logs:1}))foodChange(s,key,n);
    s.view={paused:true,speed:1,position:[20,35,20],target:[1,2,3],zoom:1};
    const loaded=restoreWithReason(save(s));
    assert(loaded.state,loaded.reason);
    const page=await browser.newPage({viewport:{width:1024,height:660}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await seedSave(page,s,{once:true});
    await page.goto(`http://127.0.0.1:${server.address().port}/v2/?mode=story`);
    const at=q=>page.locator(q);
    await at('#village-actions').waitFor();
    await page.keyboard.press('j');
    if(!await at('#completed-panel').evaluate(el=>el.open))await at('#completed-title').click();
    await at(`#projects-panel [data-project="${k.id}"]`).click();
    await at('#building-tabs [data-page=Operations]').click();
    const select=at('#production'),detail=at('#site-action-detail'),start=at('#queue-production');
    const label=stocked?'stocked':'empty';
    async function inspect(id){
      assert.equal(await select.inputValue(),id);
      assert.equal(await start.isEnabled(),stocked);
      const reason=await start.getAttribute('data-disabled-reason');
      assert.equal(reason,stocked?'':'Missing '+inputs[id].toLowerCase()+'.');
      assert(await detail.isVisible(),id+' needs a summary even without stock');
      const minutes=id==='camp_pot'?36:32;
      assert.equal(await detail.innerText(),inputs[id]+' → 4 Prepared meals · About '+minutes+' min of work');
      if(dir){
        await detail.scrollIntoViewIfNeeded();
        await page.screenshot({path:dir+'/'+label+'-'+id+'.png'});
      }
    }
    // The quickest crop heads the list.
    assert.equal(await select.inputValue(),'camp_cook_radish');
    await select.selectOption('camp_cook_greens');
    await inspect('camp_cook_greens');
    await select.selectOption('camp_cook_beans');
    await inspect('camp_cook_beans');
    await at('#building-tabs [data-page=Overview]').click();
    await at('#site-action').click();
    await inspect('camp_pot');
    await select.selectOption('camp_cook_greens');
    await inspect('camp_cook_greens');
    assert.deepEqual(errors,[]);
    await page.close();
  }
}finally{
  await browser?.close();
  server.closeAllConnections();
  await new Promise(resolve=>server.close(resolve));
}
