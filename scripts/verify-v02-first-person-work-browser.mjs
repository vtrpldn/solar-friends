// Working, carrying, talking and time in the first-person view, with the real keys.
import assert from "node:assert/strict";
import {launchBrowser} from "./browser.mjs";
import {serve} from "./serve.mjs";
import {seedSave,village} from "./fixtures.mjs";
import {requiredLoads,restore} from "../web/v02/weekend/simulation.js";

const server=await serve(),browser=await launchBrowser();
try{
  const errors=[];
  async function walkIn(state){
    const page=await browser.newPage({viewport:{width:1280,height:800}});
    page.on("pageerror",e=>{errors.push(e.message);console.log(e.message);});
    page.setDefaultTimeout(9000);
    await page.route("**/game.js",async route=>{
      const response=await route.fetch();
      await route.fulfill({response,body:await response.text()+`
        window.walkTest={get s(){return s;},read:()=>({time:s.time,r:{...s.people[0]},site:{...s.projects.find(p=>p.key==='gathering')},save:saveWithView()}),
          place:(x,z)=>Object.assign(s.people[0],{x,z}),paused:()=>paused,walking:()=>!!walk.resident,speed:()=>speed};`});
    });
    state.view={speed:4,paused:true,position:[20,35,20],target:[1,2,3],zoom:2};
    await seedSave(page,state);
    await page.goto("http://127.0.0.1:"+server.address().port+"/v2/?mode=story");
    await page.locator('[data-panel-toggle="people"]').first().click();
    await page.click("#start-walk");
    await page.waitForFunction(()=>window.walkTest?.walking());
    return page;
  }
  const act=page=>page.locator(".walk-act"),note=page=>page.locator(".walk-note");
  const shot=(page,name)=>process.env.MAP_SHOTS&&page.screenshot({path:"artifacts/"+name+".png"});
  {
    const {s}=village({buildings:[{key:"gathering",x:40,z:39,built:false}]});
    Object.assign(s.people[0],{x:38.7,z:39.3});
    for(const r of s.people.slice(1))r.energy=6;
    const page=await walkIn(s);
    await act(page).filter({hasText:"Carry materials to Gathering place"}).waitFor();
    await shot(page,"walk-offer");
    await page.keyboard.press("e");
    await note(page).filter({hasText:"Resume time"}).waitFor();
    await page.keyboard.press("Space");
    await note(page).filter({hasText:/Pick up a load, \d+ m/}).waitFor();
    assert.equal(await page.locator(".walk-home select option:checked").innerText(),"Work");
    await shot(page,"walk-fetch");
    const goal=await page.evaluate(()=>import("./resident-control.js").then(m=>m.chosenWork(window.walkTest.s.people[0]).goal));
    await page.evaluate(({x,z})=>window.walkTest.place(x,z),goal);
    await act(page).filter({hasText:"Pick up a load"}).waitFor();
    await page.keyboard.press("e");
    await page.waitForFunction(()=>window.walkTest.read().r.cargo);
    await page.locator(".walk-needs").getByText("Carrying supplies").waitFor();
    assert(await page.locator(".walk-jog").isHidden());
    assert(await page.locator(".walk-drop").isHidden());
    await shot(page,"walk-carry");
    await page.evaluate(()=>window.walkTest.place(38.9,39));
    await act(page).filter({hasText:"Set down the load"}).waitFor();
    await page.keyboard.press("e");
    await page.waitForFunction(()=>window.walkTest.read().site.delivered>0);
    await page.evaluate(loads=>{window.walkTest.s.projects.find(p=>p.key==='gathering').delivered=loads;window.walkTest.place(38.9,39);},requiredLoads("gathering"));
    // With the last load down, the same press can run on into building.
    await act(page).filter({hasText:/Build|Stop/}).waitFor();
    if(/Build/.test(await act(page).innerText()))await page.keyboard.press("e");
    await page.waitForFunction(()=>window.walkTest.read().site.work>.5);
    await act(page).filter({hasText:"Stop"}).waitFor();
    await shot(page,"walk-build");
    // Faster time, set for this walk only.
    assert.match(await page.locator(".walk-clock").innerText(),/1×/);
    await page.keyboard.press("3");
    await page.locator(".walk-clock").filter({hasText:"8×"}).waitFor();
    const from=await page.evaluate(()=>window.walkTest.read().time);
    await page.waitForTimeout(1000);
    assert((await page.evaluate(()=>window.walkTest.read().time))-from>2.5,"time runs faster");
    await page.locator(".walk-speed").click();
    await page.locator(".walk-clock").filter({hasText:"16×"}).waitFor();
    const saved=await page.evaluate(()=>window.walkTest.read().save);
    assert(restore(saved));
    await page.keyboard.press("w");
    await page.keyboard.press("Escape");
    await page.waitForFunction(()=>!window.walkTest.walking());
    assert.equal(await page.evaluate(()=>window.walkTest.speed()),4,"the village keeps its own speed");
    await page.close();
  }
  {
    const {s}=village();
    const [r,friend]=s.people;
    Object.assign(r,{x:44,z:44});Object.assign(friend,{x:45.4,z:44,energy:80});friend.needs.social=60;
    for(const p of s.people.slice(2))p.energy=6;
    const page=await walkIn(s);
    await act(page).filter({hasText:"Talk to Bento"}).waitFor();
    await page.keyboard.press("e");
    await page.keyboard.press("Space");
    await act(page).filter({hasText:"Say goodbye"}).waitFor();
    await page.waitForFunction(()=>window.walkTest.read().r.needTask?.elapsed>3);
    await shot(page,"walk-talk");
    await page.keyboard.press("2");
    await note(page).filter({hasText:"had a good talk"}).waitFor();
    assert(await page.evaluate(()=>window.walkTest.read().r.friendships.bento>0));
    await page.close();
  }
  assert.deepEqual(errors,[]);
  console.log("PASS carrying, building, talking and faster time in first person");
}finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
