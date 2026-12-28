// Goats that get out. They leave for one of two reasons, both of them something that happened in the
// village: the troughs stood empty, or whoever fed them last was too tired to latch the gate. They
// walk to the nearest growing bed and eat it, until a resident goes over and brings them home.
// Sources and estimates: docs/village-life.md#escaped-goats
import {ensureAnimalCare,headCount} from './animal-care.js';
import {CROPS} from './crops.js';
import {bedWorld} from './cultivation.js';
import {calendar,DAY,HOUR} from './weather.js';

export const HUNGRY_HOURS=6;      // without feed or water before they push out
export const TIRED_KEEPER=30;     // energy below which the latch is forgotten
// A goat eats 1.8 to 2% of her weight in dry matter a day: about 5 kg of fresh leaves for a small
// dairy goat, over some eight hours of browsing.
export const BROWSE_KG_PER_HOUR=.6;
const REACH=40;                   // cells they will go for a meal
const STROLL=.45;                 // cells a second
const LOST=.85;                   // share eaten at which a bed has nothing left to grow back
const DAWN=6,DUSK=19;
const NOTICED=HOUR/2,SIGHT=9;
export const LATCH={hardware:1};

export const isGoatPen=(def,p)=>def?.kind==='goat_pasture'&&(p.key!=='goat-pasture-empty'||!!p.stocked);
export const goatsOut=p=>!!p.strays;
const hourOf=s=>calendar(s.time).hour;
const daylight=s=>hourOf(s)>=DAWN&&hourOf(s)<DUSK;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const edible=b=>b.stage==='harvestable'||b.stage==='growing'&&b.standingBiomassKg>0;

// Called when a resident finishes feeding a pen.
export function leaveGate(s,p,r){
 if(p.latch==='wanted'&&(s.materials.hardware||0)>=LATCH.hardware)return 'fit';
 if(p.latch===true||r.energy>=TIRED_KEEPER)delete p.gateOpen;
 else p.gateOpen=r.id;
 return '';
}
export function askForLatch(s,p){
 if(p.latch===true)return 'This gate already closes by itself.';
 if(p.latch==='wanted')delete p.latch;
 else p.latch='wanted';
 return '';
}

// Ground a resident prepared and planted, outside a greenhouse, whose door stays shut.
function nearestBed(at,fields,footprint){
 let best;
 for(const p of fields){
  if(p.key==='greenhouse'||p.removal)continue;
  for(const b of p.cultivation?.beds||[]){
   if(!edible(b))continue;
   const c=bedWorld(p,b,footprint(p)),far=distance(at,c);
   if(far<=REACH&&(!best||far<best.far))best={p,b,far,x:c.x,z:c.z};
  }
 }
 return best;
}
// Routes are worked out again after loading, so they are not part of the save.
const paths=new WeakMap();
function walk(s,g,to,distanceLeft,api){
 let path=paths.get(g);
 if(!path||path.to.x!==to.x||path.to.z!==to.z){
  path={to:{x:to.x,z:to.z},points:api.route(g,to)||[]};
  paths.set(g,path);
 }
 while(distanceLeft>0&&path.points.length){
  const next=path.points[0],far=distance(g,next),step=Math.min(far,distanceLeft);
  if(far>1e-6){g.x+=(next.x-g.x)/far*step;g.z+=(next.z-g.z)/far*step;}
  distanceLeft-=step;
  if(far-step<1e-6)path.points.shift();
 }
 return !path.points.length;
}
function browse(s,p,g,{b},dt){
 const standing=Math.max(b.standingBiomassKg,.05),before=b.grazed||0;
 const kg=Math.min(standing,headCount(p,'goat_pasture')*BROWSE_KG_PER_HOUR*dt/HOUR);
 b.grazed=Math.min(1,before+(1-before)*kg/standing);
 b.standingBiomassKg=Math.max(0,b.standingBiomassKg-kg);
 b.fieldLossKg+=kg;
 g.eaten+=kg;
 (g.crops??=[]).includes(b.crop)||g.crops.push(b.crop);
 if(b.grazed>=LOST){b.stage='failed';g.beds=(g.beds||0)+1;}
}
const why=(s,p,cause)=>cause==='hungry'?'The troughs had been empty since '+(p.hungry>DAY*.75?'yesterday':'this morning')+', and the goats pushed through the fence':
 `The gate was left unlatched${s.people.some(r=>r.id===p.gateOpen)?` after ${s.people.find(r=>r.id===p.gateOpen).name} fed the goats, worn out`:''}`;
export const cropsText=g=>{
 const names=(g.crops||[]).map(id=>CROPS[id].name.toLowerCase());
 return names.length>1?names.slice(0,-1).join(', ')+' and '+names.at(-1):names[0]||'';
};

// `api`: footprint, outside(p, near) a free spot by the fence, route(from, to), say, label.
export function goatStep(s,pens,fields,dt,api){
 if(s.mode==='sandbox')return;
 for(const p of pens){
  const a=ensureAnimalCare(s,p,'goat_pasture');
  if(!a)continue;
  if(!p.strays){
   // A new herd waits quietly for its first feed.
   if(a.feed>0&&a.water>0||!a.produced)delete p.hungry;
   else p.hungry=(p.hungry||0)+dt;
   const cause=p.hungry>=HUNGRY_HOURS*HOUR?'hungry':p.gateOpen!==undefined?'gate':null;
   if(!cause||!daylight(s)||p.removal)continue;
   const spot=api.outside(p,nearestBed(p,fields,api.footprint)||p);
   if(!spot)continue;
   p.strays={since:s.time,cause,why:why(s,p,cause),x:spot.x,z:spot.z,eaten:0};
   delete p.gateOpen;delete p.hungry;
   continue;
  }
  const g=p.strays;
  const keeper=g.led&&s.people.find(r=>r.id===g.led&&r.errand?.kind==='goats'&&r.errand.site===p.id&&r.errand.leading);
  if(!g.seen&&(s.time-g.since>=NOTICED&&daylight(s)||s.people.some(r=>!r.sleepUntil&&!r.outsideWork&&r.action!=='town'&&!r.tentPhase&&distance(r,g)<SIGHT&&s.time-g.since>20))){
   g.seen=true;
   api.say(`${api.label(p)}: the goats are out. ${g.why}.`);
  }
  if(keeper){
   // They trail whoever has the feed bucket, a little behind.
   const gap=distance(g,keeper),step=Math.min(Math.max(0,gap-.8),1.4*dt);
   if(gap){g.x+=(keeper.x-g.x)/gap*step;g.z+=(keeper.z-g.z)/gap*step;}
   continue;
  }
  delete g.led;
  if(!daylight(s))continue;
  const meal=nearestBed(g,fields,api.footprint);
  g.browsing=!!meal&&meal.far<1.1;
  if(meal&&!g.browsing){
   const beside=api.beside(meal.p,meal.b,g);
   // Beds are eaten from the aisle, over the edge.
   g.browsing=!!beside&&walk(s,g,beside,STROLL*dt,api)&&meal.far<2.5;
  }
  if(g.browsing)browse(s,p,g,meal,dt);
 }
}

// ---- Bringing them home ---------------------------------------------------------------------
// They come for a rattling bucket. Someone who knows animals needs less time to win them over.
const COAX=60;
export const goatErrand={
 find(s,r,api){
  for(const p of api.pens()){
   if(!p.strays?.seen||p.removal||s.people.some(o=>o!==r&&o.errand?.kind==='goats'&&o.errand.site===p.id))continue;
   // Whoever is closest and free goes. The others keep to their work.
   const free=s.people.filter(o=>o===r||api.free(o));
   if(free.some(o=>o!==r&&distance(o,p.strays)<distance(r,p.strays)-1))continue;
   if(api.home(r,p))return {kind:'goats',site:p.id,coaxed:0};
  }
 },
 step(s,r,job,dt,api){
  const p=api.site(job.site),g=p?.strays;
  if(!g||p.removal)return false;
  r.action='service';
  if(!job.leading){
   const spot=distance(r,g)<1.6?{x:r.x,z:r.z}:api.near(r,g);
   if(!spot)return false;
   if(!api.go(s,r,spot))return r.action!=='blocked';
   if(distance(r,g)>=2.2)return true;
   job.coaxed+=dt*api.practise(r,'animals',dt);
   r.work+=dt;
   if(job.coaxed<COAX)return true;
   job.leading=true;g.led=r.id;
  }
  const door=api.home(r,p);
  if(!door)return false;
  if(!api.go(s,r,door))return r.action!=='blocked';
  if(distance(r,g)>1.6)return true;
  delete p.strays;
  const lost=g.beds?` ${g.beds===1?'One bed has':g.beds+' beds have'} to be planted again.`:'';
  api.say(`${r.name} walked the goats home to ${api.label(p)}.${g.eaten>=.1?` They ate about ${g.eaten.toFixed(1)} kg of ${cropsText(g)}.`:' They had not found anything to eat.'}${lost}`);
  return false;
 },
 plan:(s,job)=>({why:'The goats are out and heading for the beds.',next:job.leading?'Walk them back and latch the gate.':'Rattle the feed bucket until they follow me home.'}),
 label:()=>'Bring the goats home',
};
export const strayText=p=>{
 const g=p.strays;
 if(!g)return '';
 return `The goats are out. ${g.why}. ${g.led?'Someone is walking them home.':g.browsing?`They are eating ${cropsText(g)||'the beds'}.`:'They are looking for something to eat.'}`;
};
export function validGoats(s,defs){
 return s.projects.every(p=>{
  if(p.latch!==undefined&&![true,'wanted'].includes(p.latch)||p.hungry!==undefined&&!(p.hungry>=0)||p.gateOpen!==undefined&&typeof p.gateOpen!=='string')return false;
  const g=p.strays;
  if([p.latch,p.hungry,p.gateOpen,g].some(v=>v!==undefined)&&!isGoatPen(defs[p.key],p))return false;
  return g===undefined||!!g&&['hungry','gate'].includes(g.cause)&&typeof g.why==='string'&&[g.x,g.z,g.eaten,g.since].every(Number.isFinite)&&g.eaten>=0&&g.since<=s.time&&
   (g.crops===undefined||Array.isArray(g.crops)&&g.crops.every(id=>Object.hasOwn(CROPS,id)))&&(g.beds===undefined||Number.isInteger(g.beds)&&g.beds>0);
 });
}
