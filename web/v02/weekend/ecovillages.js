import {createWeekend,createSandbox,chooseCamp,PROJECTS,footprint,requiredLoads,assignHome} from './simulation.js';
import {BIOMES,DEFAULT_SETTINGS,applySettings,registerWorld} from './world-settings.js';
import {foundationPad,elevationAt} from './elevation.js';
import {riverCenter,riverWidth} from './river-layout.js';
import {autoConnectUtilities} from './auto-utilities.js';
import {CROPS,ensureCultivation,finishFarmJob,farmJobSpec} from './cultivation.js';
import {DAY} from './weather.js';
import {foodPolicy} from './food-policy.js';
import {furnishStores} from './stores.js';
import {upkeep} from './asset-upkeep.js';

// Coordinates are offsets from the shared stores. The house fronts face
// the common space. Leave two cells between independent foundations.
export const ECOVILLAGES = [
  {id:'ipe',paving:'cobble',fields:[0, 0, 0, 0, 0],angle:26,lanes:[-5, 5],rows:[0, 8],name:'Praça do Ipê',seed:3,biome:'mata-atlantica',
   flowering:{species:'ipe_amarelo',sites:[[-7,-1],[10,2]]},
   description:'Verandas face a lantern-lit square with a community hall and a picnic table.',
   sites:[['home-veranda',-9,-9],['home-gable',0,-10],['home-ochre',6,-6,3],
    ['community-hall',-12,1,1],['square',-4,2],['picnic-table',3,2],['streetlight',-3,-3],['streetlight',4,-2],['fire-circle',2,6]]},
  {id:'sol',paving:'flagstone',fields:[8, 4, 0, 12, 12],angle:-18,lanes:[-11, 3],rows:[0, 10],name:'Vila Girassol',seed:7,biome:'cerrado',
   flowering:{species:'ipe_amarelo',sites:[[-13,6],[3,11]]},
   description:'A long gallery of solar homes overlooks a volleyball court and an exercise garden.',
   sites:[['home-blue-gallery',-11,-9],['home-paired',-4,-9],['home-lane',5,-9],
    ['volleyball-court',-9,2],['exercise-garden',6,1],['garden-bench',3,4],['streetlight',-4,-2,1],['streetlight',5,-2]]},
  {id:'livros',paving:'brick',fields:[0, 5, 10, 4, 10],angle:14,lanes:[-6, 3],rows:[-1, 9],name:'Bosque das Letras',seed:12,biome:'mata-atlantica',
   flowering:{species:'quaresmeira',sites:[[-1,-6],[-8,8]]},
   description:'A woodland school with a reading room, open-air classes and cottages among fruit trees.',
   sites:[['home-cottage',-11,-8],['home-shared',5,2,3],['reading-room',-4,-10],['outdoor-classroom',5,-8,3],
    ['orchard',-11,2],['grove',-4,4],['garden-bench',2,-3],['hammock',-5,-2],['streetlight',1,2]]},
  {id:'barro',paving:'brick',fields:[6, 0, 6, 0, 6],angle:-30,lanes:[-5, 5],rows:[0, 9],name:'Pátio de Barro',seed:16,biome:'caatinga',
   flowering:{species:'catingueira',sites:[[-7,-1],[3,11]]},
   description:'An adobe courtyard with a makers’ workshop, cloth drying lines and a shaded communal table.',
   sites:[['adobe-veranda',-11,-9,1],['adobe-gable',-11,0,1],['home-courtyard',-2,-10],
    ['workshop',6,-7,3],['table-canopy',-4,2],['picnic-table',1,3],['clothesline',-4,-3],
    ['tool-rack',6,1],['fire-circle',-9,7],['streetlight',4,7]]},
  {id:'pomar',paving:'flagstone',fields:[0, 0, 0, 16, 16],angle:8,lanes:[-7, 3],rows:[0, 10],name:'Pomar da Serra',seed:11,biome:'cerrado',
   flowering:{species:'ipe_rosa',sites:[[-10,-2],[8,8]]},
   description:'A farmhouse and longhouse between pequi orchards, coffee rows and banana groves.',
   sites:[['home-ranch',-11,-10],['home-longhouse',4,-8,1],
    ['orchard',-11,1],['coffee',-4,3],['grove',6,3],['orchard',-1,-9],
    ['hammock',-6,-3],['picnic-table',-3,-2],['streetlight',3,1]]},
];

// All five layouts include a southern belt of fields. Beyond 22% the
// high-water buffer would cross a greenhouse foundation at Pátio de Barro.
export const VILLAGE_MAX_REACH=22;
export const VILLAGE_ORIGIN={x:40,z:22};
export function ecovillageSettings(v,coast,oceanReach){
  return {...DEFAULT_SETTINGS,coast,oceanReach:Math.min(VILLAGE_MAX_REACH,oceanReach),
    biome:v.biome,landscape:'gentle',water:'abundant',town:'nearby'};
}
export function createEcovillage(v,mode='story',coast=DEFAULT_SETTINGS.coast,oceanReach=DEFAULT_SETTINGS.oceanReach){
  const settings=ecovillageSettings(v,coast,oceanReach);
  registerWorld(v.seed,settings);
  const s=mode==='sandbox'?createSandbox(v.seed):createWeekend(v.seed);
  if(mode==='story')chooseCamp(s,'entrance');
  applySettings(s,settings);
  delete s.opening;
  s.rainSeen=s.rainResolved=true;
  s.stock={...VILLAGE_ORIGIN};
  const add=(key,dx,dz,rotation=0)=>{
    const x=s.stock.x+dx,z=s.stock.z+dz;
    const p={id:s.nextId++,key,x,z,rotation,work:PROJECTS[key].work,delivered:requiredLoads(key)};
    const [w,d]=footprint(p);
    // Pave the main walk through the commons. Leave the field lanes as earth.
    if(key==='road' && dz===v.rows[0])p.roadFinish=v.paving;
    if(PROJECTS[key].natural)p.natural=true;
    else if(key!=='road'){
      const pad=foundationPad(x,z,w,d,s.elevationSeed,s.terrainPads);
      if(!pad)throw Error(v.name+' incompatible pad '+[key,x,z]);
      s.terrainPads.push(pad);
    }
    s.projects.push(p);
    return p;
  };
  for(const site of v.sites)add(...site);
  for(const site of [
    ['kitchen',-5,-17],['kitchen',3,-17],['warehouse',-12,-17],
    ['eco_toilet',12,-5],['wash-station',12,0],['biodigester',12,4],['wetland',13,11],
    ['well',29,-20],['well',35,11],['well',12,-10],['well',-10,16],['well',9,18],['well',-17,-8],['well',-17,4],['wetland',-17,11],['banana_treatment',-17,-2],
    ['solar_farm',-17,-16],['solar_farm',12,-16],['compost',6,11],['compost',-10,11],
    ['solar_farm',-4,11],['solar_farm',2,16],
  ])add(...site);
  for(let i=0;i<8;i++)add('supply-6',-11+i*3,-20);
  for(const z of [11,22,33]){
    // Face the maintenance door inland at the outer edge of pump reach.
    const wz=(z+.5-32)*2;
    const x=Math.floor((riverCenter(wz,v.seed)+riverWidth(wz,v.seed)+4.9)/2+31.5);
    add('water-pump',x-s.stock.x,z-s.stock.z,1);
  }
  const beds=[];
  for(let i=0;i<24;i++){
    // The east and south fields follow a different contour in each valley.
    const edge=i<12?Math.floor(i/4):Math.floor((i-12)/6);
    const shift=v.fields[edge+(i<12?0:3)];
    const dx=(i<12?19+(i%4)*6:-17+(i%6)*6)+shift;
    const dz=i<12?-14+Math.floor(i/4)*8:22+Math.floor((i-12)/6)*8;
    const farm=add(i%3===0?'garden':'greenhouse',dx,dz);
    beds.push(...ensureCultivation(s,farm).beds.map(b=>({farm,b})));
  }
  // Walks frame the commons and lead to the kitchens and the gardens.
  const occupied=(x,z)=>s.projects.some(p=>{
    const [w,d]=footprint(p);
    return p.x<=x&&x<p.x+w&&p.z<=z&&z<p.z+d;
  });
  function place(key,x,z){
    if((x||z)&&!occupied(s.stock.x+x,s.stock.z+z))add(key,x,z);
  }
  for(const z of v.rows)for(let x=-14;x<=17;x++)place('road',x,z);
  for(const x of v.lanes)for(let z=-11;z<=v.rows[1];z++)place('road',x,z);
  // Keep a pair of flowering landmarks on separate walks. The remaining
  // planting positions use the local green canopy.
  const native=BIOMES[v.biome].trees.filter(id=>PROJECTS['wild-'+id]);
  for(const [i,[x,z]] of [
    [-13,-9],[-13,-6],[-12,-3],[-10,-2],[-7,-1],[-4,-1],[3,-1],[7,-1],[10,-2],
    [10,2],[11,6],[8,8],[1,7],[-5,7],[-8,8],[-13,6],[-12,8],[-12,10],
    [-14,12],[-11,14],[-8,14],[-6,12],[1,12],[3,11],[6,15],[11,13],[17,7],
    [16,-7],[17,-6],[17,-2],[-1,-6],[2,-4],[-6,-6],[-7,4],
  ].entries()){
    const flowering=v.flowering.sites.some(([dx,dz])=>x===dx&&z===dz);
    const species=flowering?v.flowering.species:native[i%native.length];
    place('wild-'+species,x,z);
  }
  // Spread the planting dates across a crop cycle, so there is a small
  // harvest every day instead of a single glut followed by empty stores.
  beds.forEach(({farm,b},i)=>{
    const spec=farmJobSpec(b,'plant');
    finishFarmJob(s,farm,{...spec,farm:{bed:b.id,action:'plant'}});
    if(mode==='sandbox')return;
    const crop=CROPS[b.crop];
    b.growth=1-((i*17)%beds.length)/beds.length;
    b.elapsed=b.growth*crop.days*DAY;
    b.grownBiomassKg=b.growth*b.w*b.d*(crop.yieldKg+crop.residue);
    b.standingBiomassKg=b.grownBiomassKg+b.sownSeedKg;
    if(b.growth===1){b.stage='harvestable';b.ripeAt=s.time;}
  });
  const homes=s.projects.filter(p=>PROJECTS[p.key].kind==='home');
  const rooms=homes.flatMap(p=>{p.solarUpgrade=true;return Array(PROJECTS[p.key].beds||2).fill(p.id);});
  for(const p of s.projects){
    if(p.key==='kitchen')p.coldStorage=true;
    if(p.key==='orchard')p.orchardEstablished=true;
  }
  s.people.forEach((person,i)=>{
    Object.assign(person,{x:s.stock.x+i-2,z:s.stock.z+1});
    if(assignHome(s,person.id,rooms[i]))throw Error(v.name+' needs another home');
    if(mode==='story')person.outsideJobEnabled=i===1||i===3;
  });
  if(mode==='story'){
    Object.assign(s.materials,{greens_seed:160,greens:24,food:15,meals:24,compost:40,repair_supplies:12});
    s.emergencyFood=false;
    foodPolicy(s).freshDays=2;
    upkeep(s).restockBudget=100;
  }
  furnishStores(s,PROJECTS);
  const sys=autoConnectUtilities(s,PROJECTS);
  sys.grid.enabled=false;
  for(const n of Object.values(sys.nodes)){
    if(n.kind==='river')continue;
    sys.account.waterReceived+=n.capacity[0]-n.water[0];
    n.water[0]=n.capacity[0];
    n.charge=n.battery;
    n.power=1;
  }
  const x=16,z=-20,y=elevationAt(x,z,s.elevationSeed,s.terrainPads);
  s.view={speed:1,paused:true,target:[x,y,z],position:[x+v.angle,y+38,z+38],zoom:.74};
  s.log=[v.name+' · Five friends are at home. The village runs on its own solar grid.'];
  return s;
}
