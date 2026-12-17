import assert from 'node:assert/strict';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';
import {village,seedSave} from './fixtures.mjs';

const {s}=village({sandbox:true,fast:false});
s.view={speed:1,paused:true,position:[56,35,56],target:[36,2,36],zoom:2};
const server=await serve();let browser;
try{
  browser=await launchBrowser();
  const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
  await page.route('**/game.js',async route=>{
    const response=await route.fetch();
    await route.fulfill({response,body:await response.text()+`
      window.pathTest=()=>{
        controls.enableDamping=false;
        const target=world(51,51);
        camera.position.copy(target).add(new THREE.Vector3(0,19,10));
        controls.target.copy(target);
        camera.zoom=3;
        camera.updateProjectionMatrix();
        controls.update();
        fitTerrainCamera(camera,controls.target,scene.fog);
        camera.updateMatrixWorld(true);
        startPlacement("road");
        return [[50,50],[53,50],[53,52],[53,51]].map(([x,z])=>{
          const point=world(x,z).project(camera);
          return [(point.x+1)*innerWidth/2,(1-point.y)*innerHeight/2];
        });
      };
      window.paving=()=>s.projects.filter(p=>p.key==="road").map(p=>[p.x,p.z]);
    `});
  });
  await seedSave(page,s,{mode:'sandbox'});
  await page.goto(`http://127.0.0.1:${server.address().port}/v2/?mode=sandbox`);
  await page.waitForFunction(()=>typeof window.pathTest==='function');
  await page.waitForTimeout(900);
  const [a,b,c,d]=await page.evaluate(()=>window.pathTest());
  await page.mouse.move(...a);
  await page.mouse.down();
  for(const point of [b,c,d])await page.mouse.move(...point,{steps:5});
  if(process.env.SOLAR_EVIDENCE_DIR)await page.screenshot({path:process.env.SOLAR_EVIDENCE_DIR+'/path-preview.png'});
  await page.mouse.up();
  const painted=await page.evaluate(()=>window.paving());
  assert.deepEqual(painted,[[50,50],[51,50],[52,50],[53,50],[53,51]]);
  assert.equal(await page.locator('#tasks .task').count(),1);
  await page.locator('#undo-road').click();
  assert.deepEqual(await page.evaluate(()=>window.paving()),[]);
  await page.mouse.move(...a);
  await page.mouse.down();
  await page.mouse.move(...b);
  await page.mouse.up();
  await page.locator('#cancel').click();
  await page.mouse.click(...a);
  await page.locator('#path-cancel').waitFor({timeout:5000});
  if(process.env.SOLAR_EVIDENCE_DIR)await page.screenshot({path:process.env.SOLAR_EVIDENCE_DIR+'/path-selection.png'});
  for(const id of ['move','copy-building','selected-art','remove-building'])assert(!await page.locator('#'+id).isVisible());
  await page.locator('#path-cancel').click();
  assert.deepEqual(await page.evaluate(()=>window.paving()),[]);
  assert.deepEqual(errors,[]);
  console.log('PASS path painting, bends, retracing, undo, one task, path inspection and cancellation');
}finally{await browser?.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
