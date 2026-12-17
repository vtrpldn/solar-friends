import assert from "node:assert/strict";
import {launchBrowser} from "./browser.mjs";
import {serve} from "./serve.mjs";
import {seedSave,village} from "./fixtures.mjs";
import {restore} from "../web/v02/weekend/simulation.js";

const server=await serve(),browser=await launchBrowser();
try {
  const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
  page.on("pageerror",e=>{errors.push(e.message);console.log(e.message);});
  page.on("console",m=>{if(m.type()==="error")console.log(m.text().slice(0,360));});
  page.setDefaultTimeout(12000);
  await page.route("**/game.js",async route=>{
    const response=await route.fetch();
    await route.fulfill({response,body:await response.text()+`
      window.walkState=()=>({view:camera.position.toArray(),zoom:camera.zoom,active:walk.resident?.id,
        time:s.time,paused,people:s.people.map(({x,z})=>[x,z]),angle:walk.camera.rotation.y,
        actor:actors[0].visible,eye:walk.camera.position.toArray(),save:saveWithView()});`});
  });
  const {s}=village();
  s.view={speed:4,paused:false,position:[20,35,20],target:[1,2,3],zoom:2};
  await seedSave(page,s);
  await page.goto("http://127.0.0.1:"+server.address().port+"/v2/?mode=story");
  const read=()=>page.evaluate(()=>window.walkState());
  const shot=async name=>{if(process.env.MAP_SHOTS)await page.screenshot({path:"artifacts/"+name+".png"});};
  await page.waitForFunction(()=>!!window.walkState);
  await page.locator(".view-menu > summary").click();
  await page.click("#walk-picker");
  await shot("walk-picker");
  const before=await read();
  await page.click("#start-walk");
  await page.waitForFunction(()=>window.walkState().active && !window.walkState().actor && !window.walkState().paused);
  await page.waitForTimeout(450);
  await shot("walk");
  const start=await read();
  assert.equal(start.active,"iara");
  await page.keyboard.down("w");
  await page.waitForTimeout(650);
  await page.keyboard.up("w");
  await page.keyboard.down("ArrowRight");
  await page.waitForTimeout(480);
  await page.keyboard.up("ArrowRight");
  const moved=await read();
  assert.notDeepEqual(moved.people[0],start.people[0]);
  assert(moved.time>start.time);
  assert.notEqual(moved.angle,start.angle);
  assert.deepEqual(moved.view,before.view);
  assert(restore(moved.save),"autosave remains playable");
  await page.mouse.move(620,400);await page.mouse.down();
  await page.mouse.move(820,430,{steps:5});await page.mouse.up();
  await page.waitForTimeout(250);
  assert.notEqual((await read()).angle,moved.angle);
  await shot("walk-turn");
  await page.keyboard.press("Escape");
  await page.waitForFunction(()=>window.walkState().actor && !window.walkState().active);
  assert.equal((await read()).paused,false);
  await page.keyboard.press("Space");
  await page.keyboard.press("n");
  await page.click('[data-resident="luz"] button');
  await page.click("#start-walk");
  await page.waitForTimeout(400);
  assert.equal((await read()).active,"luz");
  await shot("walk-luz");
  await page.click("#walk-hud button");
  await page.waitForFunction(()=>!window.walkState().active);
  assert.equal((await read()).paused,true);
  assert.deepEqual(errors,[]);
  console.log("PASS resident selection, village time, movement, looking, saves and both exits");
} finally {
  await browser.close();
  server.closeAllConnections();
  await new Promise(resolve=>server.close(resolve));
}
