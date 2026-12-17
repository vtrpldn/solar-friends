import assert from 'node:assert/strict';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';
import {saveKey} from '../web/v02/weekend/modes.js';
import {OPTIONS} from '../web/v02/weekend/world-settings.js';
const server=await serve(),browser=await launchBrowser();
try{
  for(const [index,biome] of OPTIONS.biome.entries()){
    const mode=index%2?'story':'sandbox';
    const page=await browser.newPage({viewport:{width:1366,height:768}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto('http://127.0.0.1:'+server.address().port+'/v2/menu.html');
    await page.locator('[data-start="'+mode+'"]').click();
    await page.locator('#setup-biome').selectOption(biome);
    await page.locator('#land-form').selectOption(['native','plateau','ridges','valley','wetlands','plains'][index]);
    await page.locator('#land-slope').press('ArrowRight');
    if(index===5){
      const png=await page.locator('#land-preview').screenshot();
      await page.locator('#height-source').setInputFiles({name:'relief.png',mimeType:'image/png',buffer:png});
      await page.waitForFunction(()=>!document.getElementById('clear-height').hidden);
    }
    const canvas=page.locator('#land-preview');
    await canvas.click({position:{x:210,y:104}});
    await page.locator('#undo-land').click();
    await canvas.click({position:{x:210,y:104}});
    await page.locator('[data-brush="2"]').click();
    await canvas.click({position:{x:55,y:140}});
    await page.locator('[data-brush="3"]').click();
    await canvas.click({position:{x:55,y:140}});
    await page.waitForFunction(()=>document.getElementById('land-stats').textContent.includes('trees'),null,{timeout:30000});
    if(process.env.MAP_SHOTS)await page.screenshot({path:'artifacts/editor-'+biome+'.png'});
    await page.locator('#setup-start').click();
    await page.waitForURL('**/?mode='+mode);
    await page.waitForSelector('#world');
    const settings=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).worldSettings,saveKey(mode));
    if(index===5)assert.equal(settings.heightmap.length,129*129*2);
    assert.equal(settings.biome,biome);
    assert.equal(settings.slope,51);
    assert.equal(settings.sculpt.length,3);
    await page.reload();
    await page.waitForSelector('#world');
    await page.waitForTimeout(550);
    assert.deepEqual(errors,[]);
    console.log('PASS',mode,biome);
    await page.close();
  }
}finally{await browser.close();server.close();}
