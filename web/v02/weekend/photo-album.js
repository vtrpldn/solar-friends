import * as THREE from 'three';
import {fauna} from './fauna.js';
import {calendar} from './weather.js';

let storage;
function database(){
  return storage??=new Promise((resolve,reject)=>{
    const req=indexedDB.open('solar-friends-photographs',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('albums');
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>resolve(req.result);
  });
}
async function photos(id,append){
  const db=await database();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('albums',append?'readwrite':'readonly');
    const store=tx.objectStore('albums'),req=store.get(id);
    let rows;
    req.onsuccess=()=>{
      rows=req.result||[];
      if(append){
        rows.unshift(append);
        store.put(rows=rows.slice(0,48),id);
      }
    };
    tx.oncomplete=()=>resolve(rows);
    tx.onabort=()=>reject(tx.error);
  });
}
function portrait(renderer,scene,position,scale=1){
  const target=new THREE.WebGLRenderTarget(640,400,{colorSpace:THREE.SRGBColorSpace});
  const camera=new THREE.PerspectiveCamera(37,1.6,.15,120);
  const center=position.clone();center.y+=.83*scale;
  camera.position.copy(center).addScaledVector(new THREE.Vector3(3.8,3.3,6.1),scale);
  camera.lookAt(center);
  const pixels=new Uint8Array(640*400*4),previous=renderer.getRenderTarget();
  try{
    renderer.setRenderTarget(target);renderer.render(scene,camera);
    renderer.readRenderTargetPixels(target,0,0,640,400,pixels);
  }finally{renderer.setRenderTarget(previous);target.dispose();}
  const canvas=document.createElement('canvas');canvas.width=640;canvas.height=400;
  const ctx=canvas.getContext('2d'),im=ctx.createImageData(640,400);
  for(let i=0;i<400;i++)im.data.set(pixels.subarray(i*2560,(i+1)*2560),(399-i)*2560);
  ctx.putImageData(im,0,0);
  return canvas;
}
export function installAlbum(state,hold,release){
  const dialog=document.getElementById('photo-album'),grid=dialog.querySelector('section');
  const button=document.getElementById('open-album'),status=dialog.querySelector('p');
  let resume,manual=false,pending=false,failed=false,next=0,owner;
  const close=()=>dialog.close();
  dialog.querySelector('.close-album').onclick=close;
  dialog.onclose=()=>release(resume);
  // Let the shared modal handler wrap Tab, while keeping game shortcuts out.
  dialog.onkeydown=e=>{if(e.key!=='Tab')e.stopPropagation();};
  dialog.querySelector('.snapshot').onclick=()=>{manual=true;close();};
  button.onclick=async()=>{
    button.textContent='Photo album';
    const menu=button.closest('details');
    menu.open=false;
    // Native dialog restoration needs an opener that stays visible.
    menu.querySelector('summary').focus({preventScroll:true});
    resume=hold();dialog.showModal();grid.replaceChildren();
    status.textContent='Opening the album…';
    try{
      const rows=await photos(state().albumKey||'empty');
      status.textContent=failed?'Photo storage unavailable.':rows.length?
        'Latest 48 moments · Saved in this browser. Select a photo to download it.':
        'Residents photograph outings and celebrations. You can also save the current view.';
      for(const row of rows){
        const card=document.createElement('a'),image=new Image(),caption=document.createElement('span');
        card.download='Solar-Friends-Day-'+row.day+'.jpg';image.alt=row.caption;
        image.src=card.href=row.jpeg;image.loading='lazy';
        caption.textContent='Day '+row.day+' · '+row.caption;
        card.append(image,caption);grid.append(card);
      }
    }catch{status.textContent='Photo storage is unavailable in this browser.';}
  };
  return (renderer,scene,actors,time,wildlife,buildings)=>{
    const s=state();
    if(owner!==s){owner=s;next=0;}
    if(pending||(!manual && (failed||time<next||s.stage!=='playing')))return;
    const day=calendar(time).absoluteDay+1;
    let canvas,caption;
    try{
      if(manual){
        manual=false;
        canvas=document.createElement('canvas');
        canvas.width=800;canvas.height=Math.round(800*renderer.domElement.height/renderer.domElement.width);
        canvas.getContext('2d').drawImage(renderer.domElement,0,0,canvas.width,canvas.height);
        caption='My village';
      }else{
        next=time+2;
        if(s.lastPhotoDay===day)return;
        const i=s.people.findIndex((r,i)=>{
          const a=r.downtime||r.needTask;
          return actors[i]?.visible&&!r.walk.length && a?.elapsed>6 &&
            (a.animation==='photo'||a.sharedTime>9||a.shared||a.kind==='gather');
        });
        if(i<0)return;
        const subject=s.people[i],a=subject.downtime||subject.needTask;
        const position=actors[i].position;
        const animal=a.animation==='photo' && wildlife.nearby(position);
        const landmark=a.site!=null && buildings.get(a.site)?.root;
        const companion=s.people.find(p=>p!==subject && (p.id===a.companion ||
          (a.circle && p.downtime?.circle===a.circle && p.downtime.sharedTime)));
        const buddy=companion && actors[s.people.indexOf(companion)];
        const focus=animal?wildlife.position(animal):landmark?landmark.position:
          buddy?position.clone().lerp(buddy.position,.5):position;
        const scale=animal?.55:landmark?1.9:buddy?Math.max(1,buddy.position.distanceTo(position)/4):1;
        canvas=portrait(renderer,scene,focus,scale);
        caption=animal?fauna[animal].local+' · '+subject.name:
          subject.name+(companion?' & '+companion.name:'')+' · '+a.label;
        s.lastPhotoDay=day;
      }
      const id=s.albumKey??=crypto.randomUUID();
      pending=true;
      photos(id,{day,caption,jpeg:canvas.toDataURL('image/jpeg',.84)}).then(()=>{
        failed=false;button.textContent='Photo album · New';
      }).catch(()=>{failed=true;button.textContent='Photo album · Storage full';}).finally(()=>{pending=false;});
    }catch{pending=false;failed=true;button.textContent='Photo album · Unavailable';}
  };
}
