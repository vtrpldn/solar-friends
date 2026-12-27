// Album pictures stay out of the village save: 48 of them would fill the browser's storage for
// saves on their own. They live in IndexedDB under the save's albumKey.
export const ALBUM_LIMIT=48;
let storage;
function database(){
  return storage??=new Promise((resolve,reject)=>{
    const req=indexedDB.open('solar-friends-photographs',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('albums');
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>resolve(req.result);
  });
}
async function album(mode,use){
  const db=await database();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('albums',mode);
    let rows=[];
    use(tx.objectStore('albums'),result=>{rows=result;});
    tx.oncomplete=()=>resolve(rows);
    tx.onabort=()=>reject(tx.error);
  });
}
export const photos=(id,append)=>album(append?'readwrite':'readonly',(store,done)=>{
  const req=store.get(id);
  req.onsuccess=()=>{
    let rows=req.result||[];
    if(append){
      rows.unshift(append);
      store.put(rows=rows.slice(0,ALBUM_LIMIT),id);
    }
    done(rows);
  };
});
// add, not put: an album that is already there is never replaced.
export const addAlbum=(id,rows)=>album('readwrite',store=>{store.add(rows,id);});
export const removeAlbum=id=>album('readwrite',store=>{store.delete(id);});
