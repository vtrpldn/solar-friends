// Use the public Story controls. Save screenshots and visible recaps for comparison.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {serve} from './serve.mjs';
import {launchBrowser} from './browser.mjs';
const server=await serve(),browser=await launchBrowser();
const destination='artifacts/ecovila';
await mkdir(destination,{recursive:true});
try{
 for(const scenario of process.argv.slice(2).length?process.argv.slice(2):['fresh','paraty','growth']){
  const page=await browser.newPage({viewport:{width:1500,height:940}});
  page.setDefaultTimeout(45000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const click=selector=>page.locator(selector).first().click();
  const label=name=>page.getByText(name,{exact:true}).first().click();
  const press=key=>page.keyboard.press(key);
  const save=async name=>{
   await page.waitForTimeout(300);
   await page.screenshot({animations:'disabled',path:destination+'/'+scenario+'-'+name+'.jpg',quality:80});
   await writeFile(destination+'/'+scenario+'-'+name+'.txt',await page.locator('body').innerText());
  };
  async function skip(days,tag,ignore=false){
   await press('x');await page.locator('#skip-days').fill(String(days));
   if(ignore)for(const stop of await page.locator('#time-skip-dialog input[type=checkbox]').all())if(await stop.isChecked())await stop.uncheck();
   if(ignore)await page.locator('#skip-fast').check();
   await click('#skip-start');
   await page.locator('#skip-summary-close').waitFor({timeout:1200000});
   await save(tag);await click('#skip-summary-close');console.log(scenario,tag);
  }
  try{
   await page.goto('http://127.0.0.1:'+server.address().port+'/v2/');
   await label('New story');
   if(scenario==='fresh'){
    await label('Customize land & supplies');await page.locator('#setup-seed').fill('42');await press('Tab');
    await click('#setup-start');await page.waitForTimeout(2800);await press('Escape');await label('Auto-layout');
    await press('o');await click('[data-page-section=roda]');await label('Adopt founding agreement');await press('Escape');
    await press('y');await label('Food reserves & delivery');await label('Automatic food purchases: on');await press('Escape');
    await press('o');await click('[data-page-section=roda]');
    await page.locator('.roda-proposal').filter({hasText:'Automatic food purchases'}).getByText('Authorize if agreed',{exact:true}).click();
    await save('purchase-decision');await press('Escape');
    await skip(7,'shortage');await skip(3,'hungry');await press('o');await click('[data-page-section=roda]');
    await save('requests');await click('[data-neighbour=roda-food-stock]');await press('Escape');
    await skip(7,'recovery');
   }else{
    await click('#established');await click('#setup-start');await page.locator('#time-skip').waitFor();await page.waitForTimeout(1400);
    await press('o');await click('[data-page-section=festa]');
    await page.locator('[data-neighbour=festa-guests]').selectOption('8');await label('Set the festa');await press('Escape');
    await skip(1,'festa');
    if(scenario==='paraty'){
     await skip(6,'week');await press('o');await click('[data-page-section=roda]');await save('roda');await press('Escape');await skip(7,'fortnight');
    }else{
     await press('o');await click('[data-page-section=roda]');await label('Adopt founding agreement');await click('[data-page-section=invite]');
     await save('before-invitations');
     const welcome=page.locator('[data-neighbour=welcome]');
     if(scenario==='prepared'||await welcome.isDisabled()){
      await press('Escape');await press('y');await label('Food reserves & delivery');
      const reserve=page.getByRole('spinbutton',{name:'Food reserve in days',exact:true});
      await reserve.fill('3');await reserve.press('Tab');
      const enable=page.getByText('Automatic food purchases: off',{exact:true});
      if(await enable.isVisible())await enable.click();
      await save('supplies');await press('Escape');
      await press('o');await click('[data-page-section=roda]');
      const changes=page.locator('.roda-proposal').filter({hasText:/Automatic food purchases|Food reserve in days/});
      assert(await changes.count(),'food plan must go to the roda');
      for(const proposal of await changes.all())await proposal.getByText('Authorize if agreed',{exact:true}).click();
      await save('reserve-votes');await press('Escape');await skip(1,'reserve-restored',true);
      await press('o');await click('[data-page-section=invite]');
     }
     for(const [i,name] of ['Joana','Davi','Marina'].entries()){
      await page.locator('[data-neighbour=candidate]').selectOption(name.toLowerCase());
      const b=page.getByRole('button',{name:'Welcome '+name,exact:true});
      assert(await b.isEnabled(),name+' blocked. '+await page.locator('.roda-visit').innerText());
      if(scenario==='prepared')await page.locator('[data-neighbour^=arrival-]').selectOption(String(7*i));
      await page.locator('[data-neighbour^=bed-]').selectOption({index:i});
      await b.click();
      assert((await page.locator('.roda-booking').allInnerTexts()).some(t=>t.includes(name)),name+' proposal missing');
      await save(name);
     }
     await click('[data-page-section=roda]');
     const proposals=page.locator('.roda-proposal').filter({hasText:/Joana|Davi|Marina/});
     assert.equal(await proposals.count(),3);
     for(const proposal of await proposals.all())await proposal.getByText('Authorize if agreed',{exact:true}).click();
     await save('votes');await press('Escape');await skip(31,'arrivals',true);await press('n');await save('residents');await press('Escape');
     await skip(35,'follow-up',true);
     await press('o');await click('[data-page-section=invite]');await save('outcome');
    }
   }
   if(errors.length)throw Error(errors.join('\n'));
  }catch(e){await save('error');console.error(scenario,e);process.exitCode=1;}
  finally{await page.close();}
 }
}finally{await browser.close();server.close();}
