import {createWeekend,createSandbox,chooseCamp,PROJECTS,footprint,requiredLoads,assignHome} from './simulation.js';
import {DEFAULT_SETTINGS,applySettings,registerWorld} from './world-settings.js';
import {foundationPad,elevationAt} from './elevation.js';
import {riverCenter,riverWidth,riverBankAt} from './river-layout.js';
import {autoConnectUtilities} from './auto-utilities.js';
import {CROPS,ensureCultivation,finishFarmJob,farmJobSpec} from './cultivation.js';
import {DAY} from './weather.js';
import {foodPolicy} from './food-policy.js';
import {ensureFoodStorage} from './food-storage.js';
import {furnishStores} from './stores.js';
import {upkeep} from './asset-upkeep.js';
import {pierRow,pierSiteError} from './marine.js';
import {standsOnRoad} from './building-access.js';
import {BEACH,coastAt} from './coast-layout.js';

export const ECOVILLAGES=[{
  id:'paraty',name:'Paraty',seed:3,biome:'mata-atlantica',
  description:'Cross the wooden bridge from the fishing quarter to the praça. Follow the lanes uphill to the orchards and gardens.',
}];
export const VILLAGE_ORIGIN={x:27,z:38};
// The southernmost homes leave room for the beach at 32% ocean reach.
export const VILLAGE_MAX_REACH=32;

export function ecovillageSettings(v,coast='ocean',oceanReach=VILLAGE_MAX_REACH){
  return {...DEFAULT_SETTINGS,biome:v.biome,water:'abundant',coast,
    oceanReach:Math.min(oceanReach,VILLAGE_MAX_REACH),forest:76,landscape:'gentle',
    slope:24,town:'nearby',sculpt:[[-56,-38,2,42],[-36,-8,2,31],[-46,12,2,24],[-50,42,2,20]]};
}

// Absolute plot coordinates, with optional quarter turns.
const sites=[
 // Largo da Matriz
 ['community-hall',28,31],['square',29,39],['kitchen',36,37,3],
 ['home-lane',23,32],['home-blue-gallery',18,33],['home-studio',15,33],
 ['home-ochre',20,39,1],['home-blue-gallery',20,44,1],
 ['music-gazebo',29,45,1],['domino-pavilion',37,45,3],
 ['home-gable',14,42,3],['painting-garden',15,38,3],
 // Rua dos artesãos
 ['workshop',21,27,1],['warehouse',20,22,1],['home-paired',28,26,2],
 ['home-studio',29,21],['home-lane',32,20],['home-studio',35,21],
 ['reading-room',37,26,3],['outdoor-classroom',42,27,2],
 ['home-courtyard',36,31],['home-garden',43,33,3],
 // Enclosed garden and seafront
 ['home-blue-gallery',43,38,1],['home-lane',49,39,3],
 ['home-garden',45,44],['grove',49,33],['quintal',55,36,3],
 // Fishing families on the opposite bank
 ['home-studio',1,32],['home-ochre',-4,31],['workshop',-7,38,1],
 ['home-blue-gallery',0,39,3],['home-garden',-2,45,2],
 ['grove',-10,32],['home-studio',-8,44],['orchard',-9,25],
 // Upper lane
 ['home-ochre',25,13,1],['home-garden',24,9],['home-blue-gallery',32,12,3],
 ['home-lane',33,6,3],['home-studio',28,1],['quintal',39,11],['orchard',38,17],
 ['field',18,12,0,[4,6]],['grove',13,9],['well',22,6],['greenhouse',45,17,1],
 ['field',48,24,0,[4,6]],['compost',52,22],['well',54,26],['eco_toilet',41,22],
 ['solar_farm',14,4],['solar_farm',18,3],['biodigester',13,14],['wetland',9,9],
 ['supply-6',17,2],['supply-6',19,2,2],['supply-6',21,2,2],
 ['wash-station',39,24],['clothesline',25,8,2],['clothesline',3,30],
 ['picnic-table',34,41],['table-canopy',34,44],['picnic-table',-2,41,3],
 ['garden-bench',28,42,3],['garden-bench',34,39,2],['garden-bench',14,40,3],
 ['hammock',-6,35],['hammock',54,31,2],['wayfinding-sign',25,38],['farm-gate',31,16],
];

export function createEcovillage(v,mode='story',coast,oceanReach){
  const settings=ecovillageSettings(v,coast,oceanReach);
  registerWorld(v.seed,settings);
  const s=mode==='sandbox'?createSandbox(v.seed):createWeekend(v.seed);
  if(mode==='story')chooseCamp(s,'entrance');
  applySettings(s,settings);
  delete s.opening;
  s.rainSeen=s.rainResolved=true;
  s.stock={...VILLAGE_ORIGIN};
  const add=(key,x,z,rotation=0,fieldSize=[8,8])=>{
    const p={id:s.nextId++,key,x,z,rotation,work:PROJECTS[key].work,delivered:requiredLoads(key)};
    if(key==='field')p.fieldSize=fieldSize;
    const [w,d]=footprint(p);
    if(key==='bridge')p.siteVersion=1;
    if(PROJECTS[key].natural)p.natural=true;
    else if(!['road','bridge','fishing-pier','water-pump','field'].includes(key)&&!standsOnRoad(key)){
      // The town occupies one level coastal terrace. Neighbouring pads
      // must agree in height where tightly spaced houses share an edge.
      const pad=foundationPad(x,z,w,d,s.elevationSeed,s.terrainPads);
      if(!pad)throw Error('pad conflict '+key+' '+x+','+z);
      pad.height=0;
      s.terrainPads.push(pad);
    }
    s.projects.push(p);
    return p;
  };
  add('bridge',6,37);
  for(const t of sites)add(...t);
  // Story has a finite pantry. Stagger market gardens beyond the orchards.
  if(mode==='story'){
    add('field',46,8);
    add('field',39,-1);
    add('field',57,23);
  }
  for(const z of [17,31]){
   const wz=(z+.5-32)*2;
   add('water-pump',Math.floor((riverCenter(wz,v.seed)+riverWidth(wz,v.seed)+4.9)/2+31.5),z,1);
  }
  if(settings.coast==='ocean')for(const x of [32,-5]){
    const z=pierRow(x,v.seed);
    if(!pierSiteError(s,x,z,0))add('fishing-pier',x,z);
  }

  // Paths turn at the supplied waypoints. At crossings, keep the first
  // surface laid. Trees and lamps use only spaces left between buildings.
  const seen=new Set([s.stock.x+','+s.stock.z]);
  for(const p of s.projects){
    const [w,d]=footprint(p);
    for(let x=p.x;x<p.x+w;x++)for(let z=p.z;z<p.z+d;z++)seen.add(x+','+z);
  }
  function dot(key,x,z){
    const cell=x+','+z;
    if(seen.has(cell)||riverBankAt(x,z,1,v.seed)||coastAt(x,z,BEACH,v.seed))return;
    seen.add(cell);
    return add(key,x,z);
  }
  function lane(finish,...points){
    let [x,z]=points[0];
    for(const [a,b] of points.slice(1)){
      if(x!==a&&z!==b)throw Error('Expected an axis-aligned path');
      const dx=Math.sign(a-x),dz=Math.sign(b-z);
      while(true){
        const tile=dot('road',x,z);
        if(tile&&finish)tile.roadFinish=finish;
        if(x===a&&z===b)break;
        x+=dx;
        z+=dz;
      }
    }
  }
  const c='cobble',f='flagstone';
  lane(c,[-9,37],[35,37],[35,43],[33,43],[33,49]);
  lane(c,[25,38],[34,38]);lane(c,[26,31],[26,45],[27,45],[27,48],[36,48]);
  lane(c,[28,38],[28,44],[33,44]);lane(c,[34,38],[34,44]);
  lane(f,[14,37],[14,41],[13,41],[13,47],[19,47],[19,48],[27,48]);
  lane(f,[35,43],[41,43],[41,44],[44,44],[44,47],[50,47]);
  lane(f,[41,42],[41,36],[48,36],[48,43],[46,43]);
  lane(c,[26,32],[26,25],[38,25],[38,26]);lane(c,[25,25],[25,21],[27,21],[27,18],[31,18]);
  lane(f,[35,37],[35,30],[34,30],[34,25]);
  lane(null,[30,19],[30,11],[31,11],[31,7],[32,7],[32,2],[33,2],[33,-3],[32,-3],[32,-7],[31,-7],[31,-12]);
  lane(null,[30,13],[23,13],[23,14],[22,14]);lane(null,[23,14],[23,20],[25,20],[25,21]);
  lane(null,[31,10],[38,10],[38,9],[44,9],[44,15],[46,15],[46,16]);
  lane(null,[38,25],[40,25],[40,24],[46,24],[46,25],[47,25]);
  lane(null,[47,25],[47,31],[48,31],[48,36]);lane(null,[52,39],[53,39]);
  lane(c,[0,37],[0,36],[-3,36],[-3,42],[-4,42],[-4,49]);
  lane(null,[-8,37],[-8,36],[-5,36],[-5,30],[-7,30]);lane(null,[4,37],[4,44],[2,44],[-4,44]);
  for(const [x,z] of [[5,36],[14,36],[25,36],[27,36],[34,36],[35,44],[28,48],[19,46],[-4,38],[-3,47],[42,43],[26,26],[36,25],[30,17],[31,9],[31,1],[33,-7],[47,37]])dot('streetlight',x,z);
  for(const [species,points] of Object.entries({
   ipe_rosa:[[27,40],[5,38],[28,10],[43,45]],
   ipe_amarelo:[[32,45],[19,31],[-5,44],[37,19]],
   quaresmeira:[[36,35],[24,46],[0,30],[29,19],[41,30]],
   jucara:[[15,47],[19,42],[22,49],[28,46],[31,49],[36,47],[40,45],[45,48],[49,47],[13,39],[18,38],[24,31],[27,27],[31,30],[40,36],[48,44],[25,19],[22,11],[4,40],[-2,43],[-1,49],[-9,48],[-8,36],[43,24]],
   pau_brasil:[[19,24],[24,26],[42,32],[46,37],[43,22],[33,19],[33,5],[30,-4],[20,10],[24,18],[5,34],[-10,42]],
   embauba:[[19,26],[22,19],[28,30],[34,31],[47,34],[40,44],[53,43],[55,32],[37,13],[35,3],[28,6],[21,9],[12,43],[19,39],[-6,29],[-1,33]]
  }))for(const [x,z]of points)dot('wild-'+species,x,z);
  lane(f,[-4,48],[-4,50]);lane(f,[33,49],[33,50]);
  lane(null,[22,14],[22,18],[19,18],[19,19],[16,19]);lane(null,[22,13],[22,9],[19,9]);
  lane(null,[47,30],[51,30],[51,31],[54,31],[54,29]);
  for(const [x,z] of [[-12,39],[-10,45],[-9,49],[-5,48],[-1,49],[3,47],[4,46],[15,49],[18,49],[24,50],[26,49],[30,49],[37,49],[40,48],[43,47],[51,46],[54,44],[20,32],[39,30],[40,25],[23,21],[31,12],[27,4],[35,1],[29,-3],[34,-6],[30,-10]])dot('wild-jucara',x,z);
  for(const [x,z] of [[-11,36],[-9,37],[-5,32],[1,30],[-3,46],[18,46],[21,49],[28,47],[38,49],[43,40],[53,37],[55,42],[52,25],[28,14],[21,11],[23,19],[32,4],[30,-6],[34,-10]])dot('wild-pau_brasil',x,z);
  for(const [x,z] of [[-10,38],[19,35],[44,32],[28,3],[51,20]])dot('wild-quaresmeira',x,z);
  for(const [x,z] of [[-3,49],[33,48],[42,46],[20,48],[17,37],[4,37],[35,30],[30,9]])dot('streetlight',x,z);

  const beds=[];
  for(const farm of s.projects.filter(p=>['greenhouse','field'].includes(p.key))){
    for(const b of ensureCultivation(s,farm).beds)beds.push({farm,b});
  }
  // A staggered first harvest leaves time to prepare and replant each
  // bed. Beans restore nitrogen and squash and roots keep longer while
  // the next round of leafy greens grows. Days are until maturity at
  // ideal growth, so weather, care and staffing can still delay harvests.
  const plantings=[
    {crop:'greens',share:65,first:0,last:45},
    {crop:'beans',share:15,first:40,last:57},
    {crop:'pumpkin',share:10,first:43,last:60},
    {crop:'sweet_potato',share:10,first:45,last:62}
  ];
  beds.forEach(({farm,b},i)=>{
    // Interleave the beds across the fields and greenhouse.
    let position=((i*17)%beds.length)*100/beds.length;
    const plan=plantings.find(p=>{
      if(position<p.share)return true;
      position-=p.share;
    });
    b.crop=plan.crop;
    const spec=farmJobSpec(b,'plant');
    finishFarmJob(s,farm,{...spec,farm:{bed:b.id,action:'plant'}});
    const crop=CROPS[b.crop];
    const maturity=plan.first+(plan.last-plan.first)*position/plan.share;
    b.growth=1-maturity/crop.days;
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
    Object.assign(person,{x:[4,16,28,32,35][i],z:[37,37,39,44,38][i]});
    if(assignHome(s,person.id,rooms[i]))throw Error(v.name+' needs another home');
    if(mode==='story')person.outsideJobEnabled=i===1||i===3;
  });
  if(mode==='story'){
    Object.assign(s.materials,{greens_seed:104,beans_seed:24,pumpkin_seed:16,sweet_potato_seed:16,greens:24,food:15,meals:24,compost:40,repair_supplies:12});
    s.emergencyFood=false;
    foodPolicy(s).freshDays=2;
    upkeep(s).restockBudget=100;
  }
  furnishStores(s,PROJECTS);
  if(mode==='story')for(const lots of Object.values(ensureFoodStorage(s).lots))for(const lot of lots)lot.origin??={starting:1};
  const sys=autoConnectUtilities(s,PROJECTS);
  sys.grid.enabled=false;
  for(const n of Object.values(sys.nodes)){
    if(n.kind==='river')continue;
    sys.account.waterReceived+=n.capacity[0]-n.water[0];
    n.water[0]=n.capacity[0];
    n.charge=n.battery;
    n.power=1;
  }

  const y=elevationAt(-18,11,s.elevationSeed,s.terrainPads);
  s.view={speed:1,paused:true,target:[-18,y,11],position:[-32,y+53,58],zoom:.425};
  s.log=['Paraty · Cross the bridge and meet the five friends in the praça.'];
  return s;
}
