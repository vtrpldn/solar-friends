// Shows the second trio of hens or pair of goats in a full pen.
// Extra animals are copies of the modelled ones, so they share geometry.
import {headCount,HERD_SIZE} from './animal-care.js';

function twin(source){
  const {root,rig}=source,copy=root.clone(true);
  // clone() keeps the hierarchy but not the joint references.
  const from=[],to=[];
  root.traverse(o=>from.push(o));
  copy.traverse(o=>to.push(o));
  const joint=o=>to[from.indexOf(o)];
  copy.animalRig={...rig,head:joint(rig.head),tail:joint(rig.tail),legs:rig.legs.map(joint)};
  root.parent.add(copy);
  return {...source,root:copy,rig:copy.animalRig};
}
export function showHerd(entry,p,kind){
  const animals=entry.animals,wanted=headCount(p,kind),base=HERD_SIZE[kind];
  if(animals.length===wanted||animals.length<base)return;
  const run=animals.pen?.run;
  if(!run)return;
  while(animals.length>wanted){
    const {root}=animals.pop();
    root.removeFromParent();
  }
  for(let i=0;animals.length<wanted;i++)animals.push(twin(animals[i]));
  // Lanes run between the troughs, evenly spread within the original width.
  const spacing=run.spacing*(wanted>base?(kind==='coop'?.5:.45):1);
  animals.forEach((a,i)=>{a.rig.lane=run.middle+spacing*(i-(wanted-1)/2);});
}
