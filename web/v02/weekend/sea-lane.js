// World metres, shared by the rendered rocks and the canoe's route.
import {MAP_HALF} from './map-size.js';
import {landRandom} from './land-layout.js';
import {isCoastal, shoreZ} from './coast-layout.js';
import {settingsFor} from './world-settings.js';

export const REEFS=6;
export const MOORING={x:1.91,z:4.04};
const layouts=new WeakMap();

export function skerries(seed){
  // Registering a different ocean reach for this seed replaces its settings.
  const settings=settingsFor(seed),cached=layouts.get(settings);
  if(cached?.seed===seed)return cached.reefs;
  const random=landRandom(seed ^ 0xa82035),reefs=[];
  for(let i=0;i<REEFS;i++){
    const x=MAP_HALF*((i+.22+random()*.56)*2/REEFS-1);
    const coast=shoreZ(x,seed),width=MAP_HALF-coast;
    // Leave a clear strip beyond the moorings. Scale down the skerries
    // where only a thin band of water fits between beach and map edge.
    const strip=Math.min(15,width*.7),distance=random();
    const size=Math.min(1.15+random()*1.8,(width-strip)/3.5);
    const z=coast+strip+size*1.5+(width-strip-size*3)*distance;
    const rocks=[];
    for(let j=0;j<9;j++){
      const angle=j*2.4,d=j===0?0:size*(.48+j*.14);
      const r=j===0?size*.72:size*(.64-j*.055);
      rocks.push({
        x:x+Math.cos(angle)*d,z:z+Math.sin(angle)*d*.62,
        radius:r*1.21,height:r*(.55+random()*.55),depth:r*.78,
        rotation:[random()*.6,random()*.78,random()*.5],
        color:Math.floor(random()*4)
      });
    }
    reefs.push({x,z,size,rocks});
  }
  layouts.set(settings,{seed,reefs});
  return reefs;
}

const clearance=1.95; // Full turning radius of a 3.27 m hull plus swell.
export function fishingLane(s,p){
  const seed=s.landSeed;
  if(!isCoastal(seed))return null;
  const x=(p.x+1-32)*2+MOORING.x,z=(p.z+2.5-32)*2+MOORING.z;
  // The stern is closest to land at launch. The coast rises by less
  // than a metre per metre, gentler than even the shortest route.
  if(Math.abs(x)+1+clearance>MAP_HALF ||
     z<Math.max(shoreZ(x-.75,seed),shoreZ(x+.75,seed))+1.8)return null;

  const random=landRandom(seed ^ Math.imul(p.x,0x9e3779b1) ^ 0x3080df);
  const target=13+random()*6;
  // Each berth spans six metres. A metre of drift to either side leaves
  // room for adjacent canoes to turn even when both head toward each other.
  const drift=random()*2-1;
  const left=Math.min(x,x+drift),right=Math.max(x,x+drift);
  let reach=MAP_HALF-z;
  for(const reef of skerries(seed)){
    if(Math.abs(reef.x-x)>reef.size*2+clearance+1)continue;
    for(const rock of reef.rocks){
      // The smoothstep path stays between the two x endpoints. Stop before
      // the first possible contact anywhere in that strip, including turns.
      const dx=Math.max(0,left-rock.x,rock.x-right);
      if(dx<rock.radius+clearance)reach=Math.min(reach,rock.z-z-rock.radius);
    }
  }
  // Four metres to turn, two to cast, plus forty centimetres for the
  // float to bob. Shorten the paddle first, then the cast if necessary.
  if(reach<6.4)return null;
  const distance=Math.max(4,Math.min(target,reach-4.6));
  const castRange=Math.min(4.2,reach-4.4);
  // Keep the hull parallel to the piles as it leaves a short berth.
  return {distance,drift:drift*Math.min(1,(distance/12)**2),castRange};
}
