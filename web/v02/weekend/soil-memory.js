// Rectangles in integer decimetres. A bed may straddle several former beds
// after a change of orientation. Only the intersection changes hands.
const area=([x,z,r,b])=>(r-x)*(b-z);
function store(map,rect,value){
 if(rect[0]<rect[2]&&rect[1]<rect[3])map[rect.join(',')]=value;
}
export function groundRect(p,b,center){
 const x=Math.round(center.x*20),z=Math.round(center.z*20);
 const [w,d]=(p.rotation||0)%2?[b.d,b.w]:[b.w,b.d];
 return [x-w*5,z-d*5,x+w*5,z+d*5];
}
export function inheritSoil(map,rect,b){
 const [x,z,right,bottom]=rect;
 let moisture=b.moisture,fertility=b.fertility;
 for(const key of Object.keys(map)){
  const [l,t,r,u]=key.split(',').map(Number);
  const a=Math.max(l,x),c=Math.max(t,z),d=Math.min(r,right),e=Math.min(u,bottom);
  if(a>=d||c>=e)continue;
  const old=map[key],fraction=(d-a)*(e-c)/area(rect);
  if(fraction===1){moisture=old.moisture;fertility=old.fertility;}
  else{
   moisture+=(old.moisture-b.moisture)*fraction;
   fertility+=(old.fertility-b.fertility)*fraction;
  }
  delete map[key];
  // Independent values because weather updates each remnant in place.
  store(map,[l,t,r,c],{...old});
  store(map,[l,e,r,u],{...old});
  store(map,[l,c,a,e],{...old});
  store(map,[d,c,r,e],{...old});
 }
 b.moisture=Math.min(1,Math.max(0,moisture));
 b.fertility=Math.min(1,Math.max(0,fertility));
}
export function validSoil(s){
 const map=s.soilPatches;
 if(map===undefined)return true;
 return !!map&&typeof map==='object'&&!Array.isArray(map)&&Object.entries(map).every(([key,b])=>{
  const rect=key.split(',').map(Number);
  return rect.length===4&&rect.every(Number.isSafeInteger)&&rect.join(',')===key&&rect[0]<rect[2]&&rect[1]<rect[3]&&
    b&&[b.moisture,b.fertility].every(n=>Number.isFinite(n)&&n>=0&&n<=1);
 });
}
// The original ledger stored centres in half metres without orientation.
export function migrateSoil(s){
 if(s.fieldSoil===undefined)return true;
 if(!s.fieldSoil||s.soilPatches||typeof s.fieldSoil!=='object'||Array.isArray(s.fieldSoil))return false;
 const patches={};
 for(const [key,value] of Object.entries(s.fieldSoil)){
  const [x,z,w,d]=key.split(',').map(Number);
  if([x,z,w,d].join(',')!==key||!(w>0&&d>0))return false;
  patches[groundRect({},{w,d},{x:x/4,z:z/4}).join(',')]=value;
 }
 s.soilPatches=patches;delete s.fieldSoil;
 return true;
}
