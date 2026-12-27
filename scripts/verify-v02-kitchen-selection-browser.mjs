import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';
import {village,seedSave} from './fixtures.mjs';

const directory='artifacts/kitchen-selection';
await mkdir(directory,{recursive:true});
const server=await serve();
let browser;
try {
  browser=await launchBrowser();
  for(const beans of [0,4]){
    const {s,sites:[kitchen]}=village({fast:false,zero:true,materials:{logs:1},food:beans?{beans}:{},buildings:['camp-kitchen']});
    s.view={speed:1,paused:true,position:[20,35,20],target:[1,2,3],zoom:1};
    const page=await browser.newPage({viewport:{width:1440,height:900}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await seedSave(page,s,{once:true});
    await page.goto(`http://127.0.0.1:${server.address().port}/v2/?mode=story`);
    const card=page.locator(`[data-production-id="${kitchen.id}"]`);
    const choice=card.locator('select'),start=card.locator('[data-action="production"]');
    async function openFood(){
      await page.locator('#systems-menu > summary').click();await page.locator('#supplies [data-panel="food"]').click();
      await choice.waitFor();
      await card.scrollIntoViewIfNeeded();
    }
    await openFood();
    assert.equal(await choice.inputValue(),'camp_cook_greens');
    const automatic=beans?'Automatic cooking · Next: Cook bush beans on the camp stove':'Automatic cooking · No batch ready with current supplies.';
    const manual=card.getByRole('status');
    for(const recipe of ['camp_cook_greens','camp_cook_beans','camp_cook_greens']){
      await choice.selectOption(recipe);
      const enabled=!!beans && recipe==='camp_cook_beans';
      const ingredient=recipe==='camp_cook_beans'?'bush beans':'leafy greens';
      const reason=enabled?'':`Missing 4 kg ${ingredient}.`;
      assert(await card.getByText(automatic,{exact:true}).isVisible());
      assert(!(await card.innerText()).includes('Missing 2 corn'));
      assert.equal(await manual.innerText(),'Manual batch · '+(reason||'Ready to queue'));
      assert.equal(await start.getAttribute('data-disabled-reason'),reason);
      assert.equal(await start.isEnabled(),enabled);
      if(recipe==='camp_cook_beans')await card.screenshot({path:`${directory}/selection-${beans}.png`});
    }
    if(!beans){
      await card.getByRole('button',{name:/Find in village/}).click();
      await page.locator('#site-action').waitFor();
      assert.match(await page.locator('#site-action').innerText(),/corn and cowpeas/i);
      await page.locator('#building-tabs').getByText('Operations').click();
      assert.equal(await page.locator('#production').inputValue(),'camp_cook_greens');
      assert.equal(await page.locator('#stock-target input').inputValue(),'8');
      assert(await page.locator('#stock-target').getByText('Set target',{exact:true}).isVisible());
    }else{
      await choice.selectOption('camp_cook_beans');
      await start.click();
    }
    await page.reload();
    await openFood();
    assert.equal(await choice.inputValue(),'camp_cook_greens');
    if(beans){
      assert.equal(await manual.count(),0);
      assert.match(await card.innerText(),/Cook bush beans on the camp stove ·/);
      assert(await start.isDisabled());
    }else{
      assert(await card.getByText(automatic,{exact:true}).isVisible());
      assert.equal(await manual.innerText(),'Manual batch · Missing 4 kg leafy greens.');
    }
    assert.deepEqual(errors,[]);
    await page.close();
  }
} finally {
  await browser?.close();
  server.closeAllConnections();
  await new Promise(resolve=>server.close(resolve));
}
