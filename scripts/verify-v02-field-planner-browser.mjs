import assert from 'node:assert/strict';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';
import {village,seedSave} from './fixtures.mjs';

const {s}=village({seed:0,camp:'clearing'});
s.view={speed:1,paused:true,position:[56,35,56],target:[36,0,36],zoom:1.15};
const server=await serve(),browser=await launchBrowser();
try {
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  // Only the projection and the result are read from the game. All edits
  // go through the actual map, Build menu and field notebook.
  await page.route('**/game.js',async route=>{
    const response=await route.fetch();
    await route.fulfill({response,body:await response.text()+`
      import {fieldPlacementError as testPlacement} from './simulation.js';
      window.fieldTest={
        point(x,z){const p=world(x,z).project(camera);return [(1+p.x)*innerWidth/2,(1-p.y)*innerHeight/2];},
        find(){
          for(let z=47;z<=51;z++)for(let x=46;x<=50;x++)
            if(!testPlacement(s,x,z,[5,3]))return [x,z];
        },
        hasGhost:()=>!!scene.getObjectByName('field-preview'),
        preparing:()=>s.operations?.some(o=>o.farm?.action==='prepare'),
        field:()=>s.projects.find(p=>p.key==='field'),
      };`});
  });
  await seedSave(page,s,{once:true});
  await page.goto('http://127.0.0.1:'+server.address().port+'/v2/?mode=story');
  await page.waitForFunction(()=>window.fieldTest);
  const loc=id=>page.locator('#'+id);
  const start=async()=>{
    await page.keyboard.press('b');
    await loc('build-search').fill('cultivated');
    await loc('build-field').click();
    await loc('confirm-field').waitFor();
  };
  await start();
  const [x,z]=await page.evaluate(()=>fieldTest.find());
  const point=(dx,dz)=>page.evaluate(coords=>fieldTest.point(...coords),[x+dx,z+dz]);
  const drag=async (from,to)=>{
    await page.mouse.move(...await point(...from));
    await page.mouse.down();
    await page.mouse.move(...await point(...to),{steps:4});
    await page.mouse.up();
  };
  await page.mouse.click(...await point(0,0));
  assert(await loc('confirm-field').isDisabled());
  await page.mouse.click(...await point(0,2));
  assert(await loc('confirm-field').isDisabled(),'one-cell strip is invalid');
  await page.keyboard.press('Space');
  assert(await loc('confirm-field').isVisible(),'a pause shortcut keeps the outline');
  await page.keyboard.press('Escape');
  assert(!await page.evaluate(()=>fieldTest.hasGhost()||fieldTest.field()));
  await start();
  await page.mouse.click(...await point(0,0));
  await page.mouse.click(...await point(2,2));
  assert.match(await loc('field-summary').innerText(),/6 × 6 m · 6 beds/);
  await drag([2,2],[3,2]);
  assert.match(await loc('field-summary').innerText(),/8 × 6 m · 8 beds/);
  await drag([1,1],[2,1]);
  await page.getByRole('button',{name:'Kitchen mix'}).click();
  await page.keyboard.press('r');
  assert.equal(await loc('field-direction').inputValue(),'1');
  assert.equal(await loc('field-next').inputValue(),'alternate');
  assert.match(await loc('field-summary').innerText(),/8 × 6 m · 9 beds/);
  await loc('field-purchases').selectOption('never');
  assert.match(await loc('field-cost').innerText(),/Auto-buy is off/);
  await loc('field-purchases').selectOption('inherit');
  assert.match(await loc('field-cost').innerText(),/53,10/);
  assert(await loc('confirm-field').evaluate(btn=>{
    const p=btn.getBoundingClientRect(),panel=btn.closest('aside').getBoundingClientRect();
    return p.left>=panel.left && p.right<=panel.right && p.bottom<=panel.bottom && p.bottom<=innerHeight;
  }),'placement action stays inside the field notebook');
  const overflow=await page.locator('.field-tools').evaluate(el=>el.scrollHeight-el.clientHeight);
  assert(overflow<=1,'Planner settings overflow by '+overflow+'px at 1280 × 720');
  if(process.env.FIELD_SHOTS)await page.screenshot({path:'artifacts/field-plan.png'});
  await loc('confirm-field').click();
  await page.locator('.farm-care-status').waitFor();
  assert(!await page.evaluate(()=>fieldTest.hasGhost()));
  assert.match(await loc('cultivation-panel').innerText(),/Automatic care/);
  if(process.env.FIELD_SHOTS)await page.screenshot({path:'artifacts/field-placed.png'});
  await page.reload();
  await page.waitForFunction(()=>window.fieldTest);
  const p=await page.evaluate(()=>fieldTest.field());
  assert.deepEqual([p.x,p.z,p.rotation,...p.fieldSize],[x+1,z,1,3,4]);
  assert.deepEqual(p.cultivation.beds.map(b=>b.crop),['corn','corn','corn','beans','beans','beans','corn','corn','corn']);
  assert(p.cultivation.beds.every(b=>b.rotation===(b.crop==='corn'?'beans':'corn')));
  assert.equal(await loc('pause').getAttribute('aria-label'),'Resume simulation');
  await loc('pause').click();
  await page.waitForFunction(()=>fieldTest.preparing());
  await start();
  assert.equal(await loc('pause').getAttribute('aria-label'),'Resume simulation');
  await page.getByRole('button',{name:'Dry season'}).click();
  await drag([0,0],[2,2]);
  await loc('field-reset').click();
  assert(await loc('confirm-field').isDisabled());
  assert.equal(await loc('field-crop').inputValue(),'cassava');
  assert.equal(await loc('field-pair').inputValue(),'cowpea');
  await page.keyboard.press('Escape');
  assert.equal(await loc('pause').getAttribute('aria-label'),'Pause simulation');
  assert.deepEqual(errors,[]);
  console.log('PASS story field outline, cancel, handles, move, rotation, budget, automatic care and saved row plan');
} finally {
  await browser.close();
  server.close();
}
