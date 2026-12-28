// Every ⓘ in the game has its words, every hint has a place, and the words stay short and complete.
// check-input: web/v02/weekend/index.html
import assert from 'node:assert/strict';
import {readFile, readdir} from 'node:fs/promises';
import {HINTS, BUILDING_HINTS} from '../web/v02/weekend/hint-texts.js';
import {SCREENS} from '../web/v02/weekend/management.js';
import {PROJECTS} from '../web/v02/weekend/simulation.js';
import {village} from './fixtures.mjs';
import {found} from '../web/v02/weekend/commons.js';

const folder = new URL('../web/v02/weekend/', import.meta.url), ids = Object.keys(HINTS);
const placed = new Set([...Object.keys(SCREENS), ...Object.values(BUILDING_HINTS)]);
for (const file of await readdir(folder)) {
  if (!/\.(js|html)$/.test(file) || /^hint/.test(file)) continue;
  const source = await readFile(new URL(file, folder), 'utf8');
  for (const [, id] of source.matchAll(/data-hint="([^"]+)"/g)) placed.add(id);
  for (const [, id] of source.matchAll(/dataset\.hint\s*=\s*'([^']+)'/g)) placed.add(id);
  // Helpers that take the hint as their last argument.
  for (const [, id] of source.matchAll(/(?:card\(|paragraph\(|share, |select, ).*?'([a-z-]+)'\)/g)) if (HINTS[id]) placed.add(id);
}
for (const id of placed) assert(HINTS[id], `No words for the hint "${id}"`);
assert.deepEqual(ids.filter(id => !placed.has(id)), [], 'Hints that no screen shows');
const kinds = new Set(Object.entries(PROJECTS).map(([key, p]) => p.kind || key));
for (const kind of Object.keys(BUILDING_HINTS)) assert(kinds.has(kind), `No building of kind ${kind}`);

const chartered = village({story: true}).s;
assert(found(chartered));
assert(/agreement/.test(HINTS.roda.text(chartered).join(' ')) && /18:00/.test(HINTS.roda.text(chartered).join(' ')), 'roda explains the agreement and the meeting');
for (const s of [village().s, village({sandbox: true}).s, chartered]) {
  for (const [id, hint] of Object.entries(HINTS)) {
    const lines = hint.text(s), text = lines.join(' ');
    assert(hint.title && lines.every(Boolean), id);
    assert(!/undefined|NaN|Infinity|\[object/.test(text), `${id}: ${text}`);
    assert(text.split(/\s+/).length <= 60, `${id} is too long for a hint: ${text.split(/\s+/).length} words`);
  }
}
console.log(`${ids.length} hints, all placed, at most 60 words each`);
