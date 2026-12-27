// Use the public Story controls. Save screenshots and visible recaps for comparison.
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
   await page.screenshot({path:destination+'/'+scenario+'-'+name+'.jpg',quality:80});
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
    await press('y');await label('Food reserves & delivery');await label('Automatic food purchases: on');await press('Escape');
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
     for(const name of ['Joana','Davi','Marina']){
      await page.locator('[data-neighbour=candidate]').selectOption(name.toLowerCase());
      const b=page.getByRole('button',{name:'Welcome '+name,exact:true});
      if(await b.count()&&await b.isEnabled())await b.click();
      await save(name);
     }
     await click('[data-page-section=roda]');
     for(const button of await page.getByText('Authorize if agreed',{exact:true}).all())await button.click();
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
