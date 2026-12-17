import {terrainNoise,naturalRelief} from './terrain-noise.js';
import {BIOMES,settingsFor} from './world-settings.js';
import {MAP_HALF} from './map-size.js';

// One height per two-metre terrain vertex. The menu and simulation use the
// same surface. A new registration (even for the same seed) invalidates it.
const grids=new WeakMap(), side=MAP_HALF+1;
const clamp=n=>Math.min(MAP_HALF,Math.max(0,n));
export function landform(settings){
  return settings.form && settings.form!=='native'?settings.form:BIOMES[settings.biome].form||'rolling';
}
function generate(seed,settings,form){
  const heights=new Float32Array(side*side);
  for(let j=0;j<side;j++)for(let i=0;i<side;i++){
    const x=2*i-MAP_HALF,z=2*j-MAP_HALF;
    const base=naturalRelief(x,z,seed);
    const warp=(terrainNoise(x/77,z/63,seed^117)-.5)*48;
    const ridge=1-Math.abs(Math.sin((x+z*.47+warp)/29));
    const valley=Math.min(1,Math.abs(x+warp+24)/97);
    const value=form==='plains'?.3*base:
      form==='wetlands'?.08*base+Math.max(0,base-.94)*.6:
      form==='valley'?.16*base+valley*valley*(.65+base):
      form==='ridges'?.35*base+ridge*ridge*(.55+base):
      form==='plateau'?.15*base+Math.min(1,Math.max(0,(base-.58)*5)):base;
    const k=j*side+i;
    // Keep some seeded relief beneath a local grayscale elevation raster.
    heights[k]=settings.heightmap
      ? .18*value+.82*parseInt(settings.heightmap.slice(k*2,k*2+2),16)/255
      : value;
  }
  // Relax steep edges by transferring loose material downhill.
  const change=new Float32Array(heights.length);
  for(let pass=0;pass<4;pass++){
    change.fill(0);
    for(let k=0;k<heights.length;k++)for(const step of [1,side]){
      if(k+step>=heights.length || step===1&&(k+1)%side===0)continue;
      const diff=heights[k]-heights[k+step];
      const moved=Math.sign(diff)*Math.max(0,Math.abs(diff)-.038)*.2;
      change[k]-=moved; change[k+step]+=moved;
    }
    for(let k=0;k<heights.length;k++)heights[k]+=change[k];
  }
  return heights;
}
export function reliefAt(x,z,seed,amplitude){
  const settings=settingsFor(seed),form=landform(settings);
  let h;
  if(form==='rolling'&&!settings.heightmap)h=naturalRelief(x,z,seed);
  else {
    let grid=grids.get(settings);
    if(!grid){grid=generate(seed,settings,form);grids.set(settings,grid);}
    const u=clamp((x+MAP_HALF)/2),v=clamp((z+MAP_HALF)/2);
    const a=Math.min(MAP_HALF-1,Math.floor(u)),b=Math.min(MAP_HALF-1,Math.floor(v)),k=a+b*side;
    const mix=p=>grid[p]*(1-u+a)+grid[p+1]*(u-a);
    h=mix(k)*(1-v+b)+mix(k+side)*(v-b);
  }
  h*=amplitude;
  for(const [cx,cz,sign] of settings.sculpt||[]){
    if(sign>1)continue;
    const weight=Math.max(0,1-((cx-x)**2+(cz-z)**2)/625);
    h+=sign*2.8*weight*weight;
  }
  // Stay inside the same 0–12 m range as foundation pads and terraforming.
  return h>9?12-3*Math.exp((9-h)/3):Math.max(0,h);
}
