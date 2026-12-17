import assert from 'node:assert/strict';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';
import {village,seedSave} from './fixtures.mjs';

const {s,sites:[site]}=village({buildings:[{key:'house',x:40,z:35}],materials:{fibre:6}});
s.view={paused:true,speed:1,position:[20,35,20],target:[1,2,3],zoom:1};
site.condition=85;
const server=await serve();
let browser;
try{
  browser=await launchBrowser();
  const page=await browser.newPage({viewport:{width:1360,height:850}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(14000);
  await page.route('**/game.js',async route=>{
    const response=await route.fetch();
    await route.fulfill({response,body:await response.text()+`
      window.observeWork=()=>{
        for(let i=0;i<28000;i++){
          tick(s,.1);
          const worker=s.people.findIndex(r=>r.action==='produce' && r.operation===s.operations[0]?.id);
          if(worker<0)continue;
          const r=s.people[worker],target=world(r.x,r.z);
          target.y+=.9;
          controls.enableDamping=false;
          controls.maxZoom=16;
          camera.position.copy(target).add(new THREE.Vector3(-8,5,-1));
          controls.target.copy(target);
          camera.zoom=10;
          camera.updateProjectionMatrix();
          controls.update();
          actors[worker].visible=false;
          requestSceneRender();
          return worker;
        }
      };
      window.motion=i=>actors[i].rig.motion?.action;
    `});
  });
  await seedSave(page,s);
  await page.goto('http://127.0.0.1:'+server.address().port+'/v2/?mode=story');
  await page.locator('#village-actions').waitFor();
  await page.keyboard.press('z');
  await page.locator('.visit-site[data-site="'+site.id+'"]').click();
  await page.locator('#site-action').click();
  assert.equal(await page.locator('#production').inputValue(),'porch_cord');
  await page.locator('#queue-production').click();
  await page.waitForTimeout(320);
  if(process.env.SOLAR_EVIDENCE_DIR)await page.screenshot({path:process.env.SOLAR_EVIDENCE_DIR+'/site-controls.png'});
  await page.locator('#close-selection').click();
  if(await page.locator('#management').isVisible())await page.keyboard.press('Escape');
  await page.locator('#management').waitFor({state:'hidden'});
  const worker=await page.evaluate(()=>window.observeWork());
  assert(Number.isInteger(worker));
  await page.waitForFunction(i=>window.motion(i)==='braid',worker);
  if(process.env.SOLAR_EVIDENCE_DIR)await page.screenshot({path:process.env.SOLAR_EVIDENCE_DIR+'/porch-work.png'});
  await page.keyboard.press('z');
  await page.locator('.visit-site[data-site="'+site.id+'"]').click();
  await page.locator('#building-tabs [data-page=Maintenance]').click();
  await page.locator('#schedule-service').click();
  assert.match(await page.locator('#maintenance-info').innerText(),/Service queued/);
  assert.deepEqual(errors,[]);
  console.log('PASS home action, resident at the work point and service controls');
}finally{await browser?.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
