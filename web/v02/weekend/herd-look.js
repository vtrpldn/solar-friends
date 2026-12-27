// Shows who lives in a pen: the second trio of hens or pair of goats, chicks and
// kids beside their mother, and the same young animals as they grow up.
// Extra animals are copies of one model, so they share geometry.
import {headCount,raisingStage,HERD_SIZE,RAISING} from './animal-care.js';
import {chick,kid} from '../library/livestock.js';
import {paintVillageModel} from './painted-village.js';

function twin(source,parent=source.root.parent){
  const {root}=source,rig=root.animalRig||source.rig,copy=root.clone(true);
  // clone() keeps the hierarchy but not the joint references.
  const from=[],to=[];
  root.traverse(o=>from.push(o));
  copy.traverse(o=>to.push(o));
  const joint=o=>to[from.indexOf(o)];
  copy.animalRig={...rig,body:joint(rig.body),head:joint(rig.head),tail:joint(rig.tail),legs:rig.legs.map(joint)};
  parent.add(copy);
  return {root:copy,rig:copy.animalRig,x:0,y:source.y||0,z:0,yaw:source.yaw||0};
}
// Six or seven of the eight eggs hatch. Twins are usual for goats.
const LITTER={
  coop:{build:chick,count:6,lead:1,distance:.42,from:1,to:2},
  goat_pasture:{build:kid,count:2,lead:0,distance:.82,from:.9,to:1.2},
};
const HALF_GROWN={coop:.6,goat_pasture:.62};
function leaveNest(entry){
  if(!entry.litter)return;
  const geometries=new Set();
  for(const {root} of entry.litter){
    root.traverse(o=>{if(o.isMesh)geometries.add(o.geometry);});
    root.removeFromParent();
    entry.animals.splice(entry.animals.findIndex(a=>a.root===root),1);
  }
  for(const g of geometries)g.dispose();
  delete entry.litter;
}
function hatch(entry,kind){
  const {build,count,lead,distance}=LITTER[kind],parent=entry.animals[0].root.parent;
  const model=paintVillageModel(build());
  entry.litter=Array.from({length:count},(_,i)=>twin({root:model},parent));
  for(const [i,a] of entry.litter.entries()){
    // Spread along both sides of the mother, from beside her shoulder to behind her.
    const angle=(i%2?-1:1)*(1.2+.68*Math.floor(i/2));
    a.follow={lead,distance,angle,delay:.4+.1*(i%2)+.02*i};
    entry.animals.push(a);
  }
}
export function showHerd(entry,p,kind){
  const {animals}=entry,base=HERD_SIZE[kind],run=animals.pen?.run;
  if(!run||animals.length<base)return;
  const stage=raisingStage(p,kind),{growing,nursing}=RAISING[kind];
  const age=stage?growing-p.animalCare.brood.left:0;
  // Once weaned, the young walk and feed among the adults.
  const wanted=stage==='growing'?base*2:headCount(p,kind),key=wanted+stage;
  if(entry.herdKey!==key){
    entry.herdKey=key;
    leaveNest(entry);
    while(animals.length>wanted)animals.pop().root.removeFromParent();
    for(let i=0;animals.length<wanted;i++)animals.push(twin(animals[i]));
    // Lanes run between the troughs, evenly spread within the original width.
    const spacing=run.spacing*(wanted>base?(kind==='coop'?.5:.45):1);
    animals.forEach((a,i)=>{a.rig.lane=run.middle+spacing*(i-(wanted-1)/2);});
    if(stage==='nursing')hatch(entry,kind);
  }
  const grown=stage==='growing'?HALF_GROWN[kind]+(1-HALF_GROWN[kind])*Math.min(1,(age-nursing)/(growing-nursing)):1;
  for(let i=base;i<wanted;i++)animals[i].root.scale.setScalar(grown);
  if(entry.litter){
    const {from,to}=LITTER[kind],size=from+(to-from)*Math.min(1,Math.max(0,age/nursing));
    for(const {root} of entry.litter)root.scale.setScalar(size);
  }
}
