// Exported villages carry their photo album without changing the save, and load with or without it.
import assert from 'node:assert/strict';
import {village} from './fixtures.mjs';
import {save,restore} from '../web/v02/weekend/simulation.js';
import {readVillageFile} from '../web/v02/weekend/save-import.js';
import {albumKey,packVillage,unpackVillage,withAlbum} from '../web/v02/weekend/village-file.js';

const {s}=village({story:true});s.albumKey='album-one';
const data=save(s),jpeg='data:image/jpeg;base64,/9j/4AAQ==';
const rows=[{day:3,caption:'Luz & Bento · Watching the river',jpeg},{day:1,caption:'My village',jpeg}];
assert.equal(albumKey(data),'album-one');
assert.equal(albumKey('damaged'),null);
assert.equal(packVillage(data,[]),data,'no album, no change to the file');
assert.equal(packVillage('damaged',rows),'damaged','a damaged save still exports as it is');
const file=packVillage(data,rows);
assert(restore(file),'the file is still a village on its own');
assert.deepEqual(unpackVillage(file),{data,photos:rows});
assert.deepEqual(unpackVillage(data),{data,photos:[]},'an export without photos is untouched');
assert.deepEqual(readVillageFile(unpackVillage(file).data),{mode:'story',data});
assert.throws(()=>readVillageFile(unpackVillage('broken').data));
const {albumKey:key,...rest}=JSON.parse(withAlbum(data,'album-two'));
assert.equal(key,'album-two');
assert.deepEqual(rest,Object.fromEntries(Object.entries(JSON.parse(data)).filter(([k])=>k!=='albumKey')));
// Pictures come from a file anyone could have edited.
const odd=[null,{day:0,caption:'x',jpeg},{day:1,caption:'<b>',jpeg},{day:1,caption:'x',jpeg:'javascript:alert(1)'},
  {day:1,caption:'x',jpeg:'data:text/html;base64,AAAA'},{day:2,caption:'ok',jpeg,extra:1},...Array(60).fill(rows[1])];
const opened=unpackVillage(JSON.stringify({...JSON.parse(data),photoAlbum:odd}));
assert.equal(opened.data,data);
assert.equal(opened.photos.length,48);
assert.deepEqual(opened.photos[0],{day:2,caption:'ok',jpeg});
assert.deepEqual(unpackVillage(JSON.stringify({...JSON.parse(data),photoAlbum:'no'})).photos,[]);
console.log('PASS village files with and without a photo album');
