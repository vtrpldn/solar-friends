// What toilets hold, what goes in and when somebody empties them. Sources: docs/sanitation.md.
// The camp latrine is a portable toilet with one sealed tank per five people: everything goes in it.
// Built toilets are dry and lead urine to a soakaway, so the container only takes faeces and cover.
export const CAMP_TANK_L=21;
export const URINE_L=.3, FAECES_L=.2, DRY_VISIT_L=.4;
// Free space that keeps a toilet open for either use.
export const TOILET_ROOM=.5;
const CONTAINER_L={home:50,toilet:50,eco_toilet:400};
export const isToilet=kind=>kind==='home'||kind==='eco_toilet';
export const toiletCapacity=(kind,key)=>CONTAINER_L[key==='toilet'?'toilet':kind];

// A finished sewage pipe to working treatment takes urine too. Otherwise it soaks away.
const piped=(sys,node)=>sys.links.some(l=>l.kind==='sewage'&&l.from===node.id&&l.enabled&&l.work>=l.required&&
  sys.nodes[l.to]?.enabled&&sys.nodes[l.to].capacity[3]-sys.nodes[l.to].water[3]>=URINE_L);
export function toiletWaste(sys,node,kind){
  if(node.kind==='camp')return kind==='bowels'?FAECES_L:URINE_L;
  return kind==='bowels'?DRY_VISIT_L:piped(sys,node)?URINE_L:0;
}
export const toiletSpace=node=>node.capacity[3]-node.water[3];
export const toiletOpen=node=>toiletSpace(node)>=TOILET_ROOM;

// Routine emptying waits until a tank is four fifths full.
export const SERVICE_AT=.8;
const TANKS=[2,3];
const share=(n,i)=>n.capacity[i]>0?n.water[i]/n.capacity[i]:0;
export const needsEmptying=n=>TANKS.some(i=>share(n,i)>=SERVICE_AT);
// A visit takes every tank at least half full, or whatever there is when someone asks early.
export function tanksToEmpty(n){
  const full=TANKS.filter(i=>share(n,i)>=.5);
  return full.length?full:TANKS.filter(i=>n.water[i]>0);
}
// Resident-seconds: opening a covered pit, cleaning up, and carrying it out a bucket at a time.
export const emptyingWork=n=>30+.75*tanksToEmpty(n).reduce((litres,i)=>litres+n.water[i],0);
export function emptyTanks(n){
  let litres=0;
  for(const i of tanksToEmpty(n)){litres+=n.water[i];n.water[i]=0;}
  return litres;
}

// Game assumptions for on-site containment, not engineering design guidance.
// Age the deposited volume, not the pit: a late deposit cannot vanish when
// the first one matures. Settled waste stays recorded outside active capacity.
const REST_DAYS=90;
export function settlePits(s,now){
 for(const pit of Object.values(s.disposal||{})){
   pit.loads??=pit.litres?[{at:pit.since,litres:pit.litres}]:[];
   while(pit.loads.length&&now>=pit.loads[0].at+REST_DAYS*3200){
     const {litres}=pit.loads.shift();
     pit.settled=(pit.settled||0)+litres;
     pit.litres=Math.max(0,pit.litres-litres);
   }
   if(!pit.loads.length)pit.litres=0;
   pit.since=pit.loads[0]?.at??now;
 }
}
export const serviceVolume=node=>tanksToEmpty(node).reduce((sum,i)=>sum+node.water[i],0);
export function depositWaste(s,node,point){
 const pits=s.disposal??={};
 const pit=pits[node.id]??={x:point.x,z:point.z,litres:0,capacity:Math.max(1500,4*(node.capacity[2]+node.capacity[3])),since:s.time};
 settlePits(s,s.time);
 if(serviceVolume(node)>pit.capacity-pit.litres)return 0;
 const amount=emptyTanks(node);
 if(!amount)return 0;
 // Combine one day's visits and let the newest delivery set its closing time.
 let load=pit.loads.at(-1);
 if(!load||Math.floor(load.at/3200)!==Math.floor(s.time/3200)){
   load={at:s.time,litres:0};
   pit.loads.push(load);
 }
 load.at=s.time;load.litres+=amount;
 pit.since=pit.loads[0].at;pit.litres+=amount;
 pit.transfers=(pit.transfers||0)+1;
 pit.lastTransfer={from:node.id,time:s.time,litres:amount};
 return amount;
}
