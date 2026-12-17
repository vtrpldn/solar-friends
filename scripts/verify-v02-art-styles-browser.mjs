import assert from 'node:assert/strict';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';
import {seedSave, village} from './fixtures.mjs';

import {unfoldPointer,foldLabel} from '../web/v02/weekend/art-study-shader.js';

// Each mirrored copy must pick the underlying object and anchor its label.
for(const aspect of [1.5,16/9,21/9]){
  for(let i=0;i<12;i++){
    const angle=(i+.5)*Math.PI/6;
    const pointer={x:.7*Math.cos(angle)/aspect,y:.7*Math.sin(angle)};
    const point={...pointer,set(x,y){this.x=x;this.y=y;}};
    unfoldPointer(point,aspect);
    assert(foldLabel(point,aspect,pointer));
    assert(Math.hypot(point.x-pointer.x,point.y-pointer.y)<1e-6);
  }
}

const {s} = village({fast:false});
s.view = {speed:1, paused:true, position:[20,35,20], target:[1,2,3], zoom:1};
s.rain = false;
const server = await serve();
const browser = await launchBrowser();
try {
  const page = await browser.newPage({viewport:{width:1280,height:720}});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', msg => {
    if (msg.type() === 'error' && /shader|WebGL/i.test(msg.text())) errors.push(msg.text());
  });
  await seedSave(page,s);
  await page.goto(`http://127.0.0.1:${server.address().port}/v2/?mode=story`);
  const picker = page.getByRole('combobox',{name:'Art style',exact:true});
  const open = () => page.locator('.view-menu > summary').click();
  await open();
  assert.equal(await picker.inputValue(),'miniature');
  assert.deepEqual(await picker.locator('option').allTextContents(),
    ['Handmade miniature','Cordel woodcut','Gouache countryside',
     'Azulejo mural','Layered paper','16-bit postcard',
     'Bordado brasileiro','Barro e terracota','Botanical expedition','Tropical modernism','Vitral tropical','Serra pastel','Cianotipia','Marchetaria','Noite de São João','Fliperama neon','Vila de açúcar','Samba gráfico','Mercúrio mágico','Caleidoscópio']);
  // Compare only the map, away from the menu and the HUD.
  const sample = async () => {
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    return page.screenshot({clip:{x:260,y:180,width:420,height:280}});
  };
  const frames = new Map([['miniature',await sample()]]);
  for (const key of await picker.locator('option').evaluateAll(options=>options.slice(1).map(o=>o.value))) {
    await picker.selectOption(key);
    const frame = await sample();
    for (const [other, image] of frames)
      assert(!frame.equals(image),`${key} should render differently from ${other}`);
    frames.set(key, frame);
  }
  await page.reload();
  await open();
  assert.equal(await picker.inputValue(),'kaleidoscope');
  await page.evaluate(() => localStorage.setItem('solar-friends-art-style','obsolete'));
  await page.reload();
  await open();
  assert.equal(await picker.inputValue(),'miniature');
  // Keep the image position fixed and move a high-contrast edge through
  // the focal plane. A screen-space gradient would give identical results.
  const contrast = await page.evaluate(async () => {
    const THREE = await import('three');
    const {createPaintedView} = await import('./painted-village.js');
    const renderer = new THREE.WebGLRenderer();
    renderer.setSize(96,96);
    const render = createPaintedView(renderer);
    const camera = new THREE.OrthographicCamera(-5,5,5,-5,.1,50);
    const scene = new THREE.Scene();
    for (const side of [-1,1]) {
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(5,10),
        new THREE.MeshBasicMaterial({color:side<0 ? 0x111111 : 0xdddddd}));
      plane.position.x = side*2.5;
      scene.add(plane);
    }
    const gl = renderer.getContext();
    const row = new Uint8Array(8);
    const samples = [10,20,30].map(distance => {
      camera.position.z = distance;
      render(scene,camera,{artStyle:'miniature',focusDistance:20,shadowTint:new THREE.Color()});
      gl.readPixels(47,48,2,1,gl.RGBA,gl.UNSIGNED_BYTE,row);
      return row[4]-row[0];
    });
    // One solid surface should have no screen-space flecks, grain or vignette.
    const flat = new Uint8Array(32*80*4);
    gl.readPixels(56,8,32,80,gl.RGBA,gl.UNSIGNED_BYTE,flat);
    const red = flat.filter((_,i)=>i%4===0);
    if (Math.max(...red)-Math.min(...red)>1) throw Error('Miniature overlay on a flat surface');
    renderer.dispose();
    return samples;
  });
  assert(contrast[1]>150 && contrast[0]<contrast[1]/2 && contrast[2]<contrast[1]/2,
    `Only the focused edge should stay sharp: ${contrast}`);
  assert.deepEqual(errors,[]);
  console.log('PASS art styles, paused redraw, persistence and unknown preference fallback');
} finally {
  await browser.close();
  server.close();
}
