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
    const box=await canvas.boundingBox();
    const at=x=>box.x+(128+x)*box.width/256;
    const y=box.y+box.height/2;
    const center=await page.evaluate(async()=>{
      const {riverCenter}=await import('/v2/river-layout.js');
      return riverCenter(0,Number(document.querySelector('#setup-seed').value));
    });
    await page.mouse.move(at(center),y);
    await page.mouse.down();
    await page.mouse.move(at(center-18),y,{steps:4});
    await page.mouse.up();
    const reach=Math.max(-98,Math.min(-32,Math.round(center)-18));
    await page.locator('[data-brush="3"]').click();
    await page.mouse.click(at(65),y);
    await page.mouse.click(at(reach),y);
    const meter=page.locator('#river-meter');
    const after=parseFloat(await meter.textContent());
    await page.locator('[data-brush="4"]').click();
    await page.mouse.click(at(reach),y);
    assert(parseFloat(await meter.textContent())<after);
    await page.locator('#undo-land').click();
    await page.locator('#redo-land').click();
    await page.locator('#undo-land').click();
    await page.locator('[data-brush="2"]').click();
    await page.locator('[data-brush="5"]').click();
    await page.mouse.click(at(reach),y);
    const restored=await page.evaluate(async()=>{
      const {riverCenter}=await import('/v2/river-layout.js');
      return riverCenter(0,Number(document.querySelector('#setup-seed').value));
    });
    assert.equal(restored,center);
    await page.locator('#undo-land').click();
    await page.locator('[data-brush="2"]').click();
    await page.mouse.move(at(reach),y);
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
    assert.equal(settings.sculpt[1][2],2);
    assert.deepEqual(settings.sculpt[2],[4,0,3,44]);
    await page.reload();
    await page.waitForSelector('#world');
    await page.waitForTimeout(550);
    assert.deepEqual(errors,[]);
    console.log('PASS',mode,biome);
    await page.close();
  }
}finally{await browser.close();server.close();}
