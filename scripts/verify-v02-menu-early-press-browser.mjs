// A menu button pressed before menu.js has loaded is answered as soon as it has, once.
import assert from 'node:assert/strict';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';

const server=await serve(),browser=await launchBrowser();
const root='http://127.0.0.1:'+server.address().port+'/v2/menu.html';
try {
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.setDefaultTimeout(60000);
  let release;
  const held=new Promise(resolve=>{release=resolve;});
  await page.route('**/menu.js',async route=>{await held;await route.continue();});
  await page.goto(root,{waitUntil:'commit'});
  await page.click('[data-start=story]');
  assert.equal(await page.textContent('#menu-status'),'Opening…','the press is acknowledged while the menu loads');
  assert(!await page.locator('#world-setup[open]').count(),'menu.js has not run yet');
  release();
  await page.waitForSelector('#world-setup[open]');
  assert.equal(await page.textContent('#setup-title'),'New story');
  assert.equal(await page.textContent('#menu-status'),'');
  // The early listener is gone: closing the setup and choosing again opens what was chosen.
  await page.click('#setup-back');
  await page.click('[data-start=sandbox]');
  await page.waitForSelector('#world-setup[open]');
  assert.equal(await page.textContent('#setup-title'),'New sandbox');
  assert.equal(await page.textContent('#menu-status'),'');
  assert.deepEqual(errors,[]);
  console.log('PASS a menu button pressed while the menu loads opens once it is ready');
} finally {
  await browser.close();
  server.close();
}
