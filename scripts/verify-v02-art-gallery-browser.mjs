import assert from 'node:assert/strict';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';

const server=await serve(),browser=await launchBrowser();
try {
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&/shader|WebGL/i.test(m.text()))errors.push(m.text());});
  await page.addInitScript(()=>localStorage.setItem('solar-friends-art-style','paper'));
  await page.goto('http://127.0.0.1:'+server.address().port+'/v2/art-studies.html');
  const ready=()=>page.waitForSelector('.card:enabled',{timeout:65000});
  await ready();
  assert.equal(await page.locator('.card').count(),20);
  assert.equal(await page.locator('.card.new').count(),14);
  assert.equal(await page.evaluate(()=>new Set([...document.querySelectorAll('.card canvas')].map(c=>c.toDataURL())).size),20);
  await page.locator('.card').first().click();
  await page.keyboard.press('ArrowLeft');
  assert.equal(await page.innerText('#title'),'Caleidoscópio');
  await page.keyboard.press('Escape');
  await page.selectOption('#scene','farm');
  await page.selectOption('#zoom','2.6');
  await page.selectOption('#hour','21');
  await ready();
  assert.equal(await page.locator('iframe').count(),0);
  assert.equal(await page.evaluate(()=>localStorage.getItem('solar-friends-art-style')),'paper');
  // A uniform patch must stay uniform under every treatment, at several tones.
  await page.evaluate(async()=>{
    const T=await import('three');
    const {createPaintedView,ART_STYLES}=await import('./painted-village.js');
    const {shader}=await import('./art-study-shader.js');
    const renderer=new T.WebGLRenderer();
    renderer.setSize(160,160);
    const paint=createPaintedView(renderer,shader);
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,50);
    camera.position.z=10;
    const plane=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial());
    scene.add(plane);
    const gl=renderer.getContext(),pixels=new Uint8Array(144*144*4);
    for(const color of [0x454545,0x689453,0xe1d6b1]){
      plane.material.color.set(color);
      for(const style of [...Object.keys(ART_STYLES),...Array.from({length:14},(_,i)=>i+3)]){
        paint(scene,camera,{artStyle:style,focusDistance:10,shadowTint:new T.Color()},typeof style==='number'?style:undefined);
        gl.readPixels(8,8,144,144,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        if(pixels.some((v,i)=>Math.abs(v-pixels[i%4])>1))throw Error('Overlay on flat surface in style '+style);
      }
    }
    renderer.dispose();
  });
  assert.deepEqual(errors,[]);
  console.log('PASS twenty distinct previews, enlargement, scene controls, preferences and uniform surfaces');
}finally{
  await browser.close();
  server.close();
}
