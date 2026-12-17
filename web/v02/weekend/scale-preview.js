import {captureRain,CALCADAO} from './hydrology.js';
import {beginBiology,biologicalStep} from './biological-production.js';
import {foodChange} from './food-storage.js';
import {COMMUNITY} from '../library/community-defs.js';
import {reserveLeisure} from './leisure.js';
import {HOME_DESIGNS} from '../library/home-designs.js';
import { createWeekend, chooseCamp, createSandbox, plan, planField, placementError, PROJECTS, requiredLoads, route, queueProduction, PROCESSES } from './simulation.js';
import { isBuildOption } from './build-categories.js';
import { foundationPad } from './elevation.js';
import { CROPS, ensureCultivation, finishFarmJob, farmJobSpec } from './cultivation.js';
import { ensureAnimalCare, ANIMAL_RATIONS } from './animal-care.js';
import { autoConnectUtilities } from './auto-utilities.js';
import { furnishStores } from './stores.js';
import { DAY, weatherStep } from './weather.js';
import { BIOMES, DEFAULT_SETTINGS, applySettings } from './world-settings.js';

// Isolated desktop fixture, never loaded from or autosaved over a village.
// The test validates the layout through plan(); the browser seeds those same
// sites directly so a visual inspection does not wait on dozens of path searches.
// `biome` shows the same layout on another land, e.g. ?scale-preview&biome=caatinga.
export function createScalePreview(validate = false, collection = 'village', biome = null) {
  const workingFarm=collection==='homestead'||collection==='quintal';
  const s = workingFarm ? createWeekend(42) : createSandbox(42);
  if(workingFarm){
    chooseCamp(s,'entrance');
    delete s.opening;
    s.mode='story';
    s.stock={x:42,z:16};
  }
  if (BIOMES[biome]) applySettings(s, {...DEFAULT_SETTINGS, ...s.worldSettings, biome});
  // Keep one flowering landmark among the shade trees. When previewing
  // another biome, use its local canopy in the same planting positions.
  function plantBorder(landmark,positions){
    const habitat=BIOMES[biome]||BIOMES[DEFAULT_SETTINGS.biome];
    const native=habitat.trees.filter(id=>PROJECTS['wild-'+id]);
    for(const [i,[x,z]] of positions.entries()){
      const tree=i===0
        ? (habitat.flowering.includes(landmark)?landmark:habitat.flowering[0])
        : native[i%native.length];
      s.projects.push({id:s.nextId++,key:'wild-'+tree,x,z,natural:true,work:1,delivered:0});
    }
  }
  function place(key,x,z) {
    if(validate) {
      // The preview starts built. Supply its construction materials here so
      // planning cannot leave a delivery outstanding against a finished site.
      if(workingFarm)for(const [id,n] of Object.entries(PROJECTS[key].materials))foodChange(s,id,n);
      const error=key==='field'?planField(s,x,z,[2,3]):plan(s,key,x,z);
      if(error)throw new Error(`Scale preview ${key}: ${error}`);
    } else {
      const def=PROJECTS[key];
      if(!['road','bridge','field'].includes(key)) {
        const pad=foundationPad(x,z,...def.size,s.elevationSeed,s.terrainPads);
        if(!pad)throw new Error(`Scale preview ${key}: incompatible foundation`);
        s.terrainPads.push(pad);
      }
      s.projects.push({id:s.nextId++,key,x,z,rotation:0,
        work:def.work,delivered:requiredLoads(key),...(key==='bridge'?{siteVersion:1}:key==='field'?{fieldSize:[2,3]}:{})});
    }
    if(key==='field')ensureCultivation(s,s.projects.at(-1));
    // Demonstration paths are already built, like the surrounding buildings.
    s.projects.at(-1).work=PROJECTS[key].work;
    if(validate&&workingFarm)s.projects.at(-1).delivered=requiredLoads(key);
  }
  if(collection==='quintal'){
    // A dry afternoon after 180 mm of accumulated rain. Finite supplies
    // let the player try lending, planting and drying in the same village.
    s.time=590;
    weatherStep(s);
    s.stock={x:41,z:18};
    for(const [key,x,z] of [
      ['calcadao',34,9],['quintal',44,10],['seed-house',38,16],
      ['solar-dryer',44,16],['compost',47,16],['garden-bench',36,16],
      ['streetlight',43,10],['well',33,17],
    ])place(key,x,z);
    for(let x=34;x<=49;x++)place('road',x,15);
    for(let z=11;z<=19;z++)if(z!==15)place('road',43,z);
    for(const p of s.projects)if(p.key==='road')p.roadFinish=p.z===15?'flagstone':'brick';
    plantBorder('ipe_rosa',[
      [33,14],[50,11],[32,14],[36,18],[38,8],[49,19],[49,14],[48,19],[43,9],[38,20],
    ]);
    s.people.forEach((r,i)=>Object.assign(r,{x:40+i*.8,z:15+(i%3)*.4,walk:[],target:null}));
    for(const [id,amount] of Object.entries({cowpea:8,corn:12,pumpkin:6,food:8,cowpea_seed:2}))foodChange(s,id,amount);
    furnishStores(s,PROJECTS);
    const sys=autoConnectUtilities(s,PROJECTS);
    const tank=sys.nodes[s.projects.find(p=>p.key==='calcadao').id];
    const forecast=s.weather;
    s.weather={...forecast,rainMmPerHour:7.5};
    captureRain(s,tank,CALCADAO.area,DAY);
    s.weather=forecast;
    // This established garden already has a crop on the ground. Charge the
    // packet to the seed shelves and leave the pruning choice for next time.
    const garden=s.projects.find(p=>p.key==='quintal');
    const error=queueProduction(s,garden.id,'quintal_harvest');
    if(error)throw Error('Quintal preview · '+error);
    const crop=s.operations.at(-1);
    Object.assign(crop,{inputsDelivered:true,pickups:[],work:PROCESSES.quintal_harvest.work/2});
    beginBiology(s,crop,s.people[0]);
    crop.growthRemaining=12*DAY;
    biologicalStep(s,0);
    s.log=['Quintal agroflorestal · Try saving seed, reserving rainwater or drying a harvest. This preview never autosaves.'];
    return s;
  }
  if(collection==='leisure'){
    s.time=752;
    weatherStep(s);
    const venues=['music-gazebo','domino-pavilion','painting-garden','dance-courtyard'];
    place('streetlight',40,12);
    for(const [i,key] of venues.entries())place(key,37+5*(i%2),10+5*Math.floor(i/2));
    for(let x=36;x<=45;x++)place('road',x,14);
    for(let z=9;z<=18;z++)if(z!==14)place('road',41,z);
    place('streetlight',45,15);
    place('garden-bench',36,12);
    place('garden-bench',45,18);
    for(const p of s.projects)if(p.key==='road')p.roadFinish=p.z===14?'flagstone':'brick';
    plantBorder('ipe_amarelo',[
      [40,8],[35,12],[34,11],[35,16],[47,14],[47,17],[42,20],[42,19],[42,8],
    ]);
    autoConnectUtilities(s,PROJECTS);
    // Open mid-visit. All five positions come from the same reservations as
    // ordinary free time. After these breaks the scheduler takes over.
    for(const [i,r] of s.people.entries()){
      const key=venues[[2,1,0,3,1][i]],p=s.projects.find(p=>p.key===key);
      const def=COMMUNITY[key],activity=def.leisure;
      // Approach the stage from the central paths rather than the far camp.
      r.x=41;r.z=14;
      const visit=reserveLeisure(s,r,p,(a,b)=>route(s,a,b));
      if(!visit)throw Error('No place at '+key);
      const elapsed=6+i*3;
      Object.assign(r,visit.target,{action:'relax',energy:94,walk:[],target:null,
        idleGoal:visit.target,leisureKind:key,leisureRecent:['site:'+p.id],
        downtime:{...visit,kind:activity.animation,key:'site:'+p.id,sheltered:def.sheltered,
          created:s.time-elapsed,elapsed,duration:activity.duration,arrived:true}});
      for(const k of Object.keys(r.needs))r.needs[k]=88;
    }
    s.log=['An afternoon off · Select a venue to invite friends. This preview never autosaves.'];
    return s;
  }
  if (workingFarm) {
    // Finite supplies and normal village scheduling, isolated from the player's saves.
    s.time=620;
    s.rainSeen=true;
    weatherStep(s);
    for (const [key,x,z] of [
      ['goat_pasture',39,6],['coop',46,7],['field',40,19],['field',46,19],
      ['well',35,8],['compost',46,13],['warehouse',33,19],['house',33,12],
      ['rain-barrel',39,13],['eco_toilet',32,8],['supply-5',50,14],
    ]) place(key,x,z);
    for(let x=34;x<=50;x++)place('road',x,17);
    for(let z=11;z<17;z++)place('road',44,z);
    let row=0;
    for(const p of s.projects){
      const ration=ANIMAL_RATIONS[p.key];
      if(ration){
        const goat=p.key==='goat_pasture';
        const care=ensureAnimalCare(s,p,p.key);
        Object.assign(care,{feed:ration.fodder*.6,water:ration.water*.6,manureKg:goat?4.2:1.4});
        if(goat)care.grassKg=2.5;
        else {care.produced=2;care.lots=[{n:2,expires:s.time+6*DAY}];}
        p.animalHealth=goat?94:100;
        p.careUntil=s.time+DAY*ration.days*.6;
      }
      if(p.key!=='field')continue;
      for(const b of ensureCultivation(s,p).beds){
        b.crop=['beans','greens','corn','pumpkin'][row%4];
        if(b.crop==='beans')b.rotation='corn';
        b.fertility=.8;
        finishFarmJob(s,p,{farm:{bed:b.id,action:'plant'},...farmJobSpec(b,'plant')});
        b.growth=[1,.72,.74,.55,.69,.8,.48,.9][row++];
        const crop=CROPS[b.crop];
        b.elapsed=b.growth*crop.days*DAY;
        b.grownBiomassKg=b.growth*b.w*b.d*(crop.yieldKg+crop.residue);
        b.standingBiomassKg=b.grownBiomassKg+b.sownSeedKg;
        if(b.growth===1){b.stage='harvestable';b.ripeAt=s.time;}
      }
    }
    Object.assign(s.materials,{fodder:18,corn_seed:10,beans_seed:10,greens_seed:10,pumpkin_seed:10});
    s.people.forEach((r,i)=>Object.assign(r,{x:40+i,z:14,walk:[],target:null}));
    furnishStores(s,PROJECTS);
    const sys=autoConnectUtilities(s,PROJECTS);
    for(const n of Object.values(sys.nodes)){
      if(n.kind==='river')continue;
      sys.account.waterReceived+=n.capacity[0]-n.water[0];
      n.water[0]=n.capacity[0];
    }
    s.log=['Working farm · Select a pen or field to manage it. This preview never autosaves.'];
    return s;
  }
  if (collection === 'dream') {
    let x = 28, z = 19, depth = 0;
    for (const [key, def] of Object.entries(PROJECTS)) {
      if (!isBuildOption(key, def) || key === 'bridge') continue;
      const [width, length] = def.size;
      if (x + width > 92) {
        x = 28;
        z += depth + 2;
        depth = 0;
      }
      place(key, x, z);
      x += width + 2;
      depth = Math.max(depth, length);
    }
    place('bridge', 6, 48);
    s.time = 400;
    s.log = ['Dream lighting preview · All build catalog models. This scene never autosaves.'];
    return s;
  }
  if (collection === 'farm') {
    // Every bed state side by side: one field column per stage, a small plot and
    // a greenhouse, with a house for scale.
    const add = (key, x, z, extra = {}) => {
      const def = PROJECTS[key];
      if (key !== 'field') {
        const pad = foundationPad(x, z, ...def.size, s.elevationSeed, s.terrainPads);
        if (pad) s.terrainPads.push(pad);
      }
      const p = {id: s.nextId++, key, x, z, rotation: 0, work: def.work, delivered: requiredLoads(key), ...extra};
      s.projects.push(p);
      return ensureCultivation(s, p)?.beds || [];
    };
    const grow = (b, crop, growth, extra = {}) => Object.assign(b, {crop, growth, moisture: .7,
      stage: growth >= 1 ? 'harvestable' : 'growing', ...(growth >= 1 ? {ripeAt: 0} : {}), ...extra});
    // Columns run along x; five beds per column.
    const columns = [
      b => {}, b => Object.assign(b, {stage: 'prepared', moisture: .2}), b => Object.assign(b, {stage: 'prepared', moisture: .7}),
      b => grow(b, 'greens', .2), b => grow(b, 'greens', .6), b => grow(b, 'greens', 1),
      b => grow(b, 'beans', .2), b => grow(b, 'beans', .6), b => grow(b, 'beans', 1),
      b => grow(b, 'corn', .2), b => grow(b, 'corn', .6), b => grow(b, 'corn', 1),
      ...['cassava', 'sweet_potato', 'pumpkin', 'cowpea'].flatMap(crop => [b => grow(b, crop, .2), b => grow(b, crop, .6), b => grow(b, crop, 1)]),
      b => grow(b, 'corn', .8, {stage: 'failed', droughtDamage: .9, moisture: .05}),
      b => Object.assign(b, {stage: 'harvested', cover: .8, residueKg: 1, moisture: .5}),
    ];
    add('field', 44, 50, {fieldSize: [columns.length, 6]}).forEach((b, i) => columns[Math.floor(i / 5)](b));
    add('field', 74, 50, {fieldSize: [10, 6]}).forEach((b, i) => grow(b, ['corn', 'beans', 'greens'][Math.floor(i / 15) % 3] || 'greens', 1));
    add('field', 46, 60, {fieldSize:[2,3]}).forEach((b, i) => grow(b, ['greens', 'beans', 'corn', 'greens'][i], [1, .6, 1, .2][i]));
    add('greenhouse', 52, 60).forEach((b, i) => grow(b, ['greens', 'beans'][i], 1));
    add('house', 60, 60);
    // Perennials: with &biome=cerrado or caatinga the orchard is the native fruit tree.
    add('orchard', 46, 68); add('grove', 53, 68); add('coffee', 59, 68);
    s.people.forEach((r, i) => { r.x = 50 + i; r.z = 57; r.walk = []; r.target = null; });
    s.time = 400; s.rain = false; s.rainSeen = true; s.rainResolved = true;
    s.log = ['Farm look preview · every bed state. This scene never autosaves.'];
    return s;
  }
  if (collection === 'lived') {
    // A small settled village: homes turn their doors to a shared square,
    // with food, animals and workshops behind them.
    const village = [
      ['square',56,48], ['fire-circle',62,54], ['picnic-table',53,54], ['groundwater-well',62,45],
      ['kitchen',55,39], ['house',47,40], ['home-ochre',63,38],
      ['home-garden',46,48,1], ['adobe-gable',43,54,1],
      ['home-studio',66,48,3], ['home-courtyard',68,53,3],
      ['home-lane',52,58,2], ['home-cottage',58,59,2], ['adobe-veranda',64,61,2],
      ['field',37,43], ['field',31,45], ['greenhouse',36,52], ['orchard',38,62], ['compost',33,60],
      ['coop',74,43], ['goat_pasture',79,50], ['eco_toilet',76,59], ['workshop',72,35], ['warehouse',46,32],
      ['solar_farm',71,67], ['clothesline',50,46], ['hammock',70,60], ['woodpile',53,44],
      ['rain-barrel',52,41], ['garden-bench',59,54], ['wash-station',74,57], ['tool-rack',71,40],
    ];
    for (const [key, x, z, rotation = 0] of village) {
      if(key==='field'){place(key,x,z);continue;}
      const def = PROJECTS[key], [w, d] = rotation % 2 ? [def.size[1], def.size[0]] : def.size;
      const pad = foundationPad(x, z, w, d, s.elevationSeed, s.terrainPads);
      if (pad) s.terrainPads.push(pad);
      else if (w * d > 4) throw new Error(`Lived preview ${key}: incompatible foundation`);
      s.projects.push({id: s.nextId++, key, x, z, rotation, work: def.work, delivered: requiredLoads(key),
        ...(key === 'field' ? {fieldSize: [...def.size]} : {})});
    }
    place('bridge', 6, 48);
    s.people.forEach((r, i) => { r.x = 55 + i * 1.7; r.z = 53.5 + (i % 2); r.walk = []; r.target = null; });
    s.time = 400; s.rain = false; s.rainSeen = true; s.rainResolved = true;
    s.log = ['Lived-in look preview · swept yards, worn paths and hard light. This scene never autosaves.'];
    return s;
  }
  const sites = collection==='new-homes' ? HOME_DESIGNS.map((d,i)=>[d.id,35+(i%5)*12,i<5?43:57]) : collection==='sites' ? [
    ['solar_farm',44,44],['picnic-table',54,44],['eco_toilet',60,44],
    ['supply-0',67,43],['home-shared',54,55],
  ] : collection==='camp' ? [
    // The first camp: everything in Camp essentials, around the table.
    ['gathering',50,44],['table-canopy',56,44],['fire-circle',54,52],
    ['camp-kitchen',62,44],['food-safe',68,44],['wash-station',72,44],
    ['shelter',44,44],['toilet',62,52],['well',44,52],
  ] : collection==='homes' ? [
    ['home-cottage',35,44],['home-longhouse',85,44],
    ['house',44,43],['home-gable',54,43],['adobe-gable',64,43],['home-family',74,43],
    ['home-veranda',44,55],['adobe-veranda',54,55],['home-courtyard',64,55],['home-shared',76,55],
  ] : [
    ['house',44,44], ['home-family',54,44], ['home-shared',66,44],
    ['kitchen',44,55], ['workshop',56,55], ['warehouse',66,55],
    ['field',44,65], ['greenhouse',52,65], ['goat_pasture',60,65], ['solar_farm',72,65],
    ['rain-barrel',40,44], ['wayfinding-sign',40,47], ['supply-5',40,50],
    ['orchard',44,77], ['grove',54,77],
  ];
  // Lay the comparison streets first: plan() then validates each house against
  // the finished road layout instead of rechecking ten houses per road tile.
  if(collection==='new-homes')for(const z of [51,65])for(let x=35;x<=93;x++)place('road',x,z);
  for(const [key,x,z] of sites)place(key,x,z);
  if(!['new-homes','camp'].includes(collection))for(let x=42;x<=(collection==='homes'?83:74);x++)place('road',x,51);
  if(collection==='homes')for(let x=42;x<=83;x++)place('road',x,63);
  place('bridge',6,48);
  const legacy={id:s.nextId++,key:'bridge',x:5,z:39,rotation:0,siteVersion:0,
    work:PROJECTS.bridge.work,delivered:requiredLoads('bridge')};
  s.projects.push(legacy);
  if(validate) {
    const error=placementError(s,'bridge',legacy.x,legacy.z,legacy.id);
    if(error)throw new Error(`Scale preview legacy bridge: ${error}`);
  }
  s.people.forEach((r,i)=>{r.x=46+i;r.z=51;r.walk=[];r.target=null;});
  s.time=400;s.rain=false;s.rainSeen=true;s.rainResolved=true;
  s.log=['Physical-scale review · 2 m per tile. This scene never autosaves.'];
  return s;
}
