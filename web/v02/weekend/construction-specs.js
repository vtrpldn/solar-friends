import {assemblyHours,shell,masonryHours,wallArea as netWallArea} from '../library/physical-calibration.js';
// Authored calibration scaffold. Units are the existing catalog packs/pieces;
// these coefficients are gameplay estimates, not SINAPI measurements.
export const CONSTRUCTION_LABOR_VERSION=2;
const groups=[
 {id:'groundwork',name:'Groundwork',materials:['earth','stone'],hours:.12},
 {id:'structure',name:'Structure',materials:['wood','bamboo','planks'],hours:.15},
 {id:'framing',name:'Prepared framing',materials:['frames'],hours:.6},
 {id:'enclosure',name:'Walls and roof',materials:['walls','tiles','roofing','covering','tarp'],hours:.25},
 {id:'connections',name:'Fasteners and utilities',materials:['hardware','plumbing','electrical'],hours:.3},
 {id:'equipment',name:'Equipment installation',materials:['tank','pumps','sanitation','panels','batteries'],hours:1},
];
const specifiedKinds=new Set(['home','shed','kitchen','warehouse','road','bridge']);
export function applyConstructionSpecs(projects){
 for(const [key,d]of Object.entries(projects)){
  // First-camp assembly recipes already have explicit labor; preserve them.
  if(!specifiedKinds.has(d.kind)||['shelter'].includes(key))continue;
  const phases=[],assigned=new Set();
  if(d.kind==='home'&&!d.materials.walls&&d.materials.earth){assigned.add('earth');phases.push({name:'Earth wall preparation',materials:{earth:d.materials.earth},hours:d.materials.earth*.12});}
  for(const g of groups){const materials=Object.fromEntries(g.materials.filter(id=>d.materials[id]&&!assigned.has(id)).map(id=>{assigned.add(id);return [id,d.materials[id]];}));
   if(Object.keys(materials).length)phases.push({name:g.name,materials,hours:Object.values(materials).reduce((n,q)=>n+q,0)*g.hours});
  }
  const other=Object.fromEntries(Object.entries(d.materials).filter(([id])=>!assigned.has(id)));
  if(Object.keys(other).length)phases.push({name:'Other supplies',materials:other,hours:Object.values(other).reduce((n,q)=>n+q,0)*.15});
  const setup=d.kind==='road'?.1:d.kind==='home'?3:1;
  phases.unshift({name:'Setting out and assembly preparation',materials:{},hours:setup});
  const hours=Math.round(phases.reduce((n,p)=>n+p.hours,0)*100)/100;
  d.construction={version:1,basis:'Authored pack-based estimate',phases,hours,legacyWork:d.work};
  d.work=hours*60/.45;
  d.construction.packWork=d.work;
  if(['home','kitchen','warehouse','shed'].includes(d.kind)){
   // Economic dimensions are explicit: one cell is two meters, independently
   // of stylized roof overhangs. These are simple shells, not turnkey homes.
   const [w,z]=d.size,area=w*z*4,wallArea=d.kind==='shed'?0:netWallArea(d.size),roofArea=area*shell.roofFactor;
   d.legacyMaterials={...d.materials};
   const earthWall=d.kind==='home'&&!d.materials.walls&&!!d.materials.earth;
   const bill={...d.materials};
   bill.stone=Math.max(bill.stone||0,Math.ceil(area*shell.baseStoneKg/20));
   bill.earth=Math.max(bill.earth||0,Math.ceil(area*shell.baseEarthKg/20+(earthWall?wallArea*shell.walls.adobe_bricks[0]*shell.walls.adobe_bricks[1]/20:0)));
   if(wallArea&&!earthWall)bill.walls=Math.max(bill.walls||0,Math.ceil(wallArea*shell.standardWallKg/18));
   bill.wood=Math.max(bill.wood||0,Math.ceil(roofArea*.02/.012));
   if(bill.tiles)bill.tiles=Math.max(bill.tiles,Math.ceil(roofArea*shell.tileKg/12));
   else bill.roofing=Math.max(bill.roofing||0,Math.ceil(roofArea/2));
   d.materials=bill;
   const used=new Set(),phase=(name,ids,hours)=>({name,materials:Object.fromEntries(ids.filter(id=>bill[id]&&!used.has(id)).map(id=>{used.add(id);return [id,bill[id]];})),hours});
   const phases=[phase('Foundation and level floor',['stone','earth'],area*1.5),phase(earthWall?'Earth wall preparation and assembly':'Wall assembly',['walls'],wallArea*(earthWall?shell.wallHours.adobe_bricks:masonryHours)),phase('Roof structure and weather covering',['wood','bamboo','tiles','roofing','covering'],roofArea*1.1)];
   phases.push(phase('Openings and basic fit-out',Object.keys(bill),area));
   const total=Math.round(phases.reduce((sum,p)=>sum+p.hours,0)*100)/100;
   Object.assign(d.construction,{version:2,basis:'Area-based simple shell; engineering quantities and referenced wall labor',area,wallArea,roofArea,phases,hours:total});
   d.work=total*60/.45;
  }
 }
}
export function migrateConstructionLabor(s,projects){
 if(s.constructionLaborVersion===CONSTRUCTION_LABOR_VERSION){
  // The visual footprint calibration changed some version-two shell estimates.
  // An installed service node records completed construction; preserve that
  // completion when its captured paid bill predates the new catalog.
  for(const p of s.projects){const d=projects[p.key],node=s.infrastructure?.nodes?.[p.id];
   if(!d) return false;
   const oldBill=!p.localDesign&&p.billOfMaterials&&Object.keys({...p.billOfMaterials,...d.materials}).some(id=>(p.billOfMaterials[id]||0)!==(d.materials[id]||0));
   if(d.construction?.version===2&&oldBill&&node?.kind===d.kind&&Number.isFinite(p.work)&&p.work>0&&p.work<d.work)p.work=d.work;
  }
  return true;
 }
 if(s.constructionLaborVersion!==undefined&&s.constructionLaborVersion!==1)return false;
 const oldWork=(p,d)=>{
  if(s.constructionLaborVersion!==1)return d.construction?.legacyWork??d.work;
  if(!d.construction||!p.billOfMaterials)return d.construction?.packWork??d.work;
  // The parallel model overhaul changed default bills. Version-one labor was
  // calculated from the bill actually reserved, not today's catalog quantities.
  const setup=d.kind==='road'?.1:d.kind==='home'?3:1;
  const hours=setup+Object.entries(p.billOfMaterials).reduce((sum,[id,n])=>sum+n*(groups.find(g=>g.materials.includes(id))?.hours??.15),0);
  return Math.round(hours*100)/100*60/.45;
 };
 for(const p of s.projects){const d=projects[p.key];if(!d)return false;
  const old=oldWork(p,d);
  if(!Number.isFinite(p.work)||p.work<0||p.work>old)return false;
 }
 for(const p of s.projects){const d=projects[p.key],old=oldWork(p,d);
  p.work=p.work===old?d.work:p.work/old*d.work;
  if(p.removal){const ratio=p.removal.work/p.removal.required;p.removal.required=Math.max(30,d.work*(p.removal.mode==='move'?.2:p.removal.mode==='salvage'?.3:.1));p.removal.work=ratio*p.removal.required;}
 }
 s.constructionLaborVersion=CONSTRUCTION_LABOR_VERSION;
 return true;
}
export function constructionSpecText(d,bill){
 if(!d.construction)return '';
 if(bill&&d.kind==='home')return 'Assembly estimate · '+assemblyHours(d,bill).toFixed(1)+' person-hours for this design before hauling, breaks and skill adjustments. See Resources → Sources & methods.';
 return `Assembly estimate: ${d.construction.hours.toFixed(1)} person-hours before hauling, breaks, skills and crew coordination. ${d.construction.phases.map(p=>`${p.name}: ${p.hours.toFixed(1)} h`).join('; ')}. ${d.construction.area?`${d.construction.area} m² basic shell; excludes decorative finishes. Conventional masonry uses a SINAPI labour reference. Other quantities and assembly rates are estimates.`:"Game estimates."}`;
}
