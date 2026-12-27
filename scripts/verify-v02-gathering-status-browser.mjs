import assert from 'node:assert/strict';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';
import {village,seedSave,DAY,HOUR} from './fixtures.mjs';
import {DEFAULT_SETTINGS,applySettings} from '../web/v02/weekend/world-settings.js';
import {PROJECTS} from '../web/v02/weekend/simulation.js';
import {ensureNaturalLand} from '../web/v02/weekend/natural-resources.js';

const {s}=village({seed:17,camp:'shade',time:6.2*HOUR});
applySettings(s,{...DEFAULT_SETTINGS,coast:'ocean'});
ensureNaturalLand(s,PROJECTS);
s.view={speed:1,paused:true,position:[30,35,30],target:[0,0,0],zoom:1};
const beds=s.projects.filter(p=>p.key==='wild-shellfish');
assert(beds.length);
const server=await serve(),browser=await launchBrowser();
try {
  for(const days of [11.8,0]){
    for(const bed of beds)bed.readyAt=s.time+days*DAY;
    const test=await browser.newPage({viewport:{width:1366,height:768}});
    test.setDefaultTimeout(10000);
    await seedSave(test,s);
    await test.goto('http://127.0.0.1:'+server.address().port+'/v2/?mode=story');
    await test.locator('#ocean-view').click();
    await test.locator('#locate-bed').click();
    assert.match(await test.locator('#selected-name').innerText(),/Shellfish bed/);
    const action=test.locator('#queue-production');
    assert.equal(await action.innerText(),'Queue for low tide');
    assert.equal(await action.isDisabled(),!!days);
    if(days)assert.match(await test.locator('#building-service').innerText(),/Recovering.*11\.8 game days/);
    assert.equal(await test.locator('#selected-state').innerText(),days?'Recovering':'Waiting for low tide');
    await test.close();
  }
} finally {
  await browser.close();
  server.close();
}
