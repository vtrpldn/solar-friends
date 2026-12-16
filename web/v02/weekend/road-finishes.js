// Finishes are decorations on ordinary road projects. Old saves and unknown
// finishes retain the original packed earth.
export const ROAD_FINISHES = {
  earth: 'Packed earth',
  cobble: 'Cobblestone',
  brick: 'Terracotta',
  flagstone: 'Flagstone',
};
export function roadFinish(project) {
  const id=project?.roadFinish;
  return typeof id==='string' && Object.hasOwn(ROAD_FINISHES,id) ? id : 'earth';
}
export function finishRoad(project,id) {
  if(project.key!=='road' || !Object.hasOwn(ROAD_FINISHES,id))return;
  if(id==='earth')delete project.roadFinish;
  else project.roadFinish=id;
}
// A drag may cross older roads. Only the newly reserved tiles get this finish.
export function finishStroke(projects,firstId,id) {
  for(const p of projects)if(p.id>=firstId)finishRoad(p,id);
}

// Generate one repeatable four-metre swatch per finish. The picker and
// renderer use the same pixels. All coordinates below wrap at the tile edge.
const size=256, cache=new Map();
const fract=n=>n-Math.floor(n);
const hash=(x,y)=>fract(Math.sin(x*127.1+y*311.7)*43758.5453);
const clamp=n=>Math.max(0,Math.min(1,n));
function paving(u,v,id) {
  if(id==='brick'){
    // Basket weave: two long bricks turn a quarter turn in each square.
    const x=u*8,y=v*8, turn=(Math.floor(x)+Math.floor(y))%2;
    const a=turn?x:y,b=turn?y:x;
    const joint=Math.min(.5-Math.abs(fract(a)-.5),(.5-Math.abs(fract(b*2)-.5))*.5);
    const tint=hash(Math.floor(a)+turn*11,Math.floor(b*2));
    return [joint, tint];
  }
  if(id==='cobble'){
    // Offset rows of individually rounded setts.
    const y=v*12, row=Math.floor(y), x=u*9+(row%2)*.5;
    const tint=hash(Math.floor(x)%9,row);
    const a=Math.abs(fract(x)-.5), b=Math.abs(fract(y)-.5);
    const r=.12+tint*.09;
    const joint=r-Math.hypot(Math.max(0,a-.5+r),Math.max(0,b-.5+r));
    return [joint*.72,tint];
  }
  // Two closest sites define the irregular edges of the sandstone slabs.
  const x=u*6,y=v*6;
  let nearest=Infinity,second=Infinity,tint=0;
  for(let i=Math.floor(x)-1;i<=Math.floor(x)+1;i++)
    for(let j=Math.floor(y)-1;j<=Math.floor(y)+1;j++){
      const a=(i+6)%6,b=(j+6)%6;
      const dx=x-i-.22-.56*hash(a+1,b),dy=y-j-.22-.56*hash(a,b+3);
      const d=dx*dx+dy*dy;
      if(d<nearest){second=nearest;nearest=d;tint=hash(a+4,b+7);}
      else if(d<second)second=d;
    }
  return [(Math.sqrt(second)-Math.sqrt(nearest))*.64,tint];
}

export function roadSwatch(id) {
  if(cache.has(id))return cache.get(id);
  const pixels=new Uint8Array(size*size*4);
  const palette={
    brick:[[105,62,49],[169,69,43],[231,142,88]],
    cobble:[[68,64,56],[94,102,106],[176,177,161]],
    flagstone:[[104,89,66],[177,149,106],[232,219,179]],
    earth:[[117,74,46],[163,107,69],[221,159,102]],
  }[id];
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const u=(i+.5)/size,v=(j+.5)/size,grain=hash(i,j);
    const [joint,tint]=id==='earth' ? [1,.6+.13*Math.cos(8*Math.PI*v)+.25*grain] : paving(u,v,id);
    const face=clamp((joint-.012+grain*.009)/.053);
    for(let k=0;k<3;k++){
      const surface=palette[1][k]*(1-tint)+palette[2][k]*tint;
      pixels[(j*size+i)*4+k]=palette[0][k]*(1-face)+surface*face+10*(grain-.5);
    }
    pixels[(j*size+i)*4+3]=255;
  }
  const swatch={pixels,size};
  cache.set(id,swatch);
  return swatch;
}

// A straight run ends at a gap, a different finish or a removal site.
export function resurface(projects,tile,scope,id){
  const finish=roadFinish(tile);
  const affected=[tile];
  if(scope==='row'||scope==='column'){
    const same=new Map();
    for(const p of projects){
      if(p.key==='road'&&!p.removal&&roadFinish(p)===finish)
        same.set(p.x+','+p.z,p);
    }
    for(const step of [-1,1]){
      const dx=scope==='row'?step:0,dz=scope==='column'?step:0;
      let p=tile;
      while((p=same.get((p.x+dx)+','+(p.z+dz))))affected.push(p);
    }
  }
  for(const p of affected)finishRoad(p,id);
  return affected.length;
}
