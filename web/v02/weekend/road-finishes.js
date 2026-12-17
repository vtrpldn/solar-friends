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

// Generate one repeatable eight-metre swatch per finish. The picker and
// renderer use the same pixels. All coordinates below wrap at the tile edge.
export const ROAD_REPEAT_METRES=8;
const size=512, cache=new Map();
const fract=n=>n-Math.floor(n);
const hash=(x,y)=>fract(Math.sin(x*127.1+y*311.7)*43758.5453);
// Joint, shadowed face and sunbleached face. Keep joints close to the
// stone colour so mipmaps don't turn whole streets into dark grey bands.
const palette={
  earth:[[161,119,79],[195,145,94],[217,171,117]],
  brick:[[158,100,72],[185,111,79],[222,149,105]],
  cobble:[[128,117,99],[155,148,133],[185,176,155]],
  flagstone:[[157,133,98],[190,161,119],[222,200,155]],
};
function paving(u,v,id) {
  if(id==='earth')return [1,.45+.16*Math.cos(4*Math.PI*v)];
  if(id==='brick'){
    // Basket weave: two long bricks turn a quarter turn in each square.
    const x=u*12,y=v*12,turn=(Math.floor(x)+Math.floor(y))%2;
    const a=turn?y:x,b=(turn?x:y)*2;
    return [Math.min(fract(a),1-fract(a),fract(b)*.5,(1-fract(b))*.5),
      hash(Math.floor(a)+turn*11,Math.floor(b))];
  }
  if(id==='cobble'){
    // Stagger the courses and shift each shared cut once. Wrap the last
    // cut back to the first even where a course straddles the swatch.
    const y=v*20+.12*Math.sin(4*Math.PI*u),row=Math.floor(y);
    const x=u*16+(row&1)*.5,col=Math.floor(x);
    const course=(row+20)%20;
    const cut=i=>i+.32*(hash((i+16)%16,course)-.5);
    const i=x<cut(col)?col-1:x>=cut(col+1)?col+1:col;
    const tint=hash((i+16)%16,course+13);
    const a=Math.min(x-cut(i),cut(i+1)-x),b=.5-Math.abs(fract(y)-.5);
    return [Math.min(a,b,(a+b-.12-tint*.06)*.7),tint];
  }
  // Two closest sites define the irregular edges of the sandstone slabs.
  const x=u*12,y=v*12;
  let nearest=Infinity,second=Infinity,tint=0;
  for(let i=Math.floor(x)-1;i<=Math.floor(x)+1;i++)
    for(let j=Math.floor(y)-1;j<=Math.floor(y)+1;j++){
      const a=(i+12)%12,b=(j+12)%12;
      const dx=x-i-.13-.74*hash(a+1,b),dy=y-j-.13-.74*hash(a,b+3);
      const d=dx*dx+dy*dy;
      if(d<nearest){second=nearest;nearest=d;tint=hash(a+4,b+7);}
      else if(d<second)second=d;
    }
  return [(Math.sqrt(second)-Math.sqrt(nearest))*.64,tint];
}

export function roadSwatch(id) {
  if(cache.has(id))return cache.get(id);
  const pixels=new Uint8Array(size*size*4);
  const [joint,shade,light]=palette[id];
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const [edge,tint]=paving(i/size,j/size,id);
    // Two flat planes at the cut edge instead of noisy grooves and bump lighting.
    const face=edge<.024 ? 0 : edge<.052 ? .55 : 1;
    const offset=(j*size+i)*4;
    for(let k=0;k<3;k++){
      const surface=shade[k]+(light[k]-shade[k])*tint;
      pixels[offset+k]=joint[k]+(surface-joint[k])*face;
    }
    pixels[offset+3]=255;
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
