// Portable kits are inventory, independent of the build catalogue.
// Each location is the walkable doorstep. The model stands behind it.
import {campPoint,CAMP_LOADS} from './camp.js';
export function campKit(count){
  const tents=Math.ceil(count/2.5),toilets=Math.ceil(count/5);
  const kit=Array.from({length:tents},(_,i)=>({
    id:i%2?'tent-b':'tent-a',name:'Sleeping tent '+(i+1),car:i%2,beds:i%2?2:3,
  }));
  for(let i=0;i<toilets;i++)kit.push({id:'latrine',name:'Screened latrine '+(i+1),car:i%2});
  return kit.concat(CAMP_LOADS.slice(2).map(load=>({...load,name:load.name.replace(/^the /,'')})));
}
export function gearCells(item,site=item.site){
  if(!site)return [];
  const cells=[];
  const half=item.beds?1:item.id==='line'?2:0;
  for(let x=-half;x<=half;x++)for(let z=1;z<=(item.beds?2:1);z++)cells.push(campPoint(site,x,-z));
  return cells;
}
export function gearRect(item,site){
  const cells=[...gearCells(item,site),site];
  const xs=cells.map(p=>p.x),zs=cells.map(p=>p.z);
  const x=Math.min(...xs),z=Math.min(...zs);
  return {x,z,w:Math.max(...xs)-x+1,d:Math.max(...zs)-z+1};
}
export const campLoads=s=>s.gear||CAMP_LOADS;
export function pitched(s,item){
  return !!item?.site&&!item.packed&&(!s.unpack||s.unpack.delivered.includes(s.gear.indexOf(item))||!!item.dismantle);
}
export function serviceAt(s,id){
  return s.gear?.find(g=>g.id===id&&!g.dismantle&&pitched(s,g))?.site;
}
export function openLatrine(s,g){
  return g.id==='latrine'&&!g.dismantle&&pitched(s,g);
}
export function servicing(s,index){
  return !!s.operations?.some(op=>!op.done&&op.water?.service&&op.latrine===index&&
    s.people.some(r=>r.operation===op.id&&!r.needTask&&!r.tentPhase));
}
export function gearBusy(s,index){
  return s.people.some(p=>p.needTask?.latrine===index||p.tentPhase&&p.restTent===index)||servicing(s,index);
}
export function tentAt(s,i){
  const sleeper=s.people[i];
  if(sleeper?.tentPhase&&sleeper.restTent!=null)return s.gear?.[sleeper.restTent]?.site;
  if(!s.gear)return;
  const waiting=s.people.filter(p=>p.home==null);
  let index=waiting.indexOf(s.people[i]);
  if(index<0)index=i;
  for(const g of s.gear)if(g.beds&&!g.dismantle&&pitched(s,g)){
    if(index<g.beds&&hasBed(s,g))return g.site;
    index-=g.beds;
  }
  return s.gear.find(g=>hasBed(s,g))?.site;
}
function hasBed(s,g){
  if(!g.beds||g.dismantle||!pitched(s,g))return false;
  const index=s.gear.indexOf(g);
  return s.people.filter(p=>p.tentPhase&&p.restTent===index).length<g.beds;
}
export function validKit(s,min,max){
  if(s.gear===undefined)return true;
  const expected=campKit(s.foundingCount);
  return Array.isArray(s.gear)&&s.gear.length===expected.length&&s.gear.every((item,i)=>{
    if(!item||['id','name','beds','car'].some(k=>item[k]!==expected[i][k]))return false;
    const c=item.site;
    for(const key of ['packed','stored','dismantle'])if(item[key]!==undefined&&item[key]!==true)return false;
    if(item.destination&&(!item.dismantle||!item.nextPad))return false;
    for(const site of [c,item.destination])if(site!==undefined&&(!site||
      ![site.x,site.z].every(v=>Number.isInteger(v)&&v>=min&&v<=max)||![0,1,2,3].includes(site.rotation)))return false;
    for(const pad of [item.pad,item.nextPad])if(pad&&!['left','right','top','bottom','height'].every(k=>Number.isFinite(pad[k])))return false;
    return c?!!s.camp&&!item.packed:!item.dismantle&&(item.packed||s.stage==='arrival'||!!s.unpack&&!s.unpack.delivered.includes(i));
  });
}
