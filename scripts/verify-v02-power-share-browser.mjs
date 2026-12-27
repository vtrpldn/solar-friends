import {amount} from '../web/v02/weekend/amounts.js';
import assert from 'node:assert/strict';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';
import {village, seedSave, DAY} from './fixtures.mjs';
import {ensureInfrastructure} from '../web/v02/weekend/infrastructure.js';

const browser = await launchBrowser(), server = await serve();
try {
  for (const [consumed, imported, expected] of [[12.2,6.1,'50%'], [6.1,6.1,'0%'], [0,0,'No usage yet']]) {
    const {s} = village({time:34*DAY});
    const sys = ensureInfrastructure(s);
    sys.account.consumed = consumed;
    sys.account.generated = consumed - imported;
    sys.grid.imported = imported;
    sys.grid.spent = imported ? 29.24 : 0;
    s.view = {paused:true, speed:1, position:[20,35,20], target:[1,2,3], zoom:1};
    const page = await browser.newPage({viewport:{width:1440,height:900}});
    await seedSave(page,s);
    await page.goto('http://127.0.0.1:'+server.address().port+'/v2/?mode=story');
    await page.locator('#village-actions').waitFor();
    await page.keyboard.press('p');
    await page.locator('#grid-power-panel').waitFor();
    const stat = name => page.locator('#management-stats > div').filter({hasText:name}).locator('strong').innerText();
    assert.equal(await stat('Local generation'),'0 W');
    assert.equal(await stat('Demand'),'0 W');
    assert((await page.innerText('#grid-power-status')).includes(amount(imported)+' kWh total'));
    assert.equal(await stat('Local share since arrival'),expected);
    await page.close();
  }
  console.log('PASS Power uses cumulative grid imports and consumption even when current demand is zero');
} finally {
  await browser.close();
  server.close();
}
