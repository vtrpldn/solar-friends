import {shell} from './physical-calibration.js';

// Person-hours to build or install each site that has no area-based estimate
// in construction-specs.js. Areas are the structure itself, not the wider
// reserved site. Sources and limits: docs/construction-times.md.
export const RATES={
  // A crew of four finished an 89 m² pole barn in two to three days, 0.7 to
  // 1.1 h/m². Owner-builders take two to three times as long.
  lightBuilding:2.5,pavilion:2,deck:1.5,span:2.5,
  // Spread (90 m² a day) and tamp a surface to labour norms. Cutting the
  // site level is separate terrain work, so it is not counted here.
  surface:.16,
  // Five people dig and line about a metre a day in loose soil.
  wellMetre:5*8,
};
const area=(m2,rate,note)=>[Math.round(m2*rate),note];
const pavilion=m2=>area(m2,RATES.pavilion,m2+' m² open roof on posts');
const building=m2=>area(m2,RATES.lightBuilding,m2+' m² light timber building');
export const SITE_HOURS={
  workshop:building(48),'reading-room':building(48),'community-hall':building(120),'seed-house':building(24),
  'casa-jogos':pavilion(31),coreto:pavilion(31),atelie:pavilion(31),'music-gazebo':pavilion(31),'domino-pavilion':pavilion(31),
  'outdoor-classroom':pavilion(64),carport:pavilion(30),carpentry:pavilion(15),weaving:pavilion(8),'drying-rack':pavilion(8),
  mirante:area(27,RATES.deck,'27 m² raised deck'),'deck-banho':area(20,RATES.deck,'20 m² deck'),
  'dance-courtyard':area(20,RATES.deck,'20 m² timber floor'),
  'fishing-pier':area(24,RATES.span,'12 m pier with a shelter'),bridge:area(32,RATES.span,'16 m timber bridge'),
  'campo-varzea':[26,'140 m² spread and tamped by hand, plus goals'],'volleyball-court':[28,'140 m² of sand spread by hand, plus net and benches'],
  'adobe-yard':area(24,RATES.surface,'24 m² spread and tamped by hand'),
  'groundwater-well':[4*RATES.wellMetre+10,'four metres dug and lined by five people, then the well head'],
  square:[40,'paving, seats and a small shade frame'],calcadao:[300,'cistern pit, lining and paved catchment'],
  greenhouse:[60,'60 m² film house'],goat_pasture:[24,'40 m of fence and a small shelter'],'goat-pasture-empty':[24,'40 m of fence and a small shelter'],
  coop:[16,'hen house and run'],eco_toilet:[40,'masonry chamber and cubicle'],wetland:[40,'dug bed, liner, gravel and pipes'],
  banana_treatment:[24,'dug trench, chamber and pipes'],biodigester:[40,'dug trench, chamber and gas line'],
  hydro:[40,'intake, pipe and turbine'],solar_farm:[24,'six panels, frame, battery and wiring'],streetlight:[4,'post, lamp and wiring'],
  'supply-6':[3,'battery cabinet and wiring'],'water-pump':[8,'base, pump, pipes and wiring'],well:[16,'level base, tanks and pipes'],'rain-barrel':[1.5,'barrel, stand and downpipe'],
  kiln:[40,'lined chamber, grate and flue'],earthworks:[3,'bench, screens and moulds'],press:[4,'press bolted to a base'],
  'bamboo-tank':[4,'tank, racks and pipes'],sorting:[6,'bays and a bench'],'solar-dryer':[10,'glazed cabinet and trays'],
  'camp-kitchen':[8,'clay stove, bench and lean-to'],'covered-stores':[8,'raised rack and sheet roof'],'food-safe':[4,'screened cupboard on legs'],
  redario:[10,'posts, shade and hammocks'],cineclube:[10,'screen frame, shade and seats'],
  'exercise-garden':[16,'bars, logs and stretching deck'],'painting-garden':[6,'easels and shade'],
  'picnic-table':[4,'cut and assembled by hand'],'garden-bench':[2,'cut and assembled by hand'],'tool-rack':[2,'cut and assembled by hand'],
  'seedling-bench':[2,'cut and assembled by hand'],'supply-5':[2,'cut and assembled by hand'],woodpile:[2,'raised rack and cover'],
  clothesline:[1.5,'posts and line'],'wayfinding-sign':[1.5,'post and boards'],'wash-station':[2,'stand, basin and tap'],'farm-gate':[3,'posts, gate and hinges'],
};
// First-camp kits, tents, paths and planting keep the times in their recipes:
// pre-cut parts and small plots already take about that long.
export function applyConstructionTimes(projects){
  for(const [key,[hours,basis]] of Object.entries(SITE_HOURS)){
    const d=projects[key];
    if(!d)throw new Error('Unknown site '+key);
    const c=d.construction,priorWork=d.work;
    d.work=hours*60/.45;
    if(!c){d.labour={hours,basis,priorWork};continue;}
    for(const phase of c.phases)phase.hours*=hours/c.hours;
    Object.assign(c,{hours,priorWork});
  }
}
// Older estimates, for converting the progress of unfinished sites once.
export const priorWork=d=>d.labour?.priorWork??d.construction?.priorWork??d.work;

// Replacing worn equipment depends on how much of it there is.
export function replacementHours(d,parts){
  if(parts.panels)return 2+parts.panels*2;
  if(parts.pumps)return 6;
  return Math.max(4,(d.construction?.roofArea||(parts.roofing||0)*2)*shell.roofHours);
}
