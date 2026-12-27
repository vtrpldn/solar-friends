// check-input: scripts/check.mjs
// check-input: scripts/verify-{local-routes,v02-keyboard-shortcuts,v02-building-program,v02-simulation-audit,v02-exports}.mjs
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {changedChecks,usesBrowser} from './check-dependencies.mjs';
import {ASSETS} from '../web/v02/workshop/models.js';

const routes='verify-local-routes.mjs', keys='verify-v02-keyboard-shortcuts.mjs';
const program='verify-v02-building-program.mjs', audit='verify-v02-simulation-audit.mjs';
const sheets='verify-v02-exports.mjs', browser='verify-v02-work-home-browser.mjs';
const checks=[routes,keys,program,audit,sheets,browser];
const browsers=new Map();
for(const name of checks)browsers.set(name,await usesBrowser(fileURLToPath(new URL(name,import.meta.url))));
assert.deepEqual(checks.filter(name=>browsers.get(name)),[browser]);

// Test the real checks against one changed path at a time, without modifying
// this checkout or depending on which files the developer currently has open.
async function expect(file,...expected){
  assert.deepEqual(await changedChecks(checks,[file],browsers),expected,file);
}
const weekend='web/v02/weekend/';
for(const file of ['game.js','index.html','menu.html','camera-navigation.js','lenses.js',
                    'almanac-network.js','village-screen.js','keyboard-shortcuts.js']){
  await expect(weekend+file,routes,keys,browser);
}
// The HTTP walker follows game imports. The keyboard check reads game.js as text.
await expect(weekend+'simulation.js',routes,audit,browser);
await expect(weekend+'weekend.css',routes,browser);
await expect(weekend+'menu.js',browser);
for(const file of ['library/catalog.js','library/index.html','residents/index.html']){
  await expect('web/v02/'+file,routes,browser);
}
await expect('web/fonts/'+'Outfit-VariableFont_wght.ttf',routes);
await expect('web/fonts/'+'fraunces.ttf');
await expect('.github/building-program/catalog.json',program);
for(const fixture of ['final','starved']){
  await expect(`docs/balance/evidence/2026-11-17-${fixture}-catalog-save.json`,audit);
}
await expect('docs/balance/evidence/'+'2026-11-17-blocked-camp-save.json');
await expect('README.md');
await expect('scripts/'+'check.mjs'); // Only mentioned in a browser helper comment.

// A new workshop revision must keep its current PNG and metadata in scope.
const exportsDir='web/v02/workshop/exports/';
for(const {id,revision=1} of ASSETS){
  for(const light of ['day','night'])for(const ext of ['png','json']){
    const sheet=n=>exportsDir+`${id}-${light}-r${String(n).padStart(2,'0')}.${ext}`;
    await expect(sheet(revision),sheets,browser);
    if(revision>1)await expect(sheet(revision-1),browser);
  }
}
console.log('PASS changed checks for HTTP modules, raw source, fixtures and current exports');
