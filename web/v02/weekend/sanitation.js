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
