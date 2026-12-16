import assert from 'node:assert/strict';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';
import {seedSave, village} from './fixtures.mjs';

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
  assert.equal(await picker.inputValue(),'paper');
  assert.deepEqual(await picker.locator('option').allTextContents(),
    ['Handmade miniature','Cordel woodcut','Gouache countryside',
     'Azulejo mural','Layered paper','16-bit postcard']);
  // Compare only the map, away from the menu and the HUD.
  const sample = async () => {
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    return page.screenshot({clip:{x:260,y:180,width:420,height:280}});
  };
  const frames = new Map([['paper',await sample()]]);
  for (const key of ['cordel','gouache','azulejo','postcard','miniature']) {
    await picker.selectOption(key);
    const frame = await sample();
    for (const [other, image] of frames)
      assert(!frame.equals(image),`${key} should render differently from ${other}`);
    frames.set(key, frame);
  }
  await page.reload();
  await open();
  assert.equal(await picker.inputValue(),'miniature');
  await page.evaluate(() => localStorage.setItem('solar-friends-art-style','obsolete'));
  await page.reload();
  await open();
  assert.equal(await picker.inputValue(),'paper');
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
