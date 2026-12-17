// Small inventory studies for the Almanac. Use the same wood, dye and metal
// palette as the full-size props. ui-art renders each once and caches it.
import * as THREE from 'three';
import {box,cylinder,beam} from '../workshop/models.js';
export const craftIcons=new Set(['harvest-basket','bucket','cleaning-kit','repair_supplies','handles','trellis','lattice','strips','mats','rope']);
export function craftIcon(id){
  const g=new THREE.Group();
  const ring=(r,y,m)=>{
    for(let i=0;i<14;i++){
      const p=a=>[r*Math.cos(a*Math.PI/7),y,r*Math.sin(a*Math.PI/7)];
      beam(g,p(i),p(i+1),.05,m);
    }
  };
  if(id==='harvest-basket'||id==='bucket'){
    const woven=id==='harvest-basket';
    const color=woven?'timberLight':'timber';
    cylinder(g,.47,.34,.55,color,0,.3,0,14);
    cylinder(g,.42,.42,.01,'earth',0,.58,0,14);
    for(const y of woven?[.08,.18,.28,.38,.48,.58]:[.12,.51])ring(.34+y*.24,y,woven?'timber':'stone');
    for(let i=0;i<12;i++){
      const p=a=>[.44*Math.cos(a*Math.PI/12),.55+.53*Math.sin(a*Math.PI/12),0];
      beam(g,p(i),p(i+1),.055,woven?'timber':'stone');
    }
  }else if(id==='rope'){
    for(let i=0;i<8;i++)ring(.43-(i%2)*.075,.06*Math.floor(i/2),'timberLight');
    for(const z of [-.4,.4])box(g,.085,.26,.17,'teal',0,.09,z);
  }else if(id==='handles'||id==='strips'){
    for(let i=-2;i<=2;i++){
      if(id==='handles')cylinder(g,.05,.095,1.27,'timberLight',0,.11,i*.17).rotation.z=Math.PI/2;
      else box(g,1.45,.045,.12,i%2?'timberLight':'leaf',0,.1,i*.13);
    }
    for(const x of [-.37,.37])box(g,.055,.22,id==='handles' ? .86:.68,'timber',x,.11,0);
  }else if(id==='cleaning-kit'){
    for(const x of [-.24,.24]){
      cylinder(g,.045,.05,x>0 ? .64:1.1,'timber',x,x>0 ? .47:.7);
      box(g,.45,.11,.2,'teal',x,.23,0);
      for(let i=-2;i<=2;i++)box(g,.072,.2,.18,'timberLight',x+i*.085,.1,0);
    }
  }else if(id==='repair_supplies'){
    box(g,1,.36,.56,'tile',0,.18,0);
    box(g,1.04,.08,.6,'teal',0,.38,0);
    box(g,.17,.16,.05,'stone',0,.32,.31);
    for(const x of [-.2,.2])box(g,.055,.16,.055,'stone',x,.5,0);
    box(g,.45,.055,.055,'stone',0,.58,0);
  }else{
    const mat=id==='mats',n=id==='trellis'?4:10;
    for(let i=0;i<n;i++){
      const v=i/(n-1);
      box(g,1.3,mat ? .11:.065,.055,i%2?'timberLight':'timber',0,.05+v,0);
      box(g,.055,1.2,.055,mat?'teal':'timberLight',v*1.2-.6,.55,.05);
    }
    if(mat)g.rotation.x=-Math.PI/2;
  }
  return g;
}
