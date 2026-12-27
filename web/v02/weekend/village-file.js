// The file a player exports: the village save itself, with the album's pictures under one extra
// key. Files without that key are plain saves and load as they always have.
import {ALBUM_LIMIT} from './photo-store.js';

export const ALBUM_FIELD='photoAlbum';
const PICTURE=/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/;
const validPhoto=p=>!!p && Number.isSafeInteger(p.day) && p.day>=1 &&
  typeof p.caption==='string' && p.caption.length<=300 && !/[<>]/.test(p.caption) &&
  typeof p.jpeg==='string' && p.jpeg.length<2e6 && PICTURE.test(p.jpeg);
const clean=rows=>(Array.isArray(rows)?rows:[]).filter(validPhoto).slice(0,ALBUM_LIMIT)
  .map(({day,caption,jpeg})=>({day,caption,jpeg}));

export function albumKey(data){
  try{const key=JSON.parse(data).albumKey;return typeof key==='string'?key:null;}catch{return null;}
}
/** The save's own bytes, untouched, with the pictures added at the end. */
export function packVillage(data,rows){
  const pictures=clean(rows);
  if(!pictures.length || !/^\s*\{\s*"[^]*\}\s*$/.test(data))return data;
  return data.trimEnd().slice(0,-1)+',"'+ALBUM_FIELD+'":'+JSON.stringify(pictures)+'}';
}
/** Splits a file into the save and its valid pictures. A damaged file comes back as it is. */
export function unpackVillage(text){
  let raw;
  try{raw=JSON.parse(text);}catch{return {data:text,photos:[]};}
  if(!raw || typeof raw!=='object' || !Object.hasOwn(raw,ALBUM_FIELD))return {data:text,photos:[]};
  const pictures=clean(raw[ALBUM_FIELD]);
  delete raw[ALBUM_FIELD];
  return {data:JSON.stringify(raw),photos:pictures};
}
/** The same village pointing at an album of its own. */
export const withAlbum=(data,key)=>JSON.stringify({...JSON.parse(data),albumKey:key});
