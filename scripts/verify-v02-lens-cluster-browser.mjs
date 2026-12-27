import assert from 'node:assert/strict';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';
import {village,seedSave} from './fixtures.mjs';

const {s}=village();
s.view={speed:1,paused:true,position:[30,35,30],target:[0,0,0],zoom:.22};
const server=await serve(),browser=await launchBrowser();
try {
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  page.setDefaultTimeout(7000);
  const loc=selector=>page.locator(selector),key=k=>page.keyboard.press(k);
  await seedSave(page,s);
  // Read the coordinates of numbered badges as the real map overlay draws them.
  await page.addInitScript(()=>{
    const clear=CanvasRenderingContext2D.prototype.clearRect;
    CanvasRenderingContext2D.prototype.clearRect=function(...args){
      if(this.canvas.id==='lens-overlay')window.badges=[];
      return clear.apply(this,args);
    };
    const draw=CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText=function(text,x,y,...args){
      if(this.canvas.id==='lens-overlay' && Number(text)>=2 && x>440 && x<990 && y>200 && y<510)
        (window.badges??=[]).push({x,y,count:Number(text)});
      return draw.call(this,text,x,y,...args);
    };
  });
  await page.goto('http://127.0.0.1:'+server.address().port+'/v2/?mode=story');
  await loc('#lens-toggle').click();
  await loc('[data-lens="resources"]').click();
  const click=async()=>{
    await page.waitForFunction(()=>window.badges?.some(b=>document.elementFromPoint(b.x,b.y)?.id==='world'));
    const hit=await page.evaluate(()=>window.badges.find(b=>document.elementFromPoint(b.x,b.y)?.id==='world'));
    await page.mouse.move(hit.x,hit.y);
    await page.evaluate(()=>new Promise(requestAnimationFrame));
    assert.match(await loc('#lens-tooltip').textContent(),/Click to choose/);
    await page.mouse.click(hit.x,hit.y);
    assert.equal(await loc('#lens-list button').count(),hit.count);
    assert(await loc('#lens-list button:first-child:focus').isVisible());

  };
  await click();
  await key('b');
  await loc('#build').waitFor();
  await click();
  assert(await loc('#build').isHidden());
  await key('ArrowDown');
  const second=loc('#lens-list button').nth(1);
  const focused=()=>second.evaluate(b=>b===document.activeElement);
  assert(await focused());
  await key('Enter');
  assert(await loc('#selection:focus').isVisible());
  await key('Escape');
  assert(await focused(),'Escape returns to the chosen cluster member');
  await loc('#lens-all').click();
  await loc('#lens-results summary').press('Tab');
  const first=loc('#lens-list button').first();
  assert(await first.evaluate(b=>b===document.activeElement));
  await key('Enter');
  await loc('#back-to-list').click();
  assert(await first.evaluate(b=>b===document.activeElement));
  await key('Escape');
  assert.equal(await loc('body').getAttribute('data-lens'),'');
  assert(await loc('#lens-toggle:focus').isVisible());
} finally {
  await browser.close();
  server.close();
}
